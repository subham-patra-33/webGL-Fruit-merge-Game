import { FRUITS } from './FruitData.js'

const SPRITE_CACHE = new Map()
const SPRITE_SCALE = 2 // 2x supersampling for crisp Retina / mobile rendering
const PADDING_RATIO = 0.24 // Extra canvas padding for leaves, stems, crowns, and glow

function createOffscreenCanvas(size) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  return canvas
}

  function drawCuteFace(ctx, r, expression = 'happy') {
  const eyeY = -r * 0.04
  const eyeX = r * 0.27
  const eyeR = Math.max(2.1, r * 0.088)

  ctx.save()

  // Rosy cheeks
  ctx.fillStyle = 'rgba(255, 92, 128, 0.36)'
  ctx.beginPath()
  ctx.ellipse(-eyeX * 1.28, eyeY + r * 0.16, r * 0.13, r * 0.08, 0, 0, Math.PI * 2)
  ctx.ellipse(eyeX * 1.28, eyeY + r * 0.16, r * 0.13, r * 0.08, 0, 0, Math.PI * 2)
  ctx.fill()

  // Eyes
  ctx.fillStyle = '#24161b'
  if (expression === 'wink') {
    ctx.beginPath()
    ctx.arc(-eyeX, eyeY, eyeR, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#24161b'
    ctx.lineWidth = Math.max(1.8, r * 0.055)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(eyeX, eyeY + eyeR * 0.2, eyeR * 0.95, Math.PI * 1.1, Math.PI * 1.9)
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.arc(-eyeX, eyeY, eyeR, 0, Math.PI * 2)
    ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2)
    ctx.fill()

    // Eye sparkles
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(-eyeX - eyeR * 0.28, eyeY - eyeR * 0.28, eyeR * 0.36, 0, Math.PI * 2)
    ctx.arc(eyeX - eyeR * 0.28, eyeY - eyeR * 0.28, eyeR * 0.36, 0, Math.PI * 2)
    ctx.fill()
  }

  // Cute smile
  ctx.strokeStyle = '#24161b'
  ctx.lineWidth = Math.max(1.6, r * 0.052)
  ctx.lineCap = 'round'
  ctx.beginPath()
  if (expression === 'cheer') {
    ctx.fillStyle = '#ff6b7a'
    ctx.arc(0, eyeY + r * 0.14, r * 0.14, 0.08 * Math.PI, 0.92 * Math.PI)
    ctx.fill()
    ctx.stroke()
  } else {
    ctx.arc(0, eyeY + r * 0.12, r * 0.13, 0.15 * Math.PI, 0.85 * Math.PI)
    ctx.stroke()
  }

  ctx.restore()
}

function drawGlossHighlight(ctx, r, xFactor = -0.34, yFactor = -0.36, rxFactor = 0.26, ryFactor = 0.14) {
  ctx.save()
  ctx.translate(r * xFactor, r * yFactor)
  ctx.rotate(-0.55)
  const grad = ctx.createLinearGradient(0, -r * ryFactor, 0, r * ryFactor)
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.65)')
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.04)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.ellipse(0, 0, r * rxFactor, r * ryFactor, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Tiny secondary dot highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
  ctx.beginPath()
  ctx.arc(r * (xFactor - 0.14), r * (yFactor + 0.22), Math.max(1.5, r * 0.055), 0, Math.PI * 2)
  ctx.fill()
}

function drawLeaf(ctx, x, y, angle, length, width, color1 = '#67db56', color2 = '#2c9c3a') {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  const grad = ctx.createLinearGradient(0, 0, length, 0)
  grad.addColorStop(0, color1)
  grad.addColorStop(1, color2)
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(length * 0.5, -width, length, 0)
  ctx.quadraticCurveTo(length * 0.5, width, 0, 0)
  ctx.fill()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
  ctx.lineWidth = Math.max(1, length * 0.06)
  ctx.beginPath()
  ctx.moveTo(length * 0.15, 0)
  ctx.lineTo(length * 0.78, 0)
  ctx.stroke()
  ctx.restore()
}

