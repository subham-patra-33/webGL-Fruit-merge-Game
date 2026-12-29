import { FRUITS } from './FruitData.js'
import { getPlayerId, getPlayerName, setPlayerName } from '../services/leaderboard.js'
import { AD_SLOTS, mountAdSlot } from '../services/ads.js'

const GAME_ICON_SVG = `
  <svg class="arcade-game-svg" viewBox="0 0 48 48" width="28" height="28" aria-hidden="true">
    <defs>
      <radialGradient id="wm-grad" cx="35%" cy="32%" r="68%">
        <stop offset="0%" stop-color="#7ef28a"/>
        <stop offset="58%" stop-color="#2ea847"/>
        <stop offset="100%" stop-color="#135c24"/>
      </radialGradient>
    </defs>
    <circle cx="24" cy="25" r="20" fill="url(#wm-grad)" stroke="#0d3d18" stroke-width="2.5"/>
    <path d="M15 8 C12 20, 12 30, 15 42" fill="none" stroke="#134e20" stroke-width="3" stroke-linecap="round"/>
    <path d="M24 6 C21 20, 21 30, 24 44" fill="none" stroke="#134e20" stroke-width="3" stroke-linecap="round"/>
    <path d="M33 8 C36 20, 36 30, 33 42" fill="none" stroke="#134e20" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="16" cy="17" rx="5.5" ry="2.8" transform="rotate(-30 16 17)" fill="rgba(255,255,255,0.55)"/>
    <circle cx="18.5" cy="24" r="2.1" fill="#1e1318"/>
    <circle cx="29.5" cy="24" r="2.1" fill="#1e1318"/>
    <path d="M20.5 28.5 Q24 32.5 27.5 28.5" fill="none" stroke="#1e1318" stroke-width="2.2" stroke-linecap="round"/>
  </svg>
`

export class GameUI {
  constructor(rootElement, callbacks) {
    this.root = rootElement
    this.callbacks = callbacks
    this.thumbnails = []
    this.highestUnlockedLevel = 0
    this.guideOpen = false
    this.celebrateTimer = null
    this.windowState = 'normal' // 'normal' | 'minimized' | 'maximized'
    this.previousWindowState = 'normal'
    this.latestScore = 0
    this.latestBest = 0
    this.leaderboardPeriod = 'all'
    this.pendingSubmission = null

    this.render()
    this.cacheElements()
    this.bindEvents()
  }

