import { FRUITS } from './FruitData.js'
import { getFruitSprite } from './FruitSprites.js'

function easeOutBack(t) {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3)
}

export class Fruit {
  constructor({ id, level, body, fromMerge = false }) {
    this.id = id
    this.level = level
    this.data = FRUITS[level]
    this.body = body
    this.sprite = getFruitSprite(level)

    this.ageMs = 0
    this.isMerging = false
    this.fromMerge = fromMerge

    // Spawn/merge scale-up animation
    this.popElapsed = 0
    this.popDuration = fromMerge ? 260 : 150

    // Impact squash-and-stretch animation (visual only)
    this.squashStrength = 0
    this.squashPhase = 0
    this.lastSquashAt = 0

    this.scaleX = 1
    this.scaleY = 1
    this.baseScale = 1

    this.syncVisual(0)
  }

  triggerSquash(speed) {
    const now = performance.now()
    if (now - this.lastSquashAt < 110) return
    this.lastSquashAt = now
    const intensity = Math.min(0.18, Math.max(0.045, (speed - 1.2) * 0.018))
    if (intensity > this.squashStrength) {
      this.squashStrength = intensity
      this.squashPhase = 0
    }
  }

  syncVisual(deltaMs = 0) {
    const dt = deltaMs / 1000
    this.ageMs += deltaMs

    // Base pop-in scale
    let baseScale = 1
    if (this.popElapsed < this.popDuration) {
      this.popElapsed = Math.min(this.popDuration, this.popElapsed + deltaMs)
      const t = this.popElapsed / this.popDuration
      baseScale = this.fromMerge
        ? 0.32 + 0.68 * easeOutBack(t)
        : 0.72 + 0.28 * easeOutCubic(t)
    }

    // Damped squash-and-stretch spring
    let sx = 1
    let sy = 1
    if (this.squashStrength > 0.002) {
      this.squashPhase += dt * 26
      const wave = Math.sin(this.squashPhase) * this.squashStrength
      sy = 1 - wave
      sx = 1 + wave * 0.55
      this.squashStrength *= Math.exp(-dt * 9.5)
    } else {
      this.squashStrength = 0
    }

    this.baseScale = baseScale
    this.scaleX = baseScale * sx
    this.scaleY = baseScale * sy
  }

  drawShadow(ctx) {
    const x = this.body.position.x
    const y = this.body.position.y
    const r = this.data.radius * this.baseScale

    ctx.save()
    ctx.translate(x + 3, y + 6)
    ctx.fillStyle = 'rgba(22, 16, 46, 0.22)'
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  draw(ctx) {
    const x = this.body.position.x
    const y = this.body.position.y
    const size = this.sprite.logicalSize

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(this.body.angle)
    ctx.scale(this.scaleX, this.scaleY)
    ctx.drawImage(this.sprite.canvas, -size / 2, -size / 2, size, size)
    ctx.restore()
  }
}
