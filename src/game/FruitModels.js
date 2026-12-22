import * as THREE from 'three'
import { FRUITS } from './FruitData.js'

const textureCache = new Map()
const geometryCache = new Map()
const materialCache = new Map()

function getCachedGeometry(key, factory) {
  if (!geometryCache.has(key)) {
    geometryCache.set(key, factory())
  }
  return geometryCache.get(key)
}

function getCachedTexture(key, factory, isColor = true) {
  if (!textureCache.has(key)) {
    const tex = factory()
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace
    }
    tex.needsUpdate = true
    textureCache.set(key, tex)
  }
  return textureCache.get(key)
}

function createCanvas(size = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  return { canvas, ctx: canvas.getContext('2d') }
}

function makeStrawberryTexture() {
  return getCachedTexture('tex-strawberry-v2', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    const grad = ctx.createLinearGradient(0, 0, 0, size)
    grad.addColorStop(0, '#ff4b5e')
    grad.addColorStop(0.55, '#e81e34')
    grad.addColorStop(1, '#ae0b20')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    // Subtle sunlit berry glow
    const glow = ctx.createRadialGradient(size * 0.35, size * 0.35, 10, size * 0.35, size * 0.35, 120)
    glow.addColorStop(0, 'rgba(255, 145, 130, 0.32)')
    glow.addColorStop(1, 'rgba(255, 145, 130, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, size, size)

    const rows = 10
    const cols = 14
    for (let r = 1; r < rows; r++) {
      const y = (r / rows) * size
      const offset = (r % 2) * (size / cols / 2)
      for (let c = 0; c < cols; c++) {
        const x = ((c / cols) * size + offset) % size
        ctx.fillStyle = '#850d1a'
        ctx.beginPath()
        ctx.ellipse(x, y + 1.6, 2.8, 4.4, 0, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#ffe57f'
        ctx.beginPath()
        ctx.ellipse(x, y, 2.1, 3.5, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    return new THREE.CanvasTexture(canvas)
  })
}

function makeStrawberryBump() {
  return getCachedTexture('tex-strawberry-bump', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    ctx.fillStyle = '#909090'
    ctx.fillRect(0, 0, size, size)
    const rows = 10
    const cols = 14
    for (let r = 1; r < rows; r++) {
      const y = (r / rows) * size
      const offset = (r % 2) * (size / cols / 2)
      for (let c = 0; c < cols; c++) {
        const x = ((c / cols) * size + offset) % size
        ctx.fillStyle = '#303030'
        ctx.beginPath()
        ctx.ellipse(x, y, 3.2, 4.8, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    return new THREE.CanvasTexture(canvas)
  }, false)
}

function makeOrangeTexture() {
  return getCachedTexture('tex-orange-v2', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    const grad = ctx.createLinearGradient(0, 0, 0, size)
    grad.addColorStop(0, '#ffb52e')
    grad.addColorStop(0.5, '#ff850a')
    grad.addColorStop(1, '#de5a00')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    for (let i = 0; i < 520; i++) {
      const x = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * size
      const y = Math.abs((Math.sin(i * 78.233) * 19341.123) % 1) * size
      ctx.fillStyle = i % 2 === 0 ? 'rgba(195, 68, 0, 0.32)' : 'rgba(255, 224, 145, 0.28)'
      ctx.beginPath()
      ctx.arc(x, y, 1.5, 0, Math.PI * 2)
      ctx.fill()
    }
    return new THREE.CanvasTexture(canvas)
  })
}

function makeOrangeBumpTexture() {
  return getCachedTexture('tex-orange-bump', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 520; i++) {
      const x = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * size
      const y = Math.abs((Math.sin(i * 78.233) * 19341.123) % 1) * size
      ctx.fillStyle = '#404040'
      ctx.beginPath()
      ctx.arc(x, y, 1.8, 0, Math.PI * 2)
      ctx.fill()
    }
    return new THREE.CanvasTexture(canvas)
  }, false)
}

function makeAppleTexture() {
  return getCachedTexture('tex-apple-v3', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)

    const grad = ctx.createLinearGradient(0, 0, size, size)
    grad.addColorStop(0, '#ff3333')
    grad.addColorStop(0.45, '#e60000')
    grad.addColorStop(0.75, '#cc0000')
    grad.addColorStop(1, '#990000')

    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    for (let i = 0; i < 64; i++) {
      const x = (i / 64) * size
      ctx.fillStyle = i % 3 === 0
        ? 'rgba(255, 255, 255, 0.12)'
        : 'rgba(80, 0, 0, 0.10)'

      ctx.fillRect(x, 0, 2, size)
    }

    return new THREE.CanvasTexture(canvas)
  })
}

function makePearTexture() {
  return getCachedTexture('tex-pear-v2', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    const grad = ctx.createLinearGradient(0, 0, 0, size)
    grad.addColorStop(0, '#9fc934')
    grad.addColorStop(0.5, '#cce854')
    grad.addColorStop(1, '#9aba24')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    const blush = ctx.createRadialGradient(size * 0.65, size * 0.65, 6, size * 0.65, size * 0.65, 66)
    blush.addColorStop(0, 'rgba(255, 130, 88, 0.48)')
    blush.addColorStop(1, 'rgba(255, 130, 88, 0)')
    ctx.fillStyle = blush
    ctx.fillRect(0, 0, size, size)

    for (let i = 0; i < 200; i++) {
      const px = Math.abs((Math.sin(i * 31.7) * 9182.3) % 1) * size
      const py = Math.abs((Math.sin(i * 91.3) * 4129.7) % 1) * size
      ctx.fillStyle = 'rgba(116, 92, 30, 0.25)'
      ctx.beginPath()
      ctx.arc(px, py, 1.3, 0, Math.PI * 2)
      ctx.fill()
    }
    return new THREE.CanvasTexture(canvas)
  })
}