  render() {
    this.root.innerHTML = `
      <div id="arcade-shell" class="arcade-shell" data-window-state="normal">
        <!-- Main Arcade Game Window -->
        <div id="arcade-window" class="arcade-window" role="application" aria-label="Fruit Merge 2D Arcade Game">
          <!-- Desktop Game Window Header -->
          <div id="window-header" class="window-header">
            <div class="window-brand">
              <span class="window-icon">${GAME_ICON_SVG}</span>
              <span class="window-title">FRUIT MERGE</span>
              <span class="window-badge">2D ARCADE</span>
            </div>
         <div class="window-controls" aria-label="Window controls">
  <button type="button" id="win-max-btn" class="win-btn win-max"
    title="Maximize" aria-label="Maximize or restore game window">
    <span class="win-max-icon" aria-hidden="true">□</span>
  </button>
</div>
          </div>

          <!-- Game Viewport -->
          <div id="game-stage" class="game-stage">
            <div id="canvas-layer" class="canvas-layer"></div>

            <!-- In-Game Arcade HUD -->
            <header id="hud-top" class="hud-top hidden" aria-label="Game HUD">
              <div class="hud-cluster hud-left">
                <div class="hud-pill hud-stat hud-score-pill">
                  <span class="hud-label">SCORE</span>
                  <strong id="score" class="hud-value">0</strong>
                </div>

                <div class="hud-pill hud-stat hud-best">
                  <span class="hud-label">👑 BEST</span>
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
                  <button type="button" id="hud-leaderboard-btn" class="hud-icon-btn" title="Global Leaderboard">
                    <span aria-hidden="true">🏆</span>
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
              ⚠ OVERFLOW WARNING!
            </div>
            <div id="watermelon-banner" class="watermelon-banner hidden" role="status" aria-live="polite">
              🍉 WATERMELON CREATED! +120
            </div>

            <!-- Mobile quick drop button -->
            <button type="button" id="drop-btn" class="mobile-drop-btn hidden" aria-label="Drop fruit">
              DROP ↓
            </button>

            <!-- Title / Start Screen -->
            <section id="start-screen" class="screen-overlay start-overlay" aria-label="Title screen">
              <div id="start-floats" class="start-floats" aria-hidden="true"></div>
              <div class="arcade-card start-card">
                <div class="start-emblem">${GAME_ICON_SVG}</div>
                <p class="arcade-eyebrow">JUICY 2D PUZZLE</p>
                <h1 class="arcade-title">FRUIT MERGE</h1>
                <p class="arcade-desc">
                  Drop cute fruits into the basket, merge matching pairs, and grow the giant Watermelon!
                </p>

                <div class="start-best-badge">
                  <span>👑 BEST SCORE</span>
                  <strong id="start-best">0</strong>
                </div>

                <button type="button" id="play-btn" class="arcade-primary-btn play-hero-btn">
                  ▶ PLAY NOW
                </button>

                <button type="button" id="start-leaderboard-btn" class="arcade-ghost-btn start-lb-btn">
                  🏆 GLOBAL LEADERBOARD
                </button>

                <div class="start-hints">
                  <span><strong>Aim:</strong> Mouse / Drag / ← →</span>
                  <span><strong>Drop:</strong> Click / Tap / <kbd>Space</kbd></span>
                </div>

                <div id="ad-home-slot" class="ad-slot hidden" aria-label="Advertisement"></div>
              </div>
            </section>

            <!-- Pause Menu -->
            <section id="pause-overlay" class="screen-overlay pause-overlay hidden" aria-label="Pause menu">
              <div class="arcade-card pause-card">
                <div class="pause-emblem" aria-hidden="true">⏸️</div>
                <h2 class="modal-title">GAME PAUSED</h2>
                <p class="arcade-desc">Take a breather! Your fruit basket is waiting.</p>
                <div class="modal-actions">
                  <button type="button" id="resume-btn" class="arcade-primary-btn">▶ RESUME</button>
                  <button type="button" id="pause-restart-btn" class="arcade-secondary-btn">↻ RESTART</button>
                  <button type="button" id="pause-home-btn" class="arcade-ghost-btn">🏠 HOME</button>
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
                  <div class="final-box final-box-best">
                    <span>BEST SCORE</span>
                    <strong id="final-best">0</strong>
                  </div>
                </div>

                <p id="new-record-pill" class="new-record-pill hidden">🎉 NEW HIGH SCORE!</p>

                <!-- First-time player name entry for global leaderboard -->
                <form id="gameover-name-form" class="lb-name-form hidden">
                  <label for="gameover-name-input" class="lb-name-label">Enter your name to join the Global Leaderboard:</label>
                  <div class="lb-name-row">
                    <input id="gameover-name-input" class="lb-name-input" type="text" maxlength="16" minlength="2" placeholder="Player name..." autocomplete="nickname" required />
                    <button type="submit" class="arcade-secondary-btn lb-name-save-btn">SAVE</button>
                  </div>
                </form>
                <p id="gameover-submit-status" class="lb-submit-status hidden"></p>

                <div class="modal-actions">
                  <button type="button" id="play-again-btn" class="arcade-primary-btn">
                    ↻ PLAY AGAIN
                  </button>
                  <div class="modal-actions-row">
                    <button type="button" id="gameover-leaderboard-btn" class="arcade-secondary-btn">
                      🏆 RANKINGS
                    </button>
                    <button type="button" id="gameover-home-btn" class="arcade-ghost-btn">
                      🏠 HOME
                    </button>
                  </div>
                </div>

                <div id="ad-gameover-slot" class="ad-slot hidden" aria-label="Advertisement"></div>
              </div>
            </dialog>

            <!-- Global Leaderboard Modal -->
            <dialog id="leaderboard-dialog" class="leaderboard-dialog" aria-labelledby="leaderboard-title">
              <div class="arcade-card leaderboard-card">
                <div class="lb-header">
                  <div class="lb-title-wrap">
                    <span aria-hidden="true">🏆</span>
                    <h2 id="leaderboard-title" class="modal-title">LEADERBOARD</h2>
                  </div>
                  <button type="button" id="close-leaderboard-btn" class="popover-close" aria-label="Close leaderboard">✕</button>
                </div>

                <div class="lb-tabs" role="tablist" aria-label="Ranking period">
                  <button type="button" class="lb-tab" data-period="daily" role="tab" aria-selected="false">Daily</button>
                  <button type="button" class="lb-tab" data-period="weekly" role="tab" aria-selected="false">Weekly</button>
                  <button type="button" class="lb-tab is-active" data-period="all" role="tab" aria-selected="true">All-Time</button>
                </div>

                <div id="lb-personal-card" class="lb-personal-card">
                  <div class="lb-personal-stat">
                    <span>YOUR RANK</span>
                    <strong id="lb-my-rank">—</strong>
                  </div>
                  <div class="lb-personal-stat">
                    <span>GLOBAL BEST</span>
                    <strong id="lb-my-global-best">0</strong>
                  </div>
                  <div class="lb-personal-stat">
                    <span>LOCAL BEST</span>
                    <strong id="lb-my-local-best">0</strong>
                  </div>
                </div>

                <form id="lb-profile-form" class="lb-profile-form">
                  <input id="lb-profile-input" class="lb-name-input" type="text" maxlength="16" minlength="2" placeholder="Set player name (2–16 chars)" autocomplete="nickname" />
                  <button type="submit" class="lb-profile-save">Update Name</button>
                </form>

                <div id="lb-status" class="lb-status hidden"></div>
                <ol id="lb-list" class="lb-list" aria-label="Top 10 players"></ol>
              </div>
            </dialog>
          </div>
        </div>
      </div>
    `
  }

