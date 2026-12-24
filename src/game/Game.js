import * as THREE from 'three'
import { FRUITS, GAME_CONFIG, pickRandomSpawnLevel } from './FruitData.js'
import { createFruitModel, disposeFruitModel, generateFruitThumbnails } from './FruitModels.js'
import { Fruit } from './Fruit.js'
import { PhysicsWorld } from './Physics.js'
import { ParticleSystem } from './Particles.js'
import { SoundManager } from './SoundManager.js'
import { GameUI } from './UI.js'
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
    this.ambientMotes = []
    this.showcaseFruits = []
    this.dangerSegments = []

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
    this.activeTouchPointerId = null
    this.keysHeld = new Set()

    this.raycaster = new THREE.Raycaster()
    this.pointerNdc = new THREE.Vector2()
    this.playPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)

    this.sound = new SoundManager()
    this.ui = new GameUI(rootElement, {
      onStartGame: () => this.startGame(),
      onToggleSound: () => this.handleToggleSound(),
      onToggleMusic: () => this.handleToggleMusic(),
      onTogglePause: () => this.togglePause(),
      onRestart: () => this.reset(),
      onDrop: () => this.tryDrop(),
    })

    this.initScene()
    this.physics = new PhysicsWorld({
      onImpact: (speed, bodyIds) => this.handleImpact(speed, bodyIds),
    })
    this.particles = new ParticleSystem(this.scene)

    const thumbnails = generateFruitThumbnails(this.renderer)
    this.ui.setThumbnails(thumbnails)
    this.ui.updateScore(this.score, this.bestScore, false)
    this.ui.updateNextFruit(this.nextLevel)
    this.ui.resetUnlocked(Math.max(this.currentLevel, this.nextLevel))
    this.ui.setSoundState(this.sound.sfxMuted)
    this.ui.setMusicState(this.sound.musicEnabled)
    this.ui.setGameStarted(false)

    this.buildPreviewFruit()
    this.bindInputs()
    this.handleResize()

    this.lastFrameTime = performance.now()
    this.loop = this.loop.bind(this)
    this.rafId = requestAnimationFrame(this.loop)
  }

  initScene() {
    const width = this.ui.webglLayer.clientWidth || window.innerWidth
    const height = this.ui.webglLayer.clientHeight || window.innerHeight

    this.scene = new THREE.Scene()

    this.camera = new THREE.PerspectiveCamera(38, width / height, 10, 4800)
    this.camera.position.set(0, 38, 1320)
    this.camera.lookAt(0, 18, 0)

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(width, height, false)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12

    this.ui.webglLayer.appendChild(this.renderer.domElement)

    this.setupStudioEnvironment()
    this.setupLighting()
    this.buildSkyAndEnvironment()
    this.buildContainerVisual()
    this.buildAimGuide()
    this.buildShowcaseFruits()
  }

  setupStudioEnvironment() {
    // Procedural studio reflections for glossy fruit clearcoat & glass basket edges
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const envScene = new THREE.Scene()
    envScene.background = new THREE.Color('#232056')

    const topPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ color: '#fff6e8', side: THREE.DoubleSide })
    )
    topPanel.position.set(0, 8, 4)
    topPanel.rotation.x = Math.PI / 2

    const warmPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({ color: '#ffbe82', side: THREE.DoubleSide })
    )
    warmPanel.position.set(8, 2, 3)
    warmPanel.rotation.y = -Math.PI / 2

    const coolPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({ color: '#8bb8ff', side: THREE.DoubleSide })
    )
    coolPanel.position.set(-8, 3, -2)
    coolPanel.rotation.y = Math.PI / 2

    envScene.add(topPanel, warmPanel, coolPanel)
    this.envRenderTarget = pmrem.fromScene(envScene, 0.04)
    this.scene.environment = this.envRenderTarget.texture
    this.scene.environmentIntensity = 0.85

    topPanel.geometry.dispose()
    topPanel.material.dispose()
    warmPanel.geometry.dispose()
    warmPanel.material.dispose()
    coolPanel.geometry.dispose()
    coolPanel.material.dispose()
    pmrem.dispose()
  }

  setupLighting() {
    // Warm top bounce + deep indigo ambient shadow fill
    const hemi = new THREE.HemisphereLight(0xfff0dd, 0x29235c, 1.35)
    this.scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfff4e2, 2.25)
    keyLight.position.set(-220, 560, 560)
    keyLight.target.position.set(0, -40, 0)
    keyLight.castShadow = true
    const shadowSize = window.innerWidth < 768 ? 512 : 1024
    keyLight.shadow.mapSize.set(shadowSize, shadowSize)
    keyLight.shadow.camera.left = -420
    keyLight.shadow.camera.right = 420
    keyLight.shadow.camera.top = 480
    keyLight.shadow.camera.bottom = -480
    keyLight.shadow.camera.near = 80
    keyLight.shadow.camera.far = 1600
    keyLight.shadow.bias = -0.0005
    this.scene.add(keyLight, keyLight.target)

    // Warm golden rim + cool indigo back-rim for crisp 3D depth separation
    const warmRim = new THREE.DirectionalLight(0xffb67a, 0.85)
    warmRim.position.set(420, -120, 320)
    this.scene.add(warmRim)

    const coolRim = new THREE.DirectionalLight(0x7ca2ff, 0.65)
    coolRim.position.set(-380, 120, -280)
    this.scene.add(coolRim)
  }

  buildSkyAndEnvironment() {
    // Deep blue/purple twilight arcade sky dome
    const skyGeo = new THREE.SphereGeometry(2800, 32, 20)
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#090d26') },
        midColor: { value: new THREE.Color('#19194a') },
        bottomColor: { value: new THREE.Color('#34205e') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp((vWorldPos.y + 850.0) / 2400.0, 0.0, 1.0);
          vec3 col = mix(bottomColor, midColor, smoothstep(0.0, 0.45, h));
          col = mix(col, topColor, smoothstep(0.42, 1.0, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
    this.scene.add(new THREE.Mesh(skyGeo, skyMat))

    // Soft radial atmospheric glow behind the basket (no solid geometry edge)
    const glowCanvas = document.createElement('canvas')
    glowCanvas.width = 256
    glowCanvas.height = 256
    const gCtx = glowCanvas.getContext('2d')
    const rad = gCtx.createRadialGradient(128, 128, 10, 128, 128, 128)
    rad.addColorStop(0, 'rgba(130, 118, 255, 0.28)')
    rad.addColorStop(0.45, 'rgba(90, 74, 210, 0.12)')
    rad.addColorStop(1, 'rgba(90, 74, 210, 0)')
    gCtx.fillStyle = rad
    gCtx.fillRect(0, 0, 256, 256)
    const glowTex = new THREE.CanvasTexture(glowCanvas)
    glowTex.colorSpace = THREE.SRGBColorSpace
    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
    glowSprite.scale.set(1450, 1450, 1)
    glowSprite.position.set(0, 10, -450)
    this.scene.add(glowSprite)

    // Subtle floating environmental starlight / golden motes
    const moteGeo = new THREE.SphereGeometry(1, 10, 8)
    const motePalette = ['#ffe4a3', '#a5c4ff', '#f3b8ff', '#9af0ff']
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: motePalette[i % motePalette.length],
        transparent: true,
        opacity: 0.22 + (i % 4) * 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
      const mesh = new THREE.Mesh(moteGeo, mat)
      const radius = 2.2 + (i % 4) * 1.6
      const baseX = ((i % 7) - 3) * 230 + (Math.random() - 0.5) * 90
      const baseY = ((Math.floor(i / 7) - 1.5) * 240) + (Math.random() - 0.5) * 80
      const baseZ = -260 - (i % 5) * 140

      mesh.scale.setScalar(radius)
      mesh.position.set(baseX, baseY, baseZ)
      this.scene.add(mesh)

      this.ambientMotes.push({
        mesh,
        baseX,
        baseY,
        baseOpacity: mat.opacity,
        speed: 0.4 + (i % 5) * 0.14,
        phase: i * 0.85,
        ampX: 14 + (i % 3) * 8,
        ampY: 16 + (i % 4) * 7,
      })
    }
  }

  buildContainerVisual() {
    const {
      width,
      height,
      innerLeft,
      innerRight,
      innerBottom,
      wallVisualThickness,
      floorVisualHeight,
    } = GAME_CONFIG

    const halfW = width / 2
    const halfH = height / 2
    const leftInnerX = innerLeft - halfW
    const rightInnerX = innerRight - halfW
    const leftOuterX = -halfW
    const rightOuterX = halfW
    const floorTopY = halfH - innerBottom
    const bottomOuterY = floorTopY - floorVisualHeight
    const topRimY = halfH - 102

    const innerWidth = innerRight - innerLeft
    const wallHeight = topRimY - floorTopY
    const wallCenterY = (topRimY + floorTopY) / 2
    const containerDepth = 200

    // Translucent frosted glass side walls (modular clean boxes + rounded caps, zero concave extrusion artifacts)
    const glassWallMat = new THREE.MeshPhysicalMaterial({
      color: '#a8c2ff',
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    })

    const leftGlassWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallVisualThickness, wallHeight, containerDepth),
      glassWallMat
    )
    leftGlassWall.position.set(leftOuterX + wallVisualThickness / 2, wallCenterY, 0)
    this.scene.add(leftGlassWall)

    const rightGlassWall = new THREE.Mesh(
      new THREE.BoxGeometry(wallVisualThickness, wallHeight, containerDepth),
      glassWallMat
    )
    rightGlassWall.position.set(rightOuterX - wallVisualThickness / 2, wallCenterY, 0)
    this.scene.add(rightGlassWall)

    // Smooth rounded top edge caps & glowing subtle edge rails
    const capGeo = new THREE.CylinderGeometry(
      wallVisualThickness / 2,
      wallVisualThickness / 2,
      containerDepth,
      18
    )
    capGeo.rotateX(Math.PI / 2)

    const rimMetalMat = new THREE.MeshPhysicalMaterial({
      color: '#e6b87d',
      roughness: 0.32,
      metalness: 0.45,
      clearcoat: 0.55,
    })

    const leftCap = new THREE.Mesh(capGeo, rimMetalMat)
    leftCap.position.set(leftOuterX + wallVisualThickness / 2, topRimY, 0)
    const rightCap = new THREE.Mesh(capGeo, rimMetalMat)
    rightCap.position.set(rightOuterX - wallVisualThickness / 2, topRimY, 0)
    this.scene.add(leftCap, rightCap)

    // Subtle glowing cyan/lavender front edge highlights on the glass walls
    const edgeGlowMat = new THREE.MeshBasicMaterial({
      color: '#b8d4ff',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
    const leftEdgeFront = new THREE.Mesh(new THREE.BoxGeometry(3, wallHeight, 3), edgeGlowMat)
    leftEdgeFront.position.set(leftInnerX + 1.5, wallCenterY, containerDepth / 2)
    const rightEdgeFront = new THREE.Mesh(new THREE.BoxGeometry(3, wallHeight, 3), edgeGlowMat)
    rightEdgeFront.position.set(rightInnerX - 1.5, wallCenterY, containerDepth / 2)
    const leftEdgeOuter = new THREE.Mesh(new THREE.BoxGeometry(2.5, wallHeight, 3), edgeGlowMat)
    leftEdgeOuter.position.set(leftOuterX + 1.5, wallCenterY, containerDepth / 2)
    const rightEdgeOuter = new THREE.Mesh(new THREE.BoxGeometry(2.5, wallHeight, 3), edgeGlowMat)
    rightEdgeOuter.position.set(rightOuterX - 1.5, wallCenterY, containerDepth / 2)
    this.scene.add(leftEdgeFront, rightEdgeFront, leftEdgeOuter, rightEdgeOuter)

    // Crystal-clear subtle glass back tint (keeps interior super clean so background & fruits pop)
    const backTint = new THREE.Mesh(
      new THREE.PlaneGeometry(innerWidth, wallHeight),
      new THREE.MeshPhysicalMaterial({
        color: '#202660',
        roughness: 0.2,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    )
    backTint.position.set(0, wallCenterY, -containerDepth / 2)
    this.scene.add(backTint)

    // Attractive curved/beveled bottom floor & sleek base pedestal directly aligned to the basket
    const floorMat = new THREE.MeshPhysicalMaterial({
      color: '#4c3468',
      roughness: 0.42,
      metalness: 0.12,
      clearcoat: 0.4,
    })
    const floorBody = new THREE.Mesh(
      new THREE.BoxGeometry(width, floorVisualHeight, containerDepth),
      floorMat
    )
    floorBody.position.set(0, floorTopY - floorVisualHeight / 2, 0)
    floorBody.receiveShadow = true
    this.scene.add(floorBody)

    // Warm satin gold-trimmed inner floor mat that catches soft shadows from resting fruits
    const innerFloorMat = new THREE.MeshStandardMaterial({
      color: '#f2d0a7',
      roughness: 0.72,
      metalness: 0.02,
    })
    const innerFloorPad = new THREE.Mesh(
      new THREE.BoxGeometry(innerWidth, 6, containerDepth - 6),
      innerFloorMat
    )
    innerFloorPad.position.set(0, floorTopY - 2, 0)
    innerFloorPad.receiveShadow = true
    this.scene.add(innerFloorPad)

    // Rounded bottom corner cylinders for smooth silhouette
    const bottomCornerGeo = new THREE.CylinderGeometry(
      floorVisualHeight / 2,
      floorVisualHeight / 2,
      containerDepth,
      18
    )
    bottomCornerGeo.rotateX(Math.PI / 2)
    const leftBottomCorner = new THREE.Mesh(bottomCornerGeo, rimMetalMat)
    leftBottomCorner.position.set(leftOuterX + floorVisualHeight / 2 - 4, bottomOuterY + floorVisualHeight / 2, 0)
    const rightBottomCorner = new THREE.Mesh(bottomCornerGeo, rimMetalMat)
    rightBottomCorner.position.set(rightOuterX - floorVisualHeight / 2 + 4, bottomOuterY + floorVisualHeight / 2, 0)
    this.scene.add(leftBottomCorner, rightBottomCorner)

    // Sleek front bottom trim bar
    const frontTrim = new THREE.Mesh(
      new THREE.BoxGeometry(width - 16, 6, 8),
      rimMetalMat
    )
    frontTrim.position.set(0, bottomOuterY + 6, containerDepth / 2 + 2)
    this.scene.add(frontTrim)

    // 3D Glowing Danger Line aligned exactly with GAME_CONFIG.dangerLineY
    const dangerY = halfH - GAME_CONFIG.dangerLineY
    const segCount = 15
    const usableW = innerWidth - 28
    const step = usableW / segCount
    const dashGeo = new THREE.BoxGeometry(step * 0.56, 3.6, 4)

    for (let i = 0; i < segCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ff6670',
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      })
      const dash = new THREE.Mesh(dashGeo, mat)
      dash.position.set(-usableW / 2 + step * (i + 0.5), dangerY, containerDepth / 2 + 2)
      this.scene.add(dash)
      this.dangerSegments.push(dash)
    }
  }

  buildAimGuide() {
    const points = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -300, 0)]
    const geo = new THREE.BufferGeometry().setFromPoints(points)
    const mat = new THREE.LineDashedMaterial({
      color: '#ffd8a8',
      dashSize: 9,
      gapSize: 7,
      transparent: true,
      opacity: 0.62,
    })
    this.aimGuideLine = new THREE.Line(geo, mat)
    this.aimGuideLine.position.z = -12
    this.aimGuideLine.computeLineDistances()
    this.scene.add(this.aimGuideLine)
  }

  buildShowcaseFruits() {
    // Cinematic floating 3D fruit display on the Start Screen
    const showcaseConfigs = [
      { level: 10, x: -340, y: 120, z: -120, scale: 72, speed: 0.8 },
      { level: 7, x: 350, y: 140, z: -110, scale: 62, speed: 0.95 },
      { level: 4, x: -330, y: -110, z: -80, scale: 50, speed: 1.1 },
      { level: 2, x: 340, y: -90, z: -90, scale: 42, speed: 1.2 },
      { level: 1, x: -240, y: 270, z: -140, scale: 36, speed: 1.05 },
      { level: 0, x: 250, y: 260, z: -130, scale: 32, speed: 1.3 },
    ]

    for (let i = 0; i < showcaseConfigs.length; i++) {
      const cfg = showcaseConfigs[i]
      const mesh = createFruitModel(cfg.level)
      mesh.scale.setScalar(cfg.scale)
      mesh.position.set(cfg.x, cfg.y, cfg.z)
      this.scene.add(mesh)
      this.showcaseFruits.push({
        mesh,
        baseY: cfg.y,
        speed: cfg.speed,
        phase: i * 1.1,
      })
    }
  }

  buildPreviewFruit() {
    if (this.previewMesh) {
      this.scene.remove(this.previewMesh)
      disposeFruitModel(this.previewMesh)
      this.previewMesh = null
    }

    const fruitData = FRUITS[this.currentLevel]
    this.previewMesh = createFruitModel(this.currentLevel, { isGhost: false })
    this.previewMesh.scale.setScalar(fruitData.radius)
    this.scene.add(this.previewMesh)

    this.clampDropX(this.dropX)
    this.updateAimVisuals(performance.now())
  }

  clampDropX(x) {
    const radius = FRUITS[this.currentLevel].radius
    const minX = GAME_CONFIG.innerLeft + radius + 2
    const maxX = GAME_CONFIG.innerRight - radius - 2
    this.dropX = Math.max(minX, Math.min(maxX, x))
  }

  updateAimVisuals(nowMs = performance.now()) {
    const visible = this.started && this.canDrop && !this.paused && !this.gameOver
    const halfW = GAME_CONFIG.width / 2
    const halfH = GAME_CONFIG.height / 2
    const worldX = this.dropX - halfW
    const worldDropY = halfH - GAME_CONFIG.dropY

    if (this.previewMesh) {
      this.previewMesh.visible = visible
      if (visible) {
        const bob = Math.sin(nowMs * 0.0045) * 3.0
        this.previewMesh.position.set(worldX, worldDropY + bob, 8)
        this.previewMesh.rotation.y = nowMs * 0.0014
      }
    }

    if (this.aimGuideLine) {
      this.aimGuideLine.visible = visible
      if (visible) {
        const radius = FRUITS[this.currentLevel].radius
        const topY = halfH - (GAME_CONFIG.dropY + radius * 0.5)
        const bottomMatterY = this.physics.getAimGuideBottomY(this.dropX, radius, this.fruits)
        const bottomY = halfH - bottomMatterY

        const pos = this.aimGuideLine.geometry.attributes.position
        pos.setXYZ(0, worldX, topY, -12)
        pos.setXYZ(1, worldX, Math.min(topY, bottomY), -12)
        pos.needsUpdate = true
        this.aimGuideLine.computeLineDistances()
      }
    }
  }

  getBoardXFromClient(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return GAME_CONFIG.width / 2

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1

    this.raycaster.setFromCamera(this.pointerNdc, this.camera)
    const hit = new THREE.Vector3()
    if (this.raycaster.ray.intersectPlane(this.playPlane, hit)) {
      return hit.x + GAME_CONFIG.width / 2
    }
    return this.dropX
  }

  projectToScreenPercent(matterX, matterY) {
    const wx = matterX - GAME_CONFIG.width / 2
    const wy = GAME_CONFIG.height / 2 - matterY
    const vec = new THREE.Vector3(wx, wy, 40).project(this.camera)
    return {
      x: (vec.x * 0.5 + 0.5) * 100,
      y: (-vec.y * 0.5 + 0.5) * 100,
    }
  }

  bindInputs() {
    const canvas = this.renderer.domElement

    this.onPointerMove = event => {
      if (!this.started || this.paused || this.gameOver) return
      if (event.pointerType === 'touch' && this.activeTouchPointerId !== event.pointerId) {
        return
      }
      this.clampDropX(this.getBoardXFromClient(event.clientX, event.clientY))
    }

    this.onPointerDown = event => {
      if (!this.started || this.paused || this.gameOver) return
      this.sound.unlock()

      if (event.pointerType === 'touch' || event.pointerType === 'pen') {
        event.preventDefault()
        this.activeTouchPointerId = event.pointerId
        canvas.setPointerCapture?.(event.pointerId)
        this.clampDropX(this.getBoardXFromClient(event.clientX, event.clientY))
      } else if (event.button === 0) {
        this.clampDropX(this.getBoardXFromClient(event.clientX, event.clientY))
        this.tryDrop()
      }
    }

    this.onPointerUp = event => {
      if (this.activeTouchPointerId === event.pointerId) {
        this.clampDropX(this.getBoardXFromClient(event.clientX, event.clientY))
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
      if (event.code === 'Space') {
        if (!this.started) {
          if (event.target?.tagName !== 'BUTTON') {
            event.preventDefault()
            this.startGame()
          }
          return
        }
        if (event.target?.tagName === 'BUTTON' || this.ui.gameOverDialog.open) return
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
      this.resizeObserver.observe(this.ui.webglLayer)
    }
  }

  handleResize() {
    const width = Math.floor(this.ui.webglLayer.clientWidth || window.innerWidth)
    const height = Math.floor(this.ui.webglLayer.clientHeight || window.innerHeight)
    if (!width || !height) return
    if (this.lastViewportW === width && this.lastViewportH === height) return
    this.lastViewportW = width
    this.lastViewportH = height

    const aspect = width / height
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(width, height, false)

    this.camera.aspect = aspect
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov)
    const tanHalf = Math.tan(vFovRad / 2)

    const targetW = aspect < 0.75 ? 630 : 680
    const targetH = 870
    const distH = (targetH / 2) / tanHalf
    const distW = (targetW / 2) / (tanHalf * aspect)
    const camZ = Math.max(distH, distW)

    this.camera.position.set(0, 38, camZ)
    this.camera.lookAt(0, 18, 0)
    this.camera.updateProjectionMatrix()
  }

  startGame() {
    if (this.started) return
    this.started = true
    trackEvent('game_start', {
  game_name: 'fruit_merge',
})
    this.sound.unlock()
    this.ui.setGameStarted(true)

    for (const item of this.showcaseFruits) {
      item.mesh.visible = false
    }
    this.updateAimVisuals(performance.now())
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
    this.scene.add(fruit.mesh)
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
    trackEvent('fruit_drop', {
  game_name: 'fruit_merge',
  fruit_level: this.currentLevel,
  score: this.score,
})
    this.sound.playDrop()

    this.currentLevel = this.nextLevel
    this.nextLevel = pickRandomSpawnLevel()
    this.ui.updateNextFruit(this.nextLevel)
    this.buildPreviewFruit()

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
      fruitA.dispose(this.scene)
      fruitB.dispose(this.scene)
      this.fruits.delete(bodyA.id)
      this.fruits.delete(bodyB.id)

      const newFruit = this.spawnFruit(midX, midY, newLevel, true)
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

  const { x, y } = this.projectToScreenPercent(matterX, matterY)
  this.ui.spawnFloatingScore(x, y, points, color)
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

    const ratio = this.dangerTimerMs / GAME_CONFIG.gameOverGraceMs
    this.ui.setDangerWarning(ratio)
    this.updateDangerLineVisual(ratio)

    if (this.dangerTimerMs >= GAME_CONFIG.gameOverGraceMs) {
      this.triggerGameOver()
    }
  }

  updateDangerLineVisual(ratio) {
    const now = performance.now()
    const isWarn = ratio > 0.14
    const pulse = isWarn ? 0.65 + 0.35 * Math.sin(now * 0.015) : 0.55
    for (const dash of this.dangerSegments) {
      dash.material.opacity = pulse
      dash.material.color.set(isWarn ? '#ff2a3a' : '#ff6b78')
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

  this.ui.showGameOver(this.score, this.bestScore, isNewRecord)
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

  for (const fruit of this.fruits.values()) {
    fruit.dispose(this.scene)
  }
  this.fruits.clear()
  this.physics.reset()
  this.particles.clear()
  this.ui.clearFloatingScores()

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
  this.activeTouchPointerId = null

  this.currentLevel = pickRandomSpawnLevel()
  this.nextLevel = pickRandomSpawnLevel()
  this.dropX = GAME_CONFIG.width / 2

  this.sound.setGameOver(false)
  this.sound.setPaused(false)

  this.ui.hideGameOver()
  this.ui.setPaused(false)
  this.ui.updateScore(this.score, this.bestScore, false)
  this.ui.updateNextFruit(this.nextLevel)
  this.ui.resetUnlocked(Math.max(this.currentLevel, this.nextLevel))
  this.updateDangerLineVisual(0)

  this.buildPreviewFruit()
}

  animateEnvironment(nowMs) {
    const t = nowMs * 0.001
    for (const mote of this.ambientMotes) {
      mote.mesh.position.x = mote.baseX + Math.sin(t * mote.speed + mote.phase) * mote.ampX
      mote.mesh.position.y = mote.baseY + Math.cos(t * mote.speed * 0.8 + mote.phase) * mote.ampY
      mote.mesh.material.opacity = mote.baseOpacity * (0.7 + 0.3 * Math.sin(t * 1.4 + mote.phase))
    }

    if (!this.started) {
      for (const item of this.showcaseFruits) {
        item.mesh.visible = true
        item.mesh.position.y = item.baseY + Math.sin(t * item.speed + item.phase) * 18
        item.mesh.rotation.y = t * 0.55 * item.speed + item.phase
      }
    }
  }

  loop(now) {
    this.rafId = requestAnimationFrame(this.loop)

    const rawDelta = now - this.lastFrameTime
    this.lastFrameTime = now
    const deltaMs = Math.min(rawDelta, 32)

    this.animateEnvironment(now)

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

    this.updateAimVisuals(now)
    this.renderer.render(this.scene, this.camera)
  }

  destroy() {
    cancelAnimationFrame(this.rafId)
    if (this.dropCooldownTimer) clearTimeout(this.dropCooldownTimer)
    const canvas = this.renderer.domElement
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    canvas.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('pointercancel', this.onPointerCancel)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('resize', this.handleResize)
    this.resizeObserver?.disconnect()

    this.particles.dispose()
    this.envRenderTarget?.dispose()
    this.renderer.dispose()
  }
}
