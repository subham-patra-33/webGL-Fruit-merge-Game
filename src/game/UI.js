import { FRUITS } from './FruitData.js'

export class GameUI {
  constructor(rootElement, callbacks) {
    this.root = rootElement
    this.callbacks = callbacks
    this.thumbnails = []
    this.highestUnlockedLevel = 0
    this.guideOpen = false
    this.celebrateTimer = null

    this.render()
    this.cacheElements()
    this.bindEvents()
  }

  render() {
    this.root.innerHTML = `
      <div id="game-stage" class="game-stage">
        <div id="webgl-layer" class="webgl-layer"></div>
        <div id="floating-scores" class="floating-scores" aria-hidden="true"></div>

        <!-- Floating Gaming HUD -->
        <header id="hud-top" class="hud-top hidden" aria-label="Game HUD">
          <div class="hud-cluster hud-left">
            <div class="hud-pill hud-logo" aria-label="Fruit Merge">
              <span class="hud-logo-icon" aria-hidden="true">🍉</span>
              <span class="hud-logo-text">FRUIT MERGE</span>
            </div>

            <div class="hud-pill hud-stat">
              <span class="hud-label">SCORE</span>
              <strong id="score" class="hud-value">0</strong>
            </div>

            <div class="hud-pill hud-stat hud-best">
              <span class="hud-label">BEST</span>
              <strong id="best" class="hud-value">0</strong>
            </div>
          </div>

          <div class="hud-cluster hud-right">
            <div class="hud-pill hud-next" aria-live="polite">
              <div class="hud-next-meta">
                <span class="hud-label">NEXT</span>
                <strong id="next-name" class="hud-next-name">Cherry</strong>
              </div>
              <img id="next-preview-img" class="hud-next-img" alt="Next fruit preview" />
            </div>

            <div class="hud-actions" role="toolbar" aria-label="Game actions">
              <button type="button" id="guide-btn" class="hud-icon-btn" aria-expanded="false" aria-controls="evolution-popover" title="Fruit Evolution Order">
                <span aria-hidden="true">🍒</span>
              </button>
              <button type="button" id="sound-btn" class="hud-icon-btn" aria-pressed="false" title="Toggle Sound Effects">
                <span class="btn-icon" aria-hidden="true">🔊</span>
              </button>
              <button type="button" id="music-btn" class="hud-icon-btn" aria-pressed="true" title="Toggle Background Music">
                <span class="btn-icon" aria-hidden="true">🎵</span>
              </button>
              <button type="button" id="pause-btn" class="hud-icon-btn" aria-pressed="false" title="Pause Game (P)">
                <span class="btn-icon" aria-hidden="true">⏸</span>
              </button>
              <button type="button" id="restart-btn" class="hud-icon-btn hud-icon-accent" title="Restart Game (R)">
                <span aria-hidden="true">↻</span>
              </button>
            </div>
          </div>
        </header>

        <!-- Collapsible Fruit Evolution Popover -->
        <aside id="evolution-popover" class="evolution-popover hidden" aria-label="Fruit evolution order">
          <div class="popover-header">
            <span class="hud-label">EVOLUTION ORDER</span>
            <button type="button" id="close-guide-btn" class="popover-close" aria-label="Close evolution guide">✕</button>
          </div>
          <ol id="evolution-list" class="evolution-list"></ol>
        </aside>

        <!-- Dynamic Alerts -->
        <div id="danger-banner" class="danger-banner hidden" role="status" aria-live="polite">
          ⚠ OVERFLOW WARNING
        </div>
        <div id="watermelon-banner" class="watermelon-banner hidden" role="status" aria-live="polite">
          🍉 WATERMELON CREATED! +120
        </div>

        <!-- Mobile quick drop button -->
        <button type="button" id="drop-btn" class="mobile-drop-btn hidden" aria-label="Drop fruit">
          DROP ↓
        </button>

        <!-- Start Screen -->
        <section id="start-screen" class="screen-overlay start-overlay" aria-label="Start screen">
          <div class="arcade-card start-card">
            <div class="start-emblem" aria-hidden="true">🍉</div>
            <p class="arcade-eyebrow">3D ARCADE PUZZLE</p>
            <h1 class="arcade-title">FRUIT MERGE</h1>
            <p class="arcade-desc">
              Drop juicy 3D fruits into the basket, combine matching pairs, and evolve your way to the giant Watermelon!
            </p>
            <button type="button" id="play-btn" class="arcade-primary-btn">
              ▶ PLAY NOW
            </button>
            <div class="start-hints">
              <span><strong>Aim:</strong> Move / Drag</span>
              <span><strong>Drop:</strong> Click / Tap / <kbd>Space</kbd></span>
              <span><strong>Reset:</strong> <kbd>R</kbd></span>
            </div>
          </div>
        </section>

        <!-- Pause Overlay -->
        <section id="pause-overlay" class="screen-overlay pause-overlay hidden" aria-label="Pause screen">
          <div class="arcade-card pause-card">
            <div class="pause-emblem" aria-hidden="true">⏸️</div>
            <h2 class="modal-title">GAME PAUSED</h2>
            <p class="arcade-desc">Your fruit stack is safe and sound.</p>
            <div class="modal-actions">
              <button type="button" id="resume-btn" class="arcade-primary-btn">▶ RESUME</button>
              <button type="button" id="pause-restart-btn" class="arcade-secondary-btn">↻ RESTART</button>
            </div>
          </div>
        </section>

        <!-- Game Over Modal -->
        <dialog id="game-over-dialog" class="game-over-dialog" aria-labelledby="game-over-title">
          <div class="arcade-card game-over-card">
            <div class="game-over-emblem" aria-hidden="true">🍉</div>
            <h2 id="game-over-title" class="modal-title game-over-title">GAME OVER</h2>
            <p class="arcade-desc">Fruits overflowed the danger line!</p>

            <div class="final-scores">
              <div class="final-box">
                <span>FINAL SCORE</span>
                <strong id="final-score">0</strong>
              </div>
              <div class="final-box">
                <span>BEST SCORE</span>
                <strong id="final-best">0</strong>
              </div>
            </div>

            <p id="new-record-pill" class="new-record-pill hidden">🎉 NEW HIGH SCORE!</p>

            <button type="button" id="play-again-btn" class="arcade-primary-btn">
              ↻ PLAY AGAIN
            </button>
          </div>
        </dialog>
      </div>
    `
  }