function makePeachTexture() {
  return getCachedTexture('tex-peach-v2', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    const grad = ctx.createLinearGradient(0, 0, 0, size)
    grad.addColorStop(0, '#ff606a')
    grad.addColorStop(0.45, '#ff9b75')
    grad.addColorStop(1, '#ffd9a3')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    const cheek = ctx.createRadialGradient(size * 0.5, size * 0.35, 10, size * 0.5, size * 0.35, 95)
    cheek.addColorStop(0, 'rgba(255, 58, 92, 0.48)')
    cheek.addColorStop(1, 'rgba(255, 58, 92, 0)')
    ctx.fillStyle = cheek
    ctx.fillRect(0, 0, size, size)

    return new THREE.CanvasTexture(canvas)
  })
}

function makePineappleTexture() {
  return getCachedTexture('tex-pineapple-v2', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    const grad = ctx.createLinearGradient(0, 0, 0, size)
    grad.addColorStop(0, '#ffd447')
    grad.addColorStop(0.55, '#f5b223')
    grad.addColorStop(1, '#d98811')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    const step = 32
    ctx.strokeStyle = '#a85a08'
    ctx.lineWidth = 4

    for (let offset = -size; offset < size * 2; offset += step) {
      ctx.beginPath()
      ctx.moveTo(offset, 0)
      ctx.lineTo(offset + size, size)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(offset, size)
      ctx.lineTo(offset + size, 0)
      ctx.stroke()
    }

    for (let y = step / 2; y < size; y += step) {
      for (let x = step / 2; x < size; x += step) {
        ctx.fillStyle = '#c4660c'
        ctx.beginPath()
        ctx.arc(x, y, 3.2, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    return new THREE.CanvasTexture(canvas)
  })
}

function makePineappleBump() {
  return getCachedTexture('tex-pineapple-bump', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    ctx.fillStyle = '#b0b0b0'
    ctx.fillRect(0, 0, size, size)
    const step = 32
    ctx.strokeStyle = '#353535'
    ctx.lineWidth = 4.5
    for (let offset = -size; offset < size * 2; offset += step) {
      ctx.beginPath()
      ctx.moveTo(offset, 0)
      ctx.lineTo(offset + size, size)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(offset, size)
      ctx.lineTo(offset + size, 0)
      ctx.stroke()
    }
    return new THREE.CanvasTexture(canvas)
  }, false)
}

function makeMelonTexture() {
  return getCachedTexture('tex-melon-v2', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    const grad = ctx.createLinearGradient(0, 0, 0, size)
    grad.addColorStop(0, '#a6de6a')
    grad.addColorStop(0.5, '#c1e88a')
    grad.addColorStop(1, '#8bc252')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    for (let x = 0; x < size; x += 32) {
      ctx.fillStyle = 'rgba(84, 132, 42, 0.28)'
      ctx.fillRect(x, 0, 4, size)
    }

    ctx.strokeStyle = 'rgba(248, 244, 214, 0.62)'
    ctx.lineWidth = 2.2
    for (let i = -size; i < size * 2; i += 20) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i + size * 0.7, size)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(i + size * 0.7, 0)
      ctx.lineTo(i, size)
      ctx.stroke()
    }
    return new THREE.CanvasTexture(canvas)
  })
}