  cacheElements() {
    this.arcadeShell = this.root.querySelector('#arcade-shell')
    this.arcadeWindow = this.root.querySelector('#arcade-window')
    this.winMaxBtn = this.root.querySelector('#win-max-btn')

    this.canvasLayer = this.root.querySelector('#canvas-layer')
    this.hudTop = this.root.querySelector('#hud-top')
    this.scoreEl = this.root.querySelector('#score')
    this.bestEl = this.root.querySelector('#best')
    this.startBestEl = this.root.querySelector('#start-best')
    this.nextNameEl = this.root.querySelector('#next-name')
    this.nextImgEl = this.root.querySelector('#next-preview-img')

    this.guideBtn = this.root.querySelector('#guide-btn')
    this.hudLeaderboardBtn = this.root.querySelector('#hud-leaderboard-btn')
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
    this.startFloats = this.root.querySelector('#start-floats')
    this.playBtn = this.root.querySelector('#play-btn')
    this.startLeaderboardBtn = this.root.querySelector('#start-leaderboard-btn')
    this.adHomeSlot = this.root.querySelector('#ad-home-slot')

    this.pauseOverlay = this.root.querySelector('#pause-overlay')
    this.resumeBtn = this.root.querySelector('#resume-btn')
    this.pauseRestartBtn = this.root.querySelector('#pause-restart-btn')
    this.pauseHomeBtn = this.root.querySelector('#pause-home-btn')

    this.gameOverDialog = this.root.querySelector('#game-over-dialog')
    this.finalScoreEl = this.root.querySelector('#final-score')
    this.finalBestEl = this.root.querySelector('#final-best')
    this.newRecordPill = this.root.querySelector('#new-record-pill')
    this.gameOverNameForm = this.root.querySelector('#gameover-name-form')
    this.gameOverNameInput = this.root.querySelector('#gameover-name-input')
    this.gameOverSubmitStatus = this.root.querySelector('#gameover-submit-status')
    this.playAgainBtn = this.root.querySelector('#play-again-btn')
    this.gameOverLeaderboardBtn = this.root.querySelector('#gameover-leaderboard-btn')
    this.gameOverHomeBtn = this.root.querySelector('#gameover-home-btn')
    this.adGameOverSlot = this.root.querySelector('#ad-gameover-slot')

    this.leaderboardDialog = this.root.querySelector('#leaderboard-dialog')
    this.closeLeaderboardBtn = this.root.querySelector('#close-leaderboard-btn')
    this.lbTabs = Array.from(this.root.querySelectorAll('.lb-tab'))
    this.lbMyRankEl = this.root.querySelector('#lb-my-rank')
    this.lbMyGlobalBestEl = this.root.querySelector('#lb-my-global-best')
    this.lbMyLocalBestEl = this.root.querySelector('#lb-my-local-best')
    this.lbProfileForm = this.root.querySelector('#lb-profile-form')
    this.lbProfileInput = this.root.querySelector('#lb-profile-input')
    this.lbStatusEl = this.root.querySelector('#lb-status')
    this.lbListEl = this.root.querySelector('#lb-list')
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
    this.pauseHomeBtn.addEventListener('click', () => this.callbacks.onGoHome?.())
    this.gameOverHomeBtn.addEventListener('click', () => this.callbacks.onGoHome?.())
    this.dropBtn.addEventListener('click', () => this.callbacks.onDrop?.())

    this.guideBtn.addEventListener('click', () => this.toggleGuide())
    this.closeGuideBtn.addEventListener('click', () => this.toggleGuide(false))
    this.hudLeaderboardBtn.addEventListener('click', () => this.openLeaderboard())
    this.startLeaderboardBtn.addEventListener('click', () => this.openLeaderboard())
    this.gameOverLeaderboardBtn.addEventListener('click', () => this.openLeaderboard())
    this.closeLeaderboardBtn.addEventListener('click', () => this.closeLeaderboard())

    this.leaderboardDialog.addEventListener('click', event => {
      if (event.target === this.leaderboardDialog) this.closeLeaderboard()
    })

    for (const tab of this.lbTabs) {
      tab.addEventListener('click', () => {
        this.leaderboardPeriod = tab.dataset.period || 'all'
        for (const t of this.lbTabs) {
          const active = t === tab
          t.classList.toggle('is-active', active)
          t.setAttribute('aria-selected', String(active))
        }
        this.loadLeaderboard()
      })
    }

    this.lbProfileForm.addEventListener('submit', event => {
      event.preventDefault()
      const saved = setPlayerName(this.lbProfileInput.value)
      if (saved) {
        this.lbProfileInput.value = saved
        this.lbStatusEl.textContent = `Saved player name: ${saved}`
        this.lbStatusEl.classList.remove('hidden')
      }
    })

    this.gameOverNameForm.addEventListener('submit', event => {
      event.preventDefault()
      const saved = setPlayerName(this.gameOverNameInput.value)
      if (saved && this.pendingSubmission) {
        this.gameOverNameForm.classList.add('hidden')
        this.submitScoreFlow(this.pendingSubmission.score, this.pendingSubmission.metadata, saved)
      }
    })

  
    this.winMaxBtn.addEventListener('click', event => {
      event.stopPropagation()
      this.toggleMaximize()
    })
    this.arcadeWindow.addEventListener('click', () => {
      if (this.windowState === 'minimized') {
        this.restoreFromMinimized()
      }
    })

    this.gameOverDialog.addEventListener('cancel', event => {
      event.preventDefault()
      this.callbacks.onRestart?.()
    })
  }