  cacheElements() {
    this.webglLayer = this.root.querySelector('#webgl-layer')
    this.floatingScores = this.root.querySelector('#floating-scores')

    this.hudTop = this.root.querySelector('#hud-top')
    this.scoreEl = this.root.querySelector('#score')
    this.bestEl = this.root.querySelector('#best')
    this.nextNameEl = this.root.querySelector('#next-name')
    this.nextImgEl = this.root.querySelector('#next-preview-img')

    this.guideBtn = this.root.querySelector('#guide-btn')
    this.closeGuideBtn = this.root.querySelector('#close-guide-btn')
    this.evolutionPopover = this.root.querySelector('#evolution-popover')
    this.evolutionListEl = this.root.querySelector('#evolution-list')

    this.soundBtn = this.root.querySelector('#sound-btn')
    this.musicBtn = this.root.querySelector('#music-btn')
    this.pauseBtn = this.root.querySelector('#pause-btn')
    this.restartBtn = this.root.querySelector('#restart-btn')

    this.dangerBanner = this.root.querySelector('#danger-banner')
    this.watermelonBanner = this.root.querySelector('#watermelon-banner')
    this.dropBtn = this.root.querySelector('#drop-btn')

    this.startScreen = this.root.querySelector('#start-screen')
    this.playBtn = this.root.querySelector('#play-btn')

    this.pauseOverlay = this.root.querySelector('#pause-overlay')
    this.resumeBtn = this.root.querySelector('#resume-btn')
    this.pauseRestartBtn = this.root.querySelector('#pause-restart-btn')

    this.gameOverDialog = this.root.querySelector('#game-over-dialog')
    this.finalScoreEl = this.root.querySelector('#final-score')
    this.finalBestEl = this.root.querySelector('#final-best')
    this.newRecordPill = this.root.querySelector('#new-record-pill')
    this.playAgainBtn = this.root.querySelector('#play-again-btn')
  }

  bindEvents() {
    this.playBtn.addEventListener('click', () => this.callbacks.onStartGame?.())
    this.soundBtn.addEventListener('click', () => this.callbacks.onToggleSound?.())
    this.musicBtn.addEventListener('click', () => this.callbacks.onToggleMusic?.())
    this.pauseBtn.addEventListener('click', () => this.callbacks.onTogglePause?.())
    this.resumeBtn.addEventListener('click', () => this.callbacks.onTogglePause?.())
    this.restartBtn.addEventListener('click', () => this.callbacks.onRestart?.())
    this.pauseRestartBtn.addEventListener('click', () => this.callbacks.onRestart?.())
    this.playAgainBtn.addEventListener('click', () => this.callbacks.onRestart?.())
    this.dropBtn.addEventListener('click', () => this.callbacks.onDrop?.())

    this.guideBtn.addEventListener('click', () => this.toggleGuide())
    this.closeGuideBtn.addEventListener('click', () => this.toggleGuide(false))

    this.gameOverDialog.addEventListener('cancel', event => {
      event.preventDefault()
      this.callbacks.onRestart?.()
    })
  }

  toggleGuide(force) {
    this.guideOpen = typeof force === 'boolean' ? force : !this.guideOpen
    this.evolutionPopover.classList.toggle('hidden', !this.guideOpen)
    this.guideBtn.setAttribute('aria-expanded', String(this.guideOpen))
  }

  setGameStarted(started) {
    this.startScreen.classList.toggle('hidden', started)
    this.hudTop.classList.toggle('hidden', !started)
    this.dropBtn.classList.toggle('hidden', !started)
    if (!started) {
      this.toggleGuide(false)
    }
  }