function makeMelonBump() {
  return getCachedTexture('tex-melon-bump', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    ctx.fillStyle = '#707070'
    ctx.fillRect(0, 0, size, size)
    for (let x = 0; x < size; x += 32) {
      ctx.fillStyle = '#3c3c3c'
      ctx.fillRect(x, 0, 5, size)
    }
    ctx.strokeStyle = '#c8c8c8'
    ctx.lineWidth = 2.2
    for (let i = -size; i < size * 2; i += 20) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i + size * 0.7, size)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(i + size * 0.7, 0)
      ctx.lineTo(i, size)
      ctx.stroke()
    }
    return new THREE.CanvasTexture(canvas)
  }, false)
}

function makeCoconutTexture() {
  return getCachedTexture('tex-coconut-v2', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    const grad = ctx.createLinearGradient(0, 0, 0, size)
    grad.addColorStop(0, '#875639')
    grad.addColorStop(0.55, '#6b4128')
    grad.addColorStop(1, '#4b2b18')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    for (let i = 0; i < 280; i++) {
      const y = (i / 280) * size
      const x = Math.abs((Math.sin(i * 19.1) * 4123.7) % 1) * size
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(38, 18, 9, 0.38)' : 'rgba(176, 122, 84, 0.28)'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 32, y + ((i % 3) - 1) * 3)
      ctx.stroke()
    }

    return new THREE.CanvasTexture(canvas)
  })
}

function makeCoconutBump() {
  return getCachedTexture('tex-coconut-bump', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 280; i++) {
      const y = (i / 280) * size
      const x = Math.abs((Math.sin(i * 19.1) * 4123.7) % 1) * size
      ctx.strokeStyle = i % 2 === 0 ? '#404040' : '#b8b8b8'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 32, y + ((i % 3) - 1) * 3)
      ctx.stroke()
    }
    return new THREE.CanvasTexture(canvas)
  }, false)
}

function makeWatermelonTexture() {
  return getCachedTexture('tex-watermelon-v2', () => {
    const size = 256
    const { canvas, ctx } = createCanvas(size)
    const grad = ctx.createLinearGradient(0, 0, 0, size)
    grad.addColorStop(0, '#4bc25c')
    grad.addColorStop(0.5, '#34a147')
    grad.addColorStop(1, '#1f752d')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)

    const stripes = 8
    const stripeSpacing = size / stripes
    ctx.fillStyle = '#12461a'
    for (let s = 0; s < stripes; s++) {
      const cx = s * stripeSpacing + stripeSpacing * 0.5
      ctx.beginPath()
      for (let y = 0; y <= size; y += 8) {
        const wave = Math.sin((y / size) * Math.PI * 8 + s) * 5.8
        const x = cx - 7.5 + wave
        if (y === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      for (let y = size; y >= 0; y -= 8) {
        const wave = Math.sin((y / size) * Math.PI * 8 + s + 0.6) * 5.8
        const x = cx + 7.5 + wave
        ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
    }

    return new THREE.CanvasTexture(canvas)
  })
}

function createLatheProfile(key, points) {
  return getCachedGeometry(key, () => {
    const vecs = points.map(([x, y]) => new THREE.Vector2(x, y))
    return new THREE.LatheGeometry(vecs, 32)
  })
}

function getSolidOrGhostMaterial(key, optionsFactory, isGhost) {
  if (isGhost) {
    const opts = optionsFactory()
    return new THREE.MeshPhysicalMaterial({
      ...opts,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  }

  if (!materialCache.has(key)) {
    materialCache.set(key, new THREE.MeshPhysicalMaterial(optionsFactory()))
  }
  return materialCache.get(key)
}

function createLeafMesh(color, scale = 1, isGhost = false) {
  const leafGeo = getCachedGeometry('geo-leaf-v2', () => {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0)
    shape.quadraticCurveTo(0.25, 0.14, 0.29, 0.44)
    shape.quadraticCurveTo(0.08, 0.37, 0, 0)
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.015,
      bevelThickness: 0.015,
    })
    geo.center()
    return geo
  })

  const mat = getSolidOrGhostMaterial(`leaf-${color}`, () => ({
    color,
    roughness: 0.38,
    metalness: 0.02,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
  }), isGhost)

  const mesh = new THREE.Mesh(leafGeo, mat)
  mesh.scale.setScalar(scale)
  if (!isGhost) {
    mesh.castShadow = true
    mesh.receiveShadow = true
  }
  return mesh
}

function createStem(color, radiusTop, radiusBottom, height, isGhost) {
  const geo = getCachedGeometry(`stem-${radiusTop}-${radiusBottom}-${height}`, () =>
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 10)
  )
  const mat = getSolidOrGhostMaterial(`stem-${color}`, () => ({
    color,
    roughness: 0.68,
    metalness: 0.02,
  }), isGhost)
  const mesh = new THREE.Mesh(geo, mat)
  if (!isGhost) {
    mesh.castShadow = true
  }
  return mesh
}

