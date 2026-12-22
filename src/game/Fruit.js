import { FRUITS, GAME_CONFIG } from './FruitData.js'
import { createFruitModel, disposeFruitModel } from './FruitModels.js'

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
    this.mesh = createFruitModel(level, { isGhost: false })

    this.ageMs = 0
    this.isMerging = false
    this.fromMerge = fromMerge

    // Spawn/merge scale-up animation
    this.popElapsed = 0
    this.popDuration = fromMerge ? 250 : 140

    // Impact squash-and-stretch animation (visual only)
    this.squashStrength = 0
    this.squashPhase = 0
    this.lastSquashAt = 0

    // Gentle 3D tilt/spin while airborne
    this.baseYaw = ((id * 37) % 100) * 0.004 - 0.2
    this.airYaw = this.baseYaw
    this.airPitch = 0

    this.syncVisual(0)
  }

  triggerSquash(speed) {
    const now = performance.now()
    if (now - this.lastSquashAt < 110) return
    this.lastSquashAt = now
    const intensity = Math.min(0.17, Math.max(0.04, (speed - 1.2) * 0.018))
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
    let sz = 1
    if (this.squashStrength > 0.002) {
      this.squashPhase += dt * 26
      const wave = Math.sin(this.squashPhase) * this.squashStrength
      sy = 1 - wave
      const lateral = 1 + wave * 0.55
      sx = lateral
      sz = lateral
      this.squashStrength *= Math.exp(-dt * 9.5)
    } else {
      this.squashStrength = 0
    }

    const r = this.data.radius * baseScale
    this.mesh.scale.set(r * sx, r * sy, r * sz)

    // Subtle airborne 3D tumble that relaxes when settled
    if (this.body.speed > 1.3) {
      this.airYaw += dt * 1.15 * (this.body.velocity.x >= 0 ? 1 : -1)
      this.airPitch = Math.sin(this.ageMs * 0.006) * 0.14
    } else {
      this.airYaw += (this.baseYaw - this.airYaw) * Math.min(1, dt * 4)
      this.airPitch += (0 - this.airPitch) * Math.min(1, dt * 6)
    }

    // Centered Three.js world coordinates (z = 0 gameplay plane)
    const wx = this.body.position.x - GAME_CONFIG.width / 2
    const wy = GAME_CONFIG.height / 2 - this.body.position.y

    this.mesh.position.set(wx, wy, 0)
    this.mesh.rotation.set(this.airPitch, this.airYaw, -this.body.angle)
  }

  dispose(scene) {
    scene.remove(this.mesh)
    disposeFruitModel(this.mesh)
  }
}