  setThumbnails(thumbnails) {
    this.thumbnails = thumbnails
    this.renderEvolutionList()
  }

  renderEvolutionList() {
    this.evolutionListEl.innerHTML = FRUITS.map(fruit => {
      const src = this.thumbnails[fruit.level] || ''
      const unlocked = fruit.level <= this.highestUnlockedLevel
      return `
        <li class="evo-item ${unlocked ? 'unlocked' : ''}" data-level="${fruit.level}" title="${fruit.name} (+${fruit.points} pts)">
          ${src ? `<img src="${src}" alt="${fruit.name}" class="evo-icon" />` : `<span class="evo-dot" style="background:${fruit.color}"></span>`}
          <span class="evo-name">${fruit.name}</span>
        </li>
      `
    }).join('')
  }

  markUnlocked(level) {
    if (level > this.highestUnlockedLevel) {
      this.highestUnlockedLevel = level
      const items = this.evolutionListEl.querySelectorAll('.evo-item')
      items.forEach(item => {
        const itemLevel = Number(item.dataset.level)
        if (itemLevel <= this.highestUnlockedLevel) {
          item.classList.add('unlocked')
        }
      })
    }
  }

  resetUnlocked(initialLevel = 0) {
    this.highestUnlockedLevel = initialLevel
    const items = this.evolutionListEl.querySelectorAll('.evo-item')
    items.forEach(item => {
      const itemLevel = Number(item.dataset.level)
      item.classList.toggle('unlocked', itemLevel <= initialLevel)
    })
  }

  updateScore(score, bestScore, animate = true) {
    this.scoreEl.textContent = score.toLocaleString()
    this.bestEl.textContent = bestScore.toLocaleString()

    if (animate) {
      this.scoreEl.classList.remove('bump')
      void this.scoreEl.offsetWidth
      this.scoreEl.classList.add('bump')
    }
  }

  updateNextFruit(level) {
    const fruit = FRUITS[level]
    this.nextNameEl.textContent = fruit.name
    if (this.thumbnails[level]) {
      this.nextImgEl.src = this.thumbnails[level]
      this.nextImgEl.alt = `Next fruit: ${fruit.name}`
    }
  }

  spawnFloatingScore(screenPctX, screenPctY, points, color) {
    const el = document.createElement('span')
    el.className = 'float-score'
    el.textContent = `+${points}`
    el.style.left = `${screenPctX}%`
    el.style.top = `${screenPctY}%`
    if (color) {
      el.style.color = color
    }
    this.floatingScores.appendChild(el)
    el.addEventListener('animationend', () => el.remove(), { once: true })
  }

  showWatermelonCelebration() {
    if (this.celebrateTimer) {
      clearTimeout(this.celebrateTimer)
    }
    this.watermelonBanner.classList.remove('hidden')
    this.celebrateTimer = window.setTimeout(() => {
      this.watermelonBanner.classList.add('hidden')
      this.celebrateTimer = null
    }, 2800)
  }

  clearFloatingScores() {
    this.floatingScores.innerHTML = ''
    this.watermelonBanner.classList.add('hidden')
    if (this.celebrateTimer) {
      clearTimeout(this.celebrateTimer)
      this.celebrateTimer = null
    }
  }

  setDangerWarning(ratio) {
    const active = ratio > 0.14
    this.dangerBanner.classList.toggle('hidden', !active)
  }

  setDropEnabled(enabled) {
    this.dropBtn.disabled = !enabled
  }

  setSoundState(muted) {
    const icon = this.soundBtn.querySelector('.btn-icon')
    this.soundBtn.setAttribute('aria-pressed', String(muted))
    this.soundBtn.classList.toggle('is-off', muted)
    icon.textContent = muted ? '🔇' : '🔊'
  }

  setMusicState(enabled) {
    const icon = this.musicBtn.querySelector('.btn-icon')
    this.musicBtn.setAttribute('aria-pressed', String(enabled))
    this.musicBtn.classList.toggle('is-off', !enabled)
    icon.textContent = enabled ? '🎵' : '🎶'
  }

  setPaused(paused) {
    const icon = this.pauseBtn.querySelector('.btn-icon')
    this.pauseBtn.setAttribute('aria-pressed', String(paused))
    icon.textContent = paused ? '▶' : '⏸'
    this.pauseOverlay.classList.toggle('hidden', !paused)
    this.dropBtn.disabled = paused
    if (paused) {
      this.toggleGuide(false)
    }
  }

  showGameOver(finalScore, bestScore, isNewRecord) {
    this.finalScoreEl.textContent = finalScore.toLocaleString()
    this.finalBestEl.textContent = bestScore.toLocaleString()
    this.newRecordPill.classList.toggle('hidden', !isNewRecord)
    this.dropBtn.disabled = true
    this.toggleGuide(false)

    if (!this.gameOverDialog.open) {
      this.gameOverDialog.showModal()
    }
  }

  hideGameOver() {
    if (this.gameOverDialog.open) {
      this.gameOverDialog.close()
    }
    this.dangerBanner.classList.add('hidden')
    this.dropBtn.disabled = false
  }
}