function buildCherry(isGhost) {
  const group = new THREE.Group()
  const berryGeo = getCachedGeometry('geo-sphere-low', () => new THREE.SphereGeometry(1, 22, 18))
  const berryMat = getSolidOrGhostMaterial('fruit-0-v2', () => ({
    color: FRUITS[0].color,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  }), isGhost)

  const leftBerry = new THREE.Mesh(berryGeo, berryMat)
  leftBerry.position.set(-0.44, -0.40, 0.06)
  leftBerry.scale.set(0.49, 0.47, 0.49)

  const rightBerry = new THREE.Mesh(berryGeo, berryMat)
  rightBerry.position.set(0.44, -0.44, -0.04)
  rightBerry.scale.set(0.49, 0.47, 0.49)

  if (!isGhost) {
    leftBerry.castShadow = true
    leftBerry.receiveShadow = true
    rightBerry.castShadow = true
    rightBerry.receiveShadow = true
  }
  group.add(leftBerry, rightBerry)

  const stemMat = getSolidOrGhostMaterial('stem-cherry', () => ({
    color: '#4e8a2e',
    roughness: 0.55,
  }), isGhost)

  const leftStemGeo = getCachedGeometry('geo-cherry-stem-l', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.42, -0.02, 0.05),
      new THREE.Vector3(-0.28, 0.44, 0.04),
      new THREE.Vector3(0.02, 0.88, 0.02),
    ])
    return new THREE.TubeGeometry(curve, 12, 0.052, 8, false)
  })
  const rightStemGeo = getCachedGeometry('geo-cherry-stem-r', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.42, -0.06, -0.03),
      new THREE.Vector3(0.24, 0.42, 0.0),
      new THREE.Vector3(0.02, 0.88, 0.02),
    ])
    return new THREE.TubeGeometry(curve, 12, 0.052, 8, false)
  })

  const leftStem = new THREE.Mesh(leftStemGeo, stemMat)
  const rightStem = new THREE.Mesh(rightStemGeo, stemMat)
  if (!isGhost) {
    leftStem.castShadow = true
    rightStem.castShadow = true
  }
  group.add(leftStem, rightStem)

  const leaf = createLeafMesh('#46b348', 0.95, isGhost)
  leaf.position.set(0.22, 0.88, 0.06)
  leaf.rotation.set(0.2, 0.2, -0.82)
  group.add(leaf)

  return group
}

function buildStrawberry(isGhost) {
  const group = new THREE.Group()
  const geo = createLatheProfile('lathe-strawberry', [
    [0.0, -0.98],
    [0.24, -0.92],
    [0.54, -0.62],
    [0.84, -0.12],
    [0.97, 0.38],
    [0.84, 0.76],
    [0.45, 0.94],
    [0.0, 0.88],
  ])
  const mat = getSolidOrGhostMaterial('fruit-1-v2', () => ({
    map: makeStrawberryTexture(),
    bumpMap: makeStrawberryBump(),
    bumpScale: 0.03,
    roughness: 0.32,
    metalness: 0.02,
    clearcoat: 0.45,
    clearcoatRoughness: 0.24,
  }), isGhost)
  const body = new THREE.Mesh(geo, mat)
  if (!isGhost) {
    body.castShadow = true
    body.receiveShadow = true
  }
  group.add(body)

  const sepalGeo = getCachedGeometry('geo-sepal', () => new THREE.ConeGeometry(0.18, 0.5, 5))
  const sepalMat = getSolidOrGhostMaterial('leaf-#3ea344', () => ({
    color: '#3ea344',
    roughness: 0.45,
    clearcoat: 0.2,
  }), isGhost)
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2
    const sepal = new THREE.Mesh(sepalGeo, sepalMat)
    sepal.position.set(Math.cos(angle) * 0.28, 0.92, Math.sin(angle) * 0.28)
    sepal.rotation.order = 'YXZ'
    sepal.rotation.y = -angle
    sepal.rotation.z = -Math.PI * 0.42
    sepal.scale.set(1, 1, 0.35)
    if (!isGhost) sepal.castShadow = true
    group.add(sepal)
  }

  const stem = createStem('#358239', 0.06, 0.08, 0.28, isGhost)
  stem.position.set(0, 1.03, 0)
  group.add(stem)

  return group
}