function drawBaseOrb(ctx, r, cTop, cMid, cBottom, outlineColor) {
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.34, r * 0.1, 0, 0, r)
  grad.addColorStop(0, cTop)
  grad.addColorStop(0.55, cMid)
  grad.addColorStop(1, cBottom)

  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()

  // Subtle inner rim light at bottom
  ctx.save()
  ctx.clip()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
  ctx.lineWidth = Math.max(2, r * 0.08)
  ctx.beginPath()
  ctx.arc(0, -r * 0.08, r * 0.96, 0.2 * Math.PI, 0.8 * Math.PI)
  ctx.stroke()
  ctx.restore()

  // Crisp cartoon outline
  ctx.strokeStyle = outlineColor
  ctx.lineWidth = Math.max(2, r * 0.065)
  ctx.beginPath()
  ctx.arc(0, 0, r - ctx.lineWidth * 0.35, 0, Math.PI * 2)
  ctx.stroke()
}

function drawFruitIllustration(ctx, level, r) {
  switch (level) {
    case 0: {
      // Cherry
      drawBaseOrb(ctx, r, '#ff6b78', '#e52436', '#940d1b', '#6b0712')
      // Stem & leaf
      ctx.strokeStyle = '#5c9e31'
      ctx.lineWidth = Math.max(2.2, r * 0.12)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.78)
      ctx.quadraticCurveTo(r * 0.12, -r * 1.18, r * 0.35, -r * 1.24)
      ctx.stroke()
      drawLeaf(ctx, r * 0.26, -r * 1.16, -0.35, r * 0.56, r * 0.22)
      drawGlossHighlight(ctx, r)
      drawCuteFace(ctx, r, 'happy')
      break
    }

    case 1: {
      // Strawberry
      drawBaseOrb(ctx, r, '#ff7b8a', '#ff334b', '#b80e28', '#7c0719')
      // Seeds
      ctx.fillStyle = '#ffe57f'
      const seedOffsets = [
        [-0.45, -0.25], [0.45, -0.25], [-0.52, 0.2], [0.52, 0.2],
        [-0.28, 0.52], [0.28, 0.52], [0, 0.65], [-0.24, -0.48], [0.24, -0.48],
      ]
      for (const [sx, sy] of seedOffsets) {
        ctx.beginPath()
        ctx.ellipse(r * sx, r * sy, r * 0.045, r * 0.075, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      // Crown leaves
      drawLeaf(ctx, 0, -r * 0.84, -2.55, r * 0.52, r * 0.18, '#72e65c', '#2e9e3c')
      drawLeaf(ctx, 0, -r * 0.84, -0.58, r * 0.52, r * 0.18, '#72e65c', '#2e9e3c')
      drawLeaf(ctx, 0, -r * 0.86, -1.57, r * 0.44, r * 0.16, '#84f06e', '#38ad46')
      drawGlossHighlight(ctx, r)
      drawCuteFace(ctx, r, 'happy')
      break
    }

    case 2: {
      // Grapes (rich plum orb with berry cluster highlights)
      drawBaseOrb(ctx, r, '#b57dff', '#8140cc', '#4b1a8a', '#310d61')
      // Subtle grape-cluster lobes
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)'
      const lobes = [[-0.42, -0.35], [0.42, -0.35], [0, -0.48], [-0.46, 0.2], [0.46, 0.2]]
      for (const [lx, ly] of lobes) {
        ctx.beginPath()
        ctx.arc(r * lx, r * ly, r * 0.26, 0, Math.PI * 2)
        ctx.fill()
      }
      // Curled vine stem & leaf
      ctx.strokeStyle = '#6d4c3d'
      ctx.lineWidth = Math.max(2.2, r * 0.11)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.84)
      ctx.lineTo(0, -r * 1.14)
      ctx.stroke()
      drawLeaf(ctx, 0, -r * 1.0, -0.3, r * 0.48, r * 0.2, '#78e065', '#369e43')
      drawGlossHighlight(ctx, r)
      drawCuteFace(ctx, r, 'wink')
      break
    }

    case 3: {
      // Orange
      drawBaseOrb(ctx, r, '#ffc252', '#ff8c1a', '#d95800', '#993800')
      // Citrus dimples
      ctx.fillStyle = 'rgba(180, 65, 0, 0.18)'
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3
        ctx.beginPath()
        ctx.arc(Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, r * 0.035, 0, Math.PI * 2)
        ctx.fill()
      }
      // Green calyx star + leaf
      drawLeaf(ctx, 0, -r * 0.88, -0.35, r * 0.46, r * 0.18)
      drawGlossHighlight(ctx, r)
      drawCuteFace(ctx, r, 'happy')
      break
    }

    case 4: {
      // Apple
      drawBaseOrb(ctx, r, '#ff6e6e', '#f21d28', '#a60812', '#6b0309')
      // Stem
      ctx.strokeStyle = '#6b4226'
      ctx.lineWidth = Math.max(2.5, r * 0.1)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.8)
      ctx.quadraticCurveTo(r * 0.06, -r * 1.08, r * 0.16, -r * 1.14)
      ctx.stroke()
      drawLeaf(ctx, r * 0.04, -r * 0.96, -0.45, r * 0.48, r * 0.2)
      drawGlossHighlight(ctx, r)
      drawCuteFace(ctx, r, 'cheer')
      break
    }

    case 5: {
      // Pear
      drawBaseOrb(ctx, r, '#dcf578', '#b0d938', '#759e16', '#4a6909')
      // Warm golden blush
      ctx.fillStyle = 'rgba(255, 196, 82, 0.28)'
      ctx.beginPath()
      ctx.arc(r * 0.28, r * 0.28, r * 0.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#6b4226'
      ctx.lineWidth = Math.max(2.5, r * 0.09)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.84)
      ctx.lineTo(r * 0.08, -r * 1.12)
      ctx.stroke()
      drawLeaf(ctx, r * 0.04, -r * 0.98, -0.4, r * 0.44, r * 0.18)
      drawGlossHighlight(ctx, r)
      drawCuteFace(ctx, r, 'happy')
      break
    }

    case 6: {
      // Peach
      drawBaseOrb(ctx, r, '#ffd0ba', '#ff8e7a', '#e8485c', '#9e2034')
      // Soft peach cleft line
      ctx.strokeStyle = 'rgba(186, 40, 66, 0.35)'
      ctx.lineWidth = Math.max(2, r * 0.055)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(0, -r * 0.56, r * 0.38, 0.25 * Math.PI, 0.75 * Math.PI)
      ctx.stroke()
      drawLeaf(ctx, 0, -r * 0.88, -2.5, r * 0.42, r * 0.17)
      drawLeaf(ctx, 0, -r * 0.88, -0.5, r * 0.44, r * 0.17)
      drawGlossHighlight(ctx, r)
      drawCuteFace(ctx, r, 'wink')
      break
    }

    case 7: {
      // Pineapple
      // Spiky crown first (behind top edge)
      const crownLeaves = [
        { a: -1.57, len: 0.56, w: 0.14 },
        { a: -2.05, len: 0.48, w: 0.13 },
        { a: -1.1, len: 0.48, w: 0.13 },
        { a: -2.42, len: 0.38, w: 0.11 },
        { a: -0.72, len: 0.38, w: 0.11 },
      ]
      for (const leaf of crownLeaves) {
        drawLeaf(ctx, 0, -r * 0.78, leaf.a, r * leaf.len, r * leaf.w, '#6ee358', '#258c34')
      }
      drawBaseOrb(ctx, r, '#ffe26a', '#f7b728', '#c7740c', '#824604')
      // Diamond cross-hatch pattern clipped inside orb
      ctx.save()
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2)
      ctx.clip()
      ctx.strokeStyle = 'rgba(156, 78, 8, 0.24)'
      ctx.lineWidth = Math.max(1.5, r * 0.032)
      const step = r * 0.38
      for (let d = -r * 2; d <= r * 2; d += step) {
        ctx.beginPath()
        ctx.moveTo(d - r, -r)
        ctx.lineTo(d + r, r)
        ctx.moveTo(d + r, -r)
        ctx.lineTo(d - r, r)
        ctx.stroke()
      }
      ctx.restore()
      drawGlossHighlight(ctx, r)
      drawCuteFace(ctx, r, 'cheer')
      break
    }

    case 8: {
      // Melon
      drawBaseOrb(ctx, r, '#e8f7c6', '#9edb63', '#5fa630', '#396b18')
      // Netted cantaloupe/honeydew texture
      ctx.save()
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2)
      ctx.clip()
      ctx.strokeStyle = 'rgba(255, 255, 240, 0.32)'
      ctx.lineWidth = Math.max(1.5, r * 0.028)
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath()
        ctx.ellipse(0, 0, Math.abs(i) * r * 0.28 + r * 0.14, r, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
      // T-stem
      ctx.strokeStyle = '#6d8f44'
      ctx.lineWidth = Math.max(2.6, r * 0.085)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.88)
      ctx.lineTo(0, -r * 1.1)
      ctx.moveTo(-r * 0.16, -r * 1.1)
      ctx.lineTo(r * 0.16, -r * 1.1)
      ctx.stroke()
      drawGlossHighlight(ctx, r)
      drawCuteFace(ctx, r, 'happy')
      break
    }

    case 9: {
      // Coconut
      drawBaseOrb(ctx, r, '#a87452', '#784c32', '#472919', '#2b160b')
      // Three characteristic coconut dimples near top
      ctx.fillStyle = '#381e10'
      ctx.beginPath()
      ctx.arc(-r * 0.14, -r * 0.56, r * 0.065, 0, Math.PI * 2)
      ctx.arc(r * 0.14, -r * 0.56, r * 0.065, 0, Math.PI * 2)
      ctx.arc(0, -r * 0.42, r * 0.065, 0, Math.PI * 2)
      ctx.fill()
      drawGlossHighlight(ctx, r, -0.34, -0.34, 0.22, 0.11)
      drawCuteFace(ctx, r, 'happy')
      break
    }

    case 10:
    default: {
      // Watermelon (Grand Prize!)
      drawBaseOrb(ctx, r, '#6de37b', '#2ea847', '#135c24', '#0b3815')
      // Dark jagged watermelon stripes clipped inside orb
      ctx.save()
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2)
      ctx.clip()
      ctx.strokeStyle = '#144d21'
      ctx.lineWidth = r * 0.11
      ctx.lineCap = 'round'
      for (const offset of [-0.54, -0.2, 0.2, 0.54]) {
        ctx.beginPath()
        ctx.moveTo(r * offset, -r)
        ctx.quadraticCurveTo(r * (offset * 1.18), 0, r * offset, r)
        ctx.stroke()
      }
      ctx.restore()
      // Curled stem
      ctx.strokeStyle = '#62b846'
      ctx.lineWidth = Math.max(3, r * 0.08)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(0, -r * 0.9)
      ctx.quadraticCurveTo(r * 0.12, -r * 1.16, r * 0.26, -r * 1.1)
      ctx.stroke()
      drawGlossHighlight(ctx, r)
      drawCuteFace(ctx, r, 'cheer')
      break
    }
  }
}

export function getFruitSprite(level) {
  if (SPRITE_CACHE.has(level)) {
    return SPRITE_CACHE.get(level)
  }

  const data = FRUITS[level] || FRUITS[0]
  const r = data.radius
  const logicalSize = Math.ceil(r * 2 * (1 + PADDING_RATIO * 2))
  const pixelSize = logicalSize * SPRITE_SCALE

  const canvas = createOffscreenCanvas(pixelSize)
  const ctx = canvas.getContext('2d')
  ctx.scale(SPRITE_SCALE, SPRITE_SCALE)
  ctx.translate(logicalSize / 2, logicalSize / 2)

  drawFruitIllustration(ctx, level, r)

  const entry = {
    canvas,
    logicalSize,
    radius: r,
  }
  SPRITE_CACHE.set(level, entry)
  return entry
}

export function generateFruitThumbnails() {
  const thumbSize = 96
  return FRUITS.map((fruit, level) => {
    const canvas = createOffscreenCanvas(thumbSize)
    const ctx = canvas.getContext('2d')
    ctx.translate(thumbSize / 2, thumbSize / 2 + 3)
    drawFruitIllustration(ctx, level, 32)
    return canvas.toDataURL('image/png')
  })
}