  applyWindowState(nextState) {
    if (nextState === this.windowState) return

    this.windowState = nextState
    this.arcadeShell.dataset.windowState = nextState

    const isMax = nextState === 'maximized'
    const icon = this.winMaxBtn.querySelector('.win-max-icon')
    icon.textContent = isMax ? '❐' : '□'
    this.winMaxBtn.title = isMax ? 'Restore' : 'Maximize'

    if (nextState === 'minimized') {
      this.arcadeWindow.setAttribute('title', 'Click to restore Fruit Merge')
      this.callbacks.onWindowMinimize?.(true)
    } else {
      this.arcadeWindow.removeAttribute('title')
      this.callbacks.onWindowMinimize?.(false)
      requestAnimationFrame(() => this.callbacks.onWindowResize?.())
    }
  }

  minimizeWindow() {
    if (this.windowState === 'minimized') return
    this.previousWindowState = this.windowState === 'maximized' ? 'maximized' : 'normal'
    this.applyWindowState('minimized')
  }

  restoreFromMinimized() {
    if (this.windowState !== 'minimized') return
    this.applyWindowState(this.previousWindowState === 'maximized' ? 'maximized' : 'normal')
  }

  toggleMaximize() {
    this.applyWindowState(this.windowState === 'maximized' ? 'normal' : 'maximized')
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
      mountAdSlot(this.adHomeSlot, AD_SLOTS.home)
    } else if (this.adHomeSlot) {
      this.adHomeSlot.classList.add('hidden')
    }
  }

  setThumbnails(thumbnails) {
    this.thumbnails = thumbnails
    this.renderEvolutionList()
    this.renderStartFloats()
  }

  renderStartFloats() {
    if (!this.startFloats || this.thumbnails.length === 0) return
    const picks = [
      { level: 10, cls: 'sf-1' },
      { level: 7, cls: 'sf-2' },
      { level: 4, cls: 'sf-3' },
      { level: 2, cls: 'sf-4' },
      { level: 1, cls: 'sf-5' },
      { level: 0, cls: 'sf-6' },
    ]
    this.startFloats.innerHTML = picks
      .map(p => `<img src="${this.thumbnails[p.level]}" alt="" class="start-float-img ${p.cls}" />`)
      .join('')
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
    this.latestScore = score
    this.latestBest = bestScore
    this.scoreEl.textContent = score.toLocaleString()
    this.bestEl.textContent = bestScore.toLocaleString()
    this.startBestEl.textContent = bestScore.toLocaleString()

    if (this.windowState === 'minimized') {
      // Dock stays minimal; score preserved on restore
    }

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

  clearCelebration() {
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

  showGameOver(finalScore, bestScore, isNewRecord, metadata = {}) {
    this.finalScoreEl.textContent = finalScore.toLocaleString()
    this.finalBestEl.textContent = bestScore.toLocaleString()
    this.newRecordPill.classList.toggle('hidden', !isNewRecord)
    this.dropBtn.disabled = true
    this.toggleGuide(false)

    mountAdSlot(this.adGameOverSlot, AD_SLOTS.gameOver)

    this.pendingSubmission = { score: finalScore, metadata }
    const existingName = getPlayerName()
    this.gameOverSubmitStatus.classList.add('hidden')

    if (finalScore > 0) {
      if (existingName) {
        this.gameOverNameForm.classList.add('hidden')
        this.submitScoreFlow(finalScore, metadata, existingName)
      } else {
        this.gameOverNameForm.classList.remove('hidden')
      }
    } else {
      this.gameOverNameForm.classList.add('hidden')
    }

    if (!this.gameOverDialog.open) {
      this.gameOverDialog.showModal()
    }
  }

  async submitScoreFlow(score, metadata, displayName) {
    const lb = this.callbacks.leaderboard
    if (!lb) return

    this.gameOverSubmitStatus.textContent = 'Submitting score to Global Leaderboard…'
    this.gameOverSubmitStatus.classList.remove('hidden')

    const res = await lb.submitScore({ score, metadata, displayName })
    if (res.ok) {
      this.gameOverSubmitStatus.textContent = `✓ Submitted as ${res.displayName}`
    } else if (res.reason === 'unconfigured') {
      this.gameOverSubmitStatus.classList.add('hidden')
    } else {
      this.gameOverSubmitStatus.textContent = 'Saved locally (global leaderboard offline)'
    }
  }

  openLeaderboard() {
    this.toggleGuide(false)
    this.lbProfileInput.value = getPlayerName()
    this.lbMyLocalBestEl.textContent = this.latestBest.toLocaleString()
    if (!this.leaderboardDialog.open) {
      this.leaderboardDialog.showModal()
    }
    this.loadLeaderboard()
  }

  closeLeaderboard() {
    if (this.leaderboardDialog.open) {
      this.leaderboardDialog.close()
    }
  }

  async loadLeaderboard() {
    const lb = this.callbacks.leaderboard
    if (!lb) return

    this.lbStatusEl.textContent = 'Loading rankings…'
    this.lbStatusEl.classList.remove('hidden')
    this.lbListEl.innerHTML = ''
    this.lbMyRankEl.textContent = '—'
    this.lbMyGlobalBestEl.textContent = '0'

    const data = await lb.fetchRankings(this.leaderboardPeriod, 10)

    if (!data.configured) {
      this.lbStatusEl.textContent = 'Global leaderboard activates once Supabase env vars are configured.'
      return
    }
    if (data.offline) {
      this.lbStatusEl.textContent = 'Leaderboard temporarily unavailable. Local Best is still saved.'
      return
    }

    if (data.playerBest) {
      this.lbMyRankEl.textContent = `#${data.playerBest.rank}`
      this.lbMyGlobalBestEl.textContent = Number(data.playerBest.score).toLocaleString()
    }

    if (data.top.length === 0) {
      this.lbStatusEl.textContent = 'No scores yet for this period — be the first!'
      return
    }

    this.lbStatusEl.classList.add('hidden')
    const myId = getPlayerId()
    const medals = ['🥇', '🥈', '🥉']

    this.lbListEl.innerHTML = data.top
      .map(entry => {
        const isMe = entry.playerId === myId
        const rankLabel = entry.rank <= 3 ? medals[entry.rank - 1] : `#${entry.rank}`
        const topClass = entry.rank <= 3 ? `is-top-${entry.rank}` : ''
        const safeName = String(entry.displayName || 'Player').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]))
        return `
          <li class="lb-row ${topClass} ${isMe ? 'is-me' : ''}">
            <span class="lb-rank">${rankLabel}</span>
            <span class="lb-player">${safeName}${isMe ? ' <em>(You)</em>' : ''}</span>
            <strong class="lb-score">${Number(entry.score).toLocaleString()}</strong>
          </li>
        `
      })
      .join('')
  }

  hideGameOver() {
    if (this.gameOverDialog.open) {
      this.gameOverDialog.close()
    }
    this.dangerBanner.classList.add('hidden')
    this.dropBtn.disabled = false
  }
}