function buildGrapes(isGhost) {
  const group = new THREE.Group()
  const berryGeo = getCachedGeometry('geo-sphere-low', () => new THREE.SphereGeometry(1, 22, 18))
  const mainMat = getSolidOrGhostMaterial('fruit-2-a-v2', () => ({
    color: '#8847d6',
    roughness: 0.2,
    metalness: 0.04,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
  }), isGhost)
  const darkMat = getSolidOrGhostMaterial('fruit-2-b-v2', () => ({
    color: '#6b2bb5',
    roughness: 0.22,
    metalness: 0.04,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
  }), isGhost)

  const berries = [
    [0, -0.64, 0.08, 0.34, true],
    [-0.31, -0.32, 0.16, 0.33, false],
    [0.31, -0.32, 0.16, 0.33, true],
    [0, -0.20, -0.18, 0.34, false],
    [-0.56, 0.08, 0.06, 0.33, true],
    [0.56, 0.08, 0.06, 0.33, false],
    [0, 0.14, 0.28, 0.35, false],
    [-0.36, 0.48, 0.12, 0.33, false],
    [0.36, 0.48, 0.12, 0.33, true],
    [0, 0.56, -0.14, 0.33, false],
  ]

  for (const [x, y, z, r, dark] of berries) {
    const berry = new THREE.Mesh(berryGeo, dark ? darkMat : mainMat)
    berry.position.set(x, y, z)
    berry.scale.setScalar(r)
    if (!isGhost) {
      berry.castShadow = true
      berry.receiveShadow = true
    }
    group.add(berry)
  }

  const stem = createStem('#6d4c3d', 0.06, 0.08, 0.36, isGhost)
  stem.position.set(0, 0.94, 0)
  stem.rotation.z = -0.14
  group.add(stem)

  const leaf = createLeafMesh('#5cb85c', 1.15, isGhost)
  leaf.position.set(0.26, 0.96, 0.12)
  leaf.rotation.set(0.15, 0.1, -0.6)
  group.add(leaf)

  return group
}

function buildOrange(isGhost) {
  const group = new THREE.Group()
  const geo = getCachedGeometry('geo-sphere-hi', () => new THREE.SphereGeometry(1, 32, 24))
  const mat = getSolidOrGhostMaterial('fruit-3-v2', () => ({
    map: makeOrangeTexture(),
    bumpMap: makeOrangeBumpTexture(),
    bumpScale: 0.025,
    roughness: 0.38,
    metalness: 0.02,
    clearcoat: 0.35,
    clearcoatRoughness: 0.32,
  }), isGhost)

  const body = new THREE.Mesh(geo, mat)
  body.scale.set(1.0, 0.96, 1.0)
  if (!isGhost) {
    body.castShadow = true
    body.receiveShadow = true
  }
  group.add(body)

  const calyx = createStem('#43a047', 0.11, 0.05, 0.1, isGhost)
  calyx.position.set(0, 0.97, 0)
  group.add(calyx)

  const leaf = createLeafMesh('#4caf50', 1.0, isGhost)
  leaf.position.set(0.24, 1.02, 0.05)
  leaf.rotation.set(0.15, 0, -0.78)
  group.add(leaf)

  return group
}

