import { FRUITS, GAME_CONFIG, pickRandomSpawnLevel } from './FruitData.js'
import { generateFruitThumbnails, getFruitSprite } from './FruitSprites.js'
import { Fruit } from './Fruit.js'
import { PhysicsWorld } from './Physics.js'
import { ParticleSystem } from './Particles.js'
import { SoundManager } from './SoundManager.js'
import { GameUI } from './UI.js'
import { LeaderboardClient } from '../services/leaderboard.js'
import { initAdSense } from '../services/ads.js'

// Google Analytics event tracking through Google Tag Manager
function trackEvent(eventName, eventData = {}) {
  window.dataLayer = window.dataLayer || []

  window.dataLayer.push({
    event: eventName,
    ...eventData,
  })
}

export class Game {
  constructor(rootElement) {
    this.rootElement = rootElement
    this.fruits = new Map()
    this.ambientBokeh = []

    this.score = 0
    this.bestScore = Number(localStorage.getItem(GAME_CONFIG.storageKeys.bestScore)) || 0
    this.sessionInitialBest = this.bestScore
    this.currentLevel = pickRandomSpawnLevel()
    this.nextLevel = pickRandomSpawnLevel()

    this.dropX = GAME_CONFIG.width / 2
    this.lastDropTime = 0
    this.dropCooldownTimer = null
    this.canDrop = true
    this.started = false
    this.paused = false
    this.gameOver = false
    this.dangerTimerMs = 0
    this.dangerRatio = 0
    this.activeTouchPointerId = null
    this.keysHeld = new Set()

    // Run telemetry for server-side score validation
    this.dropsCount = 0
    this.mergesByLevel = {}
    this.maxLevel = 0
    this.leaderboard = new LeaderboardClient('fruit-merge')
    initAdSense()

    // 2D Canvas viewport transform state
    this.dpr = 1
    this.canvasW = GAME_CONFIG.width
    this.canvasH = GAME_CONFIG.height
    this.viewScale = 1
    this.offsetX = 0
    this.offsetY = 0

    this.sound = new SoundManager()
    this.ui = new GameUI(rootElement, {
      onStartGame: () => this.startGame(),
      onToggleSound: () => this.handleToggleSound(),
      onToggleMusic: () => this.handleToggleMusic(),
      onTogglePause: () => this.togglePause(),
      onRestart: () => this.reset(),
      onGoHome: () => this.goHome(),
      onDrop: () => this.tryDrop(),
      onWindowMinimize: minimized => this.handleWindowMinimize(minimized),
      onWindowResize: () => this.handleResize(),
      leaderboard: this.leaderboard,
    })

    this.initCanvas()
    this.physics = new PhysicsWorld({
      onImpact: (speed, bodyIds) => this.handleImpact(speed, bodyIds),
    })
    this.particles = new ParticleSystem()

    const thumbnails = generateFruitThumbnails()
    this.ui.setThumbnails(thumbnails)
    this.ui.updateScore(this.score, this.bestScore, false)
    this.ui.updateNextFruit(this.nextLevel)
    this.ui.resetUnlocked(Math.max(this.currentLevel, this.nextLevel))
    this.ui.setSoundState(this.sound.sfxMuted)
    this.ui.setMusicState(this.sound.musicEnabled)
    this.ui.setGameStarted(false)

    this.clampDropX(this.dropX)
    this.bindInputs()
    this.handleResize()

    this.lastFrameTime = performance.now()
    this.loop = this.loop.bind(this)
    this.rafId = requestAnimationFrame(this.loop)
  }