function buildApple(isGhost) {
  const group = new THREE.Group()
  const geo = createLatheProfile('lathe-apple', [
    [0.0, -0.78],
    [0.18, -0.92],
    [0.54, -0.94],
    [0.86, -0.68],
    [1.0, -0.15],
    [0.98, 0.42],
    [0.72, 0.88],
    [0.34, 0.94],
    [0.14, 0.78],
    [0.0, 0.72],
  ])
  const mat = getSolidOrGhostMaterial('fruit-4-v2', () => ({
    map: makeAppleTexture(),
    roughness: 0.2,
    metalness: 0.03,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  }), isGhost)

  const body = new THREE.Mesh(geo, mat)
  if (!isGhost) {
    body.castShadow = true
    body.receiveShadow = true
  }
  group.add(body)

  const stem = createStem('#6d462e', 0.05, 0.065, 0.36, isGhost)
  stem.position.set(0.03, 0.92, 0)
  stem.rotation.z = -0.18
  group.add(stem)

  const leaf = createLeafMesh('#55b855', 1.1, isGhost)
  leaf.position.set(0.26, 0.98, 0.08)
  leaf.rotation.set(0.15, 0.15, -0.65)
  group.add(leaf)

  return group
}

function buildPear(isGhost) {
  const group = new THREE.Group()
  const geo = createLatheProfile('lathe-pear', [
    [0.0, -0.96],
    [0.44, -0.94],
    [0.84, -0.70],
    [0.98, -0.32],
    [0.86, 0.10],
    [0.58, 0.48],
    [0.44, 0.78],
    [0.24, 0.96],
    [0.0, 0.95],
  ])
  const mat = getSolidOrGhostMaterial('fruit-5-v2', () => ({
    map: makePearTexture(),
    roughness: 0.32,
    metalness: 0.02,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  }), isGhost)

  const body = new THREE.Mesh(geo, mat)
  if (!isGhost) {
    body.castShadow = true
    body.receiveShadow = true
  }
  group.add(body)

  const stem = createStem('#6d462e', 0.045, 0.06, 0.28, isGhost)
  stem.position.set(0.02, 1.05, 0)
  stem.rotation.z = -0.15
  group.add(stem)

  const leaf = createLeafMesh('#74c246', 0.95, isGhost)
  leaf.position.set(0.22, 1.08, 0.05)
  leaf.rotation.set(0.1, 0, -0.7)
  group.add(leaf)

  return group
}

function buildPeach(isGhost) {
  const group = new THREE.Group()
  const geo = createLatheProfile('lathe-peach', [
    [0.0, -0.94],
    [0.36, -0.92],
    [0.78, -0.68],
    [0.98, -0.22],
    [1.0, 0.28],
    [0.78, 0.76],
    [0.36, 0.94],
    [0.12, 0.84],
    [0.0, 0.80],
  ])
  const mat = getSolidOrGhostMaterial('fruit-6-v2', () => ({
    map: makePeachTexture(),
    roughness: 0.62,
    metalness: 0.01,
    sheen: 0.85,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#ffe8db'),
  }), isGhost)

  const body = new THREE.Mesh(geo, mat)
  if (!isGhost) {
    body.castShadow = true
    body.receiveShadow = true
  }
  group.add(body)

  const stem = createStem('#6b442c', 0.04, 0.055, 0.24, isGhost)
  stem.position.set(0, 0.92, 0)
  group.add(stem)

  const leafA = createLeafMesh('#56b35b', 1.05, isGhost)
  leafA.position.set(0.24, 0.98, 0.08)
  leafA.rotation.set(0.2, 0.1, -0.7)
  group.add(leafA)

  const leafB = createLeafMesh('#429a47', 0.85, isGhost)
  leafB.position.set(-0.20, 0.96, 0.06)
  leafB.rotation.set(0.15, -0.1, 0.8)
  group.add(leafB)

  return group
}

function buildPineapple(isGhost) {
  const group = new THREE.Group()
  const geo = getCachedGeometry('geo-sphere-hi', () => new THREE.SphereGeometry(1, 32, 24))
  const mat = getSolidOrGhostMaterial('fruit-7-v2', () => ({
    map: makePineappleTexture(),
    bumpMap: makePineappleBump(),
    bumpScale: 0.045,
    roughness: 0.44,
    metalness: 0.03,
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
  }), isGhost)

  const body = new THREE.Mesh(geo, mat)
  body.scale.set(0.84, 0.94, 0.84)
  body.position.set(0, -0.06, 0)
  if (!isGhost) {
    body.castShadow = true
    body.receiveShadow = true
  }
  group.add(body)

  const bladeGeo = getCachedGeometry('geo-crown-blade', () => new THREE.ConeGeometry(0.14, 0.56, 4))
  const crownMat = getSolidOrGhostMaterial('leaf-#3f9c42', () => ({
    color: '#3f9c42',
    roughness: 0.42,
    clearcoat: 0.25,
  }), isGhost)
  const crownDarkMat = getSolidOrGhostMaterial('leaf-#2d7a31', () => ({
    color: '#2d7a31',
    roughness: 0.46,
    clearcoat: 0.2,
  }), isGhost)

  const centerBlade = new THREE.Mesh(bladeGeo, crownMat)
  centerBlade.position.set(0, 1.02, 0)
  centerBlade.scale.set(1.0, 1.15, 0.45)
  if (!isGhost) centerBlade.castShadow = true
  group.add(centerBlade)

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2
    const blade = new THREE.Mesh(bladeGeo, i % 2 === 0 ? crownMat : crownDarkMat)
    blade.position.set(Math.cos(angle) * 0.18, 0.92, Math.sin(angle) * 0.18)
    blade.rotation.order = 'YXZ'
    blade.rotation.y = -angle
    blade.rotation.z = -0.52
    blade.scale.set(1, 0.95, 0.4)
    if (!isGhost) blade.castShadow = true
    group.add(blade)
  }

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + 0.5
    const blade = new THREE.Mesh(bladeGeo, crownDarkMat)
    blade.position.set(Math.cos(angle) * 0.24, 0.82, Math.sin(angle) * 0.24)
    blade.rotation.order = 'YXZ'
    blade.rotation.y = -angle
    blade.rotation.z = -0.82
    blade.scale.set(0.9, 0.8, 0.35)
    if (!isGhost) blade.castShadow = true
    group.add(blade)
  }

  return group
}

function buildMelon(isGhost) {
  const group = new THREE.Group()
  const geo = getCachedGeometry('geo-sphere-hi', () => new THREE.SphereGeometry(1, 32, 24))
  const mat = getSolidOrGhostMaterial('fruit-8-v2', () => ({
    map: makeMelonTexture(),
    bumpMap: makeMelonBump(),
    bumpScale: 0.03,
    roughness: 0.46,
    metalness: 0.02,
    clearcoat: 0.22,
    clearcoatRoughness: 0.38,
  }), isGhost)

  const body = new THREE.Mesh(geo, mat)
  if (!isGhost) {
    body.castShadow = true
    body.receiveShadow = true
  }
  group.add(body)

  const stemV = createStem('#6d8f44', 0.05, 0.065, 0.24, isGhost)
  stemV.position.set(0, 1.04, 0)
  group.add(stemV)

  const stemH = createStem('#6d8f44', 0.045, 0.045, 0.34, isGhost)
  stemH.position.set(0, 1.15, 0)
  stemH.rotation.z = Math.PI / 2 - 0.12
  group.add(stemH)

  return group
}

function buildCoconut(isGhost) {
  const group = new THREE.Group()
  const geo = getCachedGeometry('geo-sphere-hi', () => new THREE.SphereGeometry(1, 32, 24))
  const mat = getSolidOrGhostMaterial('fruit-9-v2', () => ({
    map: makeCoconutTexture(),
    bumpMap: makeCoconutBump(),
    bumpScale: 0.04,
    roughness: 0.78,
    metalness: 0.02,
  }), isGhost)

  const body = new THREE.Mesh(geo, mat)
  body.scale.set(0.97, 1.0, 0.97)
  if (!isGhost) {
    body.castShadow = true
    body.receiveShadow = true
  }
  group.add(body)

  const eyeGeo = getCachedGeometry('geo-coco-eye', () => new THREE.SphereGeometry(0.11, 12, 10))
  const eyeMat = getSolidOrGhostMaterial('coco-eye', () => ({
    color: '#2c170d',
    roughness: 0.85,
  }), isGhost)

  const eyeOffsets = [
    [-0.18, 0.32, 0.89],
    [0.18, 0.32, 0.89],
    [0.0, 0.08, 0.94],
  ]
  for (const [x, y, z] of eyeOffsets) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat)
    eye.position.set(x, y, z)
    eye.scale.set(1.0, 1.15, 0.45)
    group.add(eye)
  }

  const capGeo = getCachedGeometry('geo-coco-cap', () => new THREE.CylinderGeometry(0.18, 0.25, 0.07, 14))
  const capMat = getSolidOrGhostMaterial('coco-cap', () => ({
    color: '#5a3622',
    roughness: 0.85,
  }), isGhost)
  const cap = new THREE.Mesh(capGeo, capMat)
  cap.position.set(0, 0.98, 0)
  group.add(cap)

  return group
}