  initCanvas() {
    this.canvas = document.createElement('canvas')
    this.canvas.id = 'game-canvas'
    this.canvas.setAttribute('aria-label', 'Fruit Merge 2D Arcade Canvas')
    this.ctx = this.canvas.getContext('2d', { alpha: true })
    this.ui.canvasLayer.appendChild(this.canvas)

    // Subtle floating ambient bokeh dots inside the stage
    const palette = ['#ffd35c', '#ff7b8a', '#72e65c', '#74b9ff', '#c59bff']
    for (let i = 0; i < 16; i++) {
      this.ambientBokeh.push({
        xFrac: Math.random(),
        yFrac: Math.random(),
        r: 4 + Math.random() * 10,
        speed: 0.35 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length],
        alpha: 0.08 + Math.random() * 0.08,
      })
    }
  }

  clampDropX(x) {
    const radius = FRUITS[this.currentLevel].radius
    const minX = GAME_CONFIG.innerLeft + radius + 2
    const maxX = GAME_CONFIG.innerRight - radius - 2
    this.dropX = Math.max(minX, Math.min(maxX, x))
  }

  getBoardXFromClient(clientX) {
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width <= 0 || this.viewScale <= 0) return GAME_CONFIG.width / 2
    return (clientX - rect.left - this.offsetX) / this.viewScale
  }

  bindInputs() {
    const canvas = this.canvas

    this.onPointerMove = event => {
      if (!this.started || this.paused || this.gameOver) return
      if (event.pointerType === 'touch' && this.activeTouchPointerId !== event.pointerId) {
        return
      }
      this.clampDropX(this.getBoardXFromClient(event.clientX))
    }

    this.onPointerDown = event => {
      if (!this.started || this.paused || this.gameOver) return
      this.sound.unlock()

      if (event.pointerType === 'touch' || event.pointerType === 'pen') {
        event.preventDefault()
        this.activeTouchPointerId = event.pointerId
        canvas.setPointerCapture?.(event.pointerId)
        this.clampDropX(this.getBoardXFromClient(event.clientX))
      } else if (event.button === 0) {
        this.clampDropX(this.getBoardXFromClient(event.clientX))
        this.tryDrop()
      }
    }

    this.onPointerUp = event => {
      if (this.activeTouchPointerId === event.pointerId) {
        this.clampDropX(this.getBoardXFromClient(event.clientX))
        this.activeTouchPointerId = null
        if (this.started && !this.paused && !this.gameOver) {
          this.tryDrop()
        }
      }
    }

    this.onPointerCancel = event => {
      if (this.activeTouchPointerId === event.pointerId) {
        this.activeTouchPointerId = null
      }
    }

    this.onKeyDown = event => {
      const target = event.target
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      if (event.code === 'Space') {
        if (!this.started) {
          if (target?.tagName !== 'BUTTON') {
            event.preventDefault()
            this.startGame()
          }
          return
        }
        if (target?.tagName === 'BUTTON' || this.ui.gameOverDialog.open) return
        event.preventDefault()
        if (!event.repeat) {
          this.sound.unlock()
          this.tryDrop()
        }
      } else if (event.code === 'KeyR' && !event.repeat && this.started) {
        this.reset()
      } else if (event.code === 'KeyP' && !event.repeat && this.started) {
        this.togglePause()
      } else if ((event.code === 'ArrowLeft' || event.code === 'ArrowRight') && this.started) {
        event.preventDefault()
        this.keysHeld.add(event.code)
      }
    }

    this.onKeyUp = event => {
      this.keysHeld.delete(event.code)
    }

    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerCancel)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)

    this.handleResize = this.handleResize.bind(this)
    window.addEventListener('resize', this.handleResize)
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize)
      this.resizeObserver.observe(this.ui.canvasLayer)
    }
  }

  handleResize() {
    const width = Math.floor(this.ui.canvasLayer.clientWidth)
    const height = Math.floor(this.ui.canvasLayer.clientHeight)
    if (!width || !height) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (this.canvasW === width && this.canvasH === height && this.dpr === dpr) return

    this.canvasW = width
    this.canvasH = height
    this.dpr = dpr

    this.canvas.width = Math.floor(width * dpr)
    this.canvas.height = Math.floor(height * dpr)

    const padX = 28
    const padTop = 36
    const padBottom = 22
    const stageW = GAME_CONFIG.width + padX * 2
    const stageH = GAME_CONFIG.height + padTop + padBottom

    this.viewScale = Math.min(width / stageW, height / stageH)
    this.offsetX = (width - GAME_CONFIG.width * this.viewScale) / 2
    this.offsetY = (height - GAME_CONFIG.height * this.viewScale) / 2 + ((padTop - padBottom) * 0.5) * this.viewScale

    // Redraw immediately so setting canvas.width/height never flashes blank
    if (this.ctx) {
      this.render2D(performance.now())
    }
  }

  handleWindowMinimize(minimized) {
    if (!minimized) {
      requestAnimationFrame(() => this.handleResize())
    }
  }

  startGame() {
    if (this.started) return
    this.started = true
    trackEvent('game_start', {
      game_name: 'fruit_merge',
    })
    this.sound.unlock()
    this.ui.setGameStarted(true)
    this.clampDropX(this.dropX)
    this.handleResize()
    this.leaderboard.startSession()
  }

  handleImpact(speed, bodyIds) {
    this.sound.playImpact(speed)
    if (Array.isArray(bodyIds)) {
      for (const bodyId of bodyIds) {
        const fruit = this.fruits.get(bodyId)
        if (fruit) {
          fruit.triggerSquash(speed)
        }
      }
    }
  }

  spawnFruit(x, y, level, fromMerge = false) {
    const { id, body } = this.physics.createFruitBody(x, y, level)
    const fruit = new Fruit({ id, level, body, fromMerge })
    this.fruits.set(body.id, fruit)
    this.ui.markUnlocked(level)
    return fruit
  }

  tryDrop() {
    if (!this.started || this.gameOver || this.paused || !this.canDrop) return

    const now = performance.now()
    if (now - this.lastDropTime < GAME_CONFIG.dropCooldownMs) return

    this.lastDropTime = now
    this.canDrop = false
    this.ui.setDropEnabled(false)

    this.spawnFruit(this.dropX, GAME_CONFIG.dropY, this.currentLevel, false)
    this.dropsCount += 1
    this.maxLevel = Math.max(this.maxLevel, this.currentLevel)
    trackEvent('fruit_drop', {
      game_name: 'fruit_merge',
      fruit_level: this.currentLevel,
      score: this.score,
    })
    this.sound.playDrop()

    this.currentLevel = this.nextLevel
    this.nextLevel = pickRandomSpawnLevel()
    this.ui.updateNextFruit(this.nextLevel)
    this.clampDropX(this.dropX)

    if (this.dropCooldownTimer) {
      clearTimeout(this.dropCooldownTimer)
    }
    this.dropCooldownTimer = window.setTimeout(() => {
      this.dropCooldownTimer = null
      if (!this.gameOver) {
        this.canDrop = true
        if (!this.paused) {
          this.ui.setDropEnabled(true)
        }
      }
    }, GAME_CONFIG.dropCooldownMs)
  }

  processMerges() {
    const merges = this.physics.drainMerges()
    if (merges.length === 0) return

    for (const { bodyA, bodyB, level } of merges) {
      const fruitA = this.fruits.get(bodyA.id)
      const fruitB = this.fruits.get(bodyB.id)
      if (!fruitA || !fruitB || fruitA.isMerging || fruitB.isMerging) continue
      if (level >= FRUITS.length - 1) continue

      fruitA.isMerging = true
      fruitB.isMerging = true

      const newLevel = level + 1
      const midX = (bodyA.position.x + bodyB.position.x) / 2
      const midY = (bodyA.position.y + bodyB.position.y) / 2

      this.physics.removeBody(bodyA)
      this.physics.removeBody(bodyB)
      this.fruits.delete(bodyA.id)
      this.fruits.delete(bodyB.id)

      const newFruit = this.spawnFruit(midX, midY, newLevel, true)
      this.mergesByLevel[newLevel] = (this.mergesByLevel[newLevel] || 0) + 1
      this.maxLevel = Math.max(this.maxLevel, newLevel)
      const data = FRUITS[newLevel]
      trackEvent('fruit_merge', {
        game_name: 'fruit_merge',
        fruit_level: newLevel,
        fruit_name: data.name,
        points_earned: data.points,
      })

      this.particles.emitMergeBurst(
        newFruit.body.position.x,
        newFruit.body.position.y,
        data.color,
        data.secondaryColor,
        data.radius
      )

      if (newLevel === FRUITS.length - 1) {
        this.particles.emitWatermelonCelebration(
          newFruit.body.position.x,
          newFruit.body.position.y
        )
        this.ui.showWatermelonCelebration()
      }

      this.addScore(data.points, newFruit.body.position.x, newFruit.body.position.y, data.color)
      this.sound.playMerge(newLevel)
    }
  }

  addScore(points, matterX, matterY, color) {
    this.score += points

    if (this.score > this.bestScore) {
      this.bestScore = this.score
      localStorage.setItem(GAME_CONFIG.storageKeys.bestScore, String(this.bestScore))
    }

    trackEvent('score_updated', {
      game_name: 'fruit_merge',
      score: this.score,
      best_score: this.bestScore,
      points_earned: points,
    })

    this.ui.updateScore(this.score, this.bestScore, true)
    this.particles.emitFloatingScore(matterX, matterY, points, color)
  }

  checkGameOver(deltaMs) {
    let overflowDetected = false

    for (const fruit of this.fruits.values()) {
      if (!this.physics.hasBody(fruit.body.id)) continue
      if (fruit.ageMs < 1100) continue

      if (fruit.body.position.y < GAME_CONFIG.dangerLineY && fruit.body.speed < 1.35) {
        overflowDetected = true
        break
      }
    }

    if (overflowDetected) {
      this.dangerTimerMs += deltaMs
    } else {
      this.dangerTimerMs = Math.max(0, this.dangerTimerMs - deltaMs * 2)
    }

    this.dangerRatio = this.dangerTimerMs / GAME_CONFIG.gameOverGraceMs
    this.ui.setDangerWarning(this.dangerRatio)

    if (this.dangerTimerMs >= GAME_CONFIG.gameOverGraceMs) {
      this.triggerGameOver()
    }
  }

  triggerGameOver() {
    if (this.gameOver) return

    this.gameOver = true
    this.canDrop = false
    this.sound.setGameOver(true)
    this.sound.playGameOver()

    const isNewRecord = this.score > 0 && this.score > this.sessionInitialBest

    trackEvent('game_over', {
      game_name: 'fruit_merge',
      final_score: this.score,
      best_score: this.bestScore,
      is_new_record: isNewRecord,
    })

    this.ui.showGameOver(this.score, this.bestScore, isNewRecord, {
      dropsCount: this.dropsCount,
      mergesByLevel: { ...this.mergesByLevel },
      maxLevel: this.maxLevel,
    })
  }

  togglePause() {
    if (!this.started || this.gameOver) return
    this.paused = !this.paused
    this.sound.setPaused(this.paused)
    this.ui.setPaused(this.paused)
  }

  handleToggleSound() {
    const muted = this.sound.toggleMute()
    this.ui.setSoundState(muted)
  }

  handleToggleMusic() {
    const enabled = this.sound.toggleMusic()
    this.ui.setMusicState(enabled)
  }

  clearBoardState() {
    this.fruits.clear()
    this.physics.reset()
    this.particles.clear()
    this.ui.clearCelebration()

    if (this.dropCooldownTimer) {
      clearTimeout(this.dropCooldownTimer)
      this.dropCooldownTimer = null
    }

    this.score = 0
    this.sessionInitialBest = this.bestScore
    this.gameOver = false
    this.paused = false
    this.canDrop = true
    this.lastDropTime = 0
    this.dangerTimerMs = 0
    this.dangerRatio = 0
    this.activeTouchPointerId = null
    this.dropsCount = 0
    this.mergesByLevel = {}
    this.maxLevel = 0

    this.currentLevel = pickRandomSpawnLevel()
    this.nextLevel = pickRandomSpawnLevel()
    this.dropX = GAME_CONFIG.width / 2
    this.clampDropX(this.dropX)

    this.sound.setGameOver(false)
    this.sound.setPaused(false)

    this.ui.hideGameOver()
    this.ui.setPaused(false)
    this.ui.setDangerWarning(0)
    this.ui.updateScore(this.score, this.bestScore, false)
    this.ui.updateNextFruit(this.nextLevel)
    this.ui.resetUnlocked(Math.max(this.currentLevel, this.nextLevel))
  }

  reset() {
    const previousScore = this.score
    const wasStarted = this.started

    if (wasStarted) {
      trackEvent('game_restart', {
        game_name: 'fruit_merge',
        previous_score: previousScore,
        best_score: this.bestScore,
      })
    }

    this.clearBoardState()
    if (wasStarted) {
      this.leaderboard.startSession()
    }
  }

  goHome() {
    this.clearBoardState()
    this.started = false
    this.ui.setGameStarted(false)
  }

  render2D(nowMs) {
    const ctx = this.ctx
    if (!ctx) return

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.clearRect(0, 0, this.canvasW, this.canvasH)

    // 1. Ambient floating bokeh behind basket
    const t = nowMs * 0.001
    for (const b of this.ambientBokeh) {
      const bx = b.xFrac * this.canvasW + Math.sin(t * b.speed + b.phase) * 16
      const by = b.yFrac * this.canvasH + Math.cos(t * b.speed * 0.8 + b.phase) * 14
      ctx.save()
      ctx.globalAlpha = b.alpha * (0.75 + 0.25 * Math.sin(t * 1.4 + b.phase))
      ctx.fillStyle = b.color
      ctx.beginPath()
      ctx.arc(bx, by, b.r, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 2. Transform into 560x680 basket space
    ctx.save()
    ctx.translate(this.offsetX, this.offsetY)
    ctx.scale(this.viewScale, this.viewScale)

    this.drawBasketBack(ctx, nowMs)
    this.drawAimGuideAndPreview(ctx, nowMs)

    // Draw fruit shadows first, then fruit sprites
    for (const fruit of this.fruits.values()) {
      fruit.drawShadow(ctx)
    }
    for (const fruit of this.fruits.values()) {
      fruit.draw(ctx)
    }

    // Particles & floating score popups
    this.particles.draw(ctx)

    // Foreground basket walls & floor
    this.drawBasketFront(ctx)

    ctx.restore()
  }

  drawBasketBack(ctx, nowMs) {
    const { innerLeft, innerRight, innerBottom, dangerLineY } = GAME_CONFIG
    const innerW = innerRight - innerLeft
    const topY = 90
    const innerH = innerBottom - topY

    // Outer drop shadow behind basket
    ctx.save()
    ctx.fillStyle = 'rgba(22, 12, 46, 0.28)'
    ctx.beginPath()
    ctx.roundRect(innerLeft - 12, topY + 12, innerW + 24, innerH + 22, 26)
    ctx.fill()

    // Warm translucent cream/glass interior so vibrant fruits pop
    const bgGrad = ctx.createLinearGradient(0, topY, 0, innerBottom)
    bgGrad.addColorStop(0, 'rgba(255, 248, 232, 0.88)')
    bgGrad.addColorStop(0.55, 'rgba(255, 241, 214, 0.92)')
    bgGrad.addColorStop(1, 'rgba(248, 224, 184, 0.96)')

    ctx.fillStyle = bgGrad
    ctx.beginPath()
    ctx.roundRect(innerLeft, topY, innerW, innerH, [14, 14, 22, 22])
    ctx.fill()

    // Subtle vertical arcade stripes inside basket
    ctx.save()
    ctx.clip()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'
    const stripeW = innerW / 7
    for (let i = 0; i < 7; i += 2) {
      ctx.fillRect(innerLeft + i * stripeW, topY, stripeW, innerH)
    }
    ctx.restore()

    // Danger line
    const isWarn = this.dangerRatio > 0.14
    const pulse = isWarn ? 0.55 + 0.45 * Math.sin(nowMs * 0.016) : 0.48

    if (isWarn) {
      ctx.fillStyle = `rgba(255, 65, 85, ${0.14 * pulse})`
      ctx.fillRect(innerLeft + 4, topY, innerW - 8, dangerLineY - topY)
    }

    ctx.save()
    ctx.strokeStyle = isWarn
      ? `rgba(255, 42, 62, ${0.65 + 0.35 * pulse})`
      : 'rgba(235, 92, 92, 0.46)'
    ctx.lineWidth = isWarn ? 3.5 : 2.5
    ctx.setLineDash([12, 9])
    ctx.beginPath()
    ctx.moveTo(innerLeft + 8, dangerLineY)
    ctx.lineTo(innerRight - 8, dangerLineY)
    ctx.stroke()
    ctx.restore()

    ctx.restore()
  }

  drawBasketFront(ctx) {
    const {
      width,
      height,
      innerLeft,
      innerRight,
      innerBottom,
      wallVisualThickness,
      floorVisualHeight,
    } = GAME_CONFIG
    const topY = 90

    ctx.save()

    // Wooden/Amber arcade frame gradient
    const frameGrad = ctx.createLinearGradient(0, topY, 0, height)
    frameGrad.addColorStop(0, '#f3a65b')
    frameGrad.addColorStop(0.5, '#de8239')
    frameGrad.addColorStop(1, '#b85b1e')

    ctx.fillStyle = frameGrad
    ctx.strokeStyle = '#75330a'
    ctx.lineWidth = 3

    // Left wall
    ctx.beginPath()
    ctx.roundRect(
      innerLeft - wallVisualThickness,
      topY - 4,
      wallVisualThickness,
      innerBottom - topY + floorVisualHeight + 4,
      [12, 6, 0, 18]
    )
    ctx.fill()
    ctx.stroke()

    // Right wall
    ctx.beginPath()
    ctx.roundRect(
      innerRight,
      topY - 4,
      wallVisualThickness,
      innerBottom - topY + floorVisualHeight + 4,
      [6, 12, 18, 0]
    )
    ctx.fill()
    ctx.stroke()

    // Bottom floor bar
    ctx.beginPath()
    ctx.roundRect(
      innerLeft - wallVisualThickness,
      innerBottom,
      width,
      floorVisualHeight,
      [0, 0, 18, 18]
    )
    ctx.fill()
    ctx.stroke()

    // Glossy inner rim highlight on top of walls
    ctx.fillStyle = 'rgba(255, 240, 200, 0.45)'
    ctx.beginPath()
    ctx.roundRect(innerLeft - wallVisualThickness + 4, topY, 5, innerBottom - topY, 3)
    ctx.roundRect(innerRight + 4, topY, 5, innerBottom - topY, 3)
    ctx.fill()

    ctx.restore()
  }

  drawAimGuideAndPreview(ctx, nowMs) {
    if (!this.started || !this.canDrop || this.paused || this.gameOver) return

    const radius = FRUITS[this.currentLevel].radius
    const bob = Math.sin(nowMs * 0.005) * 3.0
    const previewY = GAME_CONFIG.dropY + bob
    const bottomY = this.physics.getAimGuideBottomY(this.dropX, radius, this.fruits)

    ctx.save()

    // Dashed drop guide line
    ctx.strokeStyle = 'rgba(130, 82, 38, 0.34)'
    ctx.lineWidth = 2.5
    ctx.setLineDash([7, 7])
    ctx.beginPath()
    ctx.moveTo(this.dropX, previewY + radius * 0.65)
    ctx.lineTo(this.dropX, Math.max(previewY + radius * 0.65, bottomY))
    ctx.stroke()
    ctx.setLineDash([])

    // Soft target ring at landing spot
    ctx.strokeStyle = 'rgba(255, 112, 67, 0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(this.dropX, bottomY, Math.min(radius, 18), 0, Math.PI * 2)
    ctx.stroke()

    // Preview fruit shadow + sprite
    const sprite = getFruitSprite(this.currentLevel)
    ctx.fillStyle = 'rgba(22, 16, 46, 0.18)'
    ctx.beginPath()
    ctx.arc(this.dropX + 3, previewY + 6, radius * 0.96, 0, Math.PI * 2)
    ctx.fill()

    ctx.drawImage(
      sprite.canvas,
      this.dropX - sprite.logicalSize / 2,
      previewY - sprite.logicalSize / 2,
      sprite.logicalSize,
      sprite.logicalSize
    )

    ctx.restore()
  }

  loop(now) {
    this.rafId = requestAnimationFrame(this.loop)

    const rawDelta = now - this.lastFrameTime
    this.lastFrameTime = now
    const deltaMs = Math.min(rawDelta, 32)

    if (this.started && !this.paused && !this.gameOver) {
      if (this.keysHeld.has('ArrowLeft')) {
        this.clampDropX(this.dropX - deltaMs * 0.44)
      }
      if (this.keysHeld.has('ArrowRight')) {
        this.clampDropX(this.dropX + deltaMs * 0.44)
      }

      this.physics.step(deltaMs)
      this.processMerges()
      this.physics.enforceBounds(this.fruits)

      for (const fruit of this.fruits.values()) {
        fruit.syncVisual(deltaMs)
      }

      this.particles.update(deltaMs)
      this.checkGameOver(deltaMs)
    }

    this.render2D(now)
  }

  destroy() {
    cancelAnimationFrame(this.rafId)
    if (this.dropCooldownTimer) clearTimeout(this.dropCooldownTimer)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('resize', this.handleResize)
    this.resizeObserver?.disconnect()
  }
}