function buildWatermelon(isGhost) {
  const group = new THREE.Group()
  const geo = getCachedGeometry('geo-sphere-hi', () => new THREE.SphereGeometry(1, 36, 28))
  const mat = getSolidOrGhostMaterial('fruit-10-v2', () => ({
    map: makeWatermelonTexture(),
    roughness: 0.22,
    metalness: 0.03,
    clearcoat: 0.75,
    clearcoatRoughness: 0.16,
  }), isGhost)

  const body = new THREE.Mesh(geo, mat)
  if (!isGhost) {
    body.castShadow = true
    body.receiveShadow = true
  }
  group.add(body)

  const vineGeo = getCachedGeometry('geo-watermelon-vine', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.97, 0),
      new THREE.Vector3(0.06, 1.10, 0.03),
      new THREE.Vector3(0.18, 1.14, -0.02),
      new THREE.Vector3(0.24, 1.07, 0.04),
    ])
    return new THREE.TubeGeometry(curve, 16, 0.045, 8, false)
  })
  const vineMat = getSolidOrGhostMaterial('vine-watermelon', () => ({
    color: '#4e7c32',
    roughness: 0.55,
  }), isGhost)
  const vine = new THREE.Mesh(vineGeo, vineMat)
  if (!isGhost) vine.castShadow = true
  group.add(vine)

  return group
}

const BUILDERS = [
  buildCherry,
  buildStrawberry,
  buildGrapes,
  buildOrange,
  buildApple,
  buildPear,
  buildPeach,
  buildPineapple,
  buildMelon,
  buildCoconut,
  buildWatermelon,
]

export function createFruitModel(level, { isGhost = false } = {}) {
  const builder = BUILDERS[level] ?? buildCherry
  const group = builder(isGhost)
  group.userData.isGhost = isGhost
  return group
}

export function disposeFruitModel(group) {
  if (!group || !group.userData?.isGhost) return
  group.traverse(child => {
    if (child.isMesh && child.material) {
      child.material.dispose()
    }
  })
}

/**
 * Renders crisp 3D thumbnails of every fruit using the active WebGLRenderer
 * without creating additional WebGL contexts.
 */
export function generateFruitThumbnails(renderer) {
  const size = 96
  const rt = new THREE.WebGLRenderTarget(size, size, {
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
  })

  const thumbScene = new THREE.Scene()
  const cam = new THREE.OrthographicCamera(-1.32, 1.32, 1.42, -1.22, 0.1, 10)
  cam.position.set(0.35, 0.28, 3.0)
  cam.lookAt(0, 0.08, 0)

  const hemi = new THREE.HemisphereLight(0xffffff, 0xe8c7a3, 1.65)
  const key = new THREE.DirectionalLight(0xfff9ee, 2.2)
  key.position.set(2.5, 4, 3.5)
  const rim = new THREE.DirectionalLight(0xffe1b5, 0.9)
  rim.position.set(-2, -1, 1.5)
  thumbScene.add(hemi, key, rim)

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const pixels = new Uint8Array(size * size * 4)
  const imageData = ctx.createImageData(size, size)

  const prevTarget = renderer.getRenderTarget()
  const prevClearAlpha = renderer.getClearAlpha()
  const prevClearColor = new THREE.Color()
  renderer.getClearColor(prevClearColor)

  const thumbnails = []

  try {
    renderer.setRenderTarget(rt)
    renderer.setClearColor(0x000000, 0)

    for (let level = 0; level < FRUITS.length; level++) {
      const model = createFruitModel(level)
      model.rotation.y = 0.25
      thumbScene.add(model)

      renderer.clear()
      renderer.render(thumbScene, cam)
      renderer.readRenderTargetPixels(rt, 0, 0, size, size, pixels)

      for (let y = 0; y < size; y++) {
        const srcRow = (size - 1 - y) * size * 4
        const dstRow = y * size * 4
        for (let x = 0; x < size * 4; x++) {
          imageData.data[dstRow + x] = pixels[srcRow + x]
        }
      }
      ctx.putImageData(imageData, 0, 0)
      thumbnails.push(canvas.toDataURL('image/png'))

      thumbScene.remove(model)
    }
  } finally {
    renderer.setRenderTarget(prevTarget)
    renderer.setClearColor(prevClearColor, prevClearAlpha)
    rt.dispose()
  }

  return thumbnails
}
