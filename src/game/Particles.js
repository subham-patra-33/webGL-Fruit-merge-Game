export class ParticleSystem {
  constructor() {
    this.particles = []
    this.rings = []
    this.flashes = []
    this.floatingTexts = []
  }

  emitMergeBurst(matterX, matterY, colorHex, secondaryHex, radius) {
    this.flashes.push({
      x: matterX,
      y: matterY,
      startRadius: radius * 0.75,
      endRadius: radius * 1.85,
      age: 0,
      duration: 240,
    })

    this.rings.push({
      x: matterX,
      y: matterY,
      color: secondaryHex || colorHex,
      startRadius: radius * 0.5,
      endRadius: radius * 1.9,
      age: 0,
      duration: 340,
    })

    const count = Math.min(20, 10 + Math.floor(radius / 10))
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45
      const speed = 110 + Math.random() * 170 + radius * 1.1
      const size = Math.max(3.2, Math.min(8.5, radius * 0.13)) * (0.65 + Math.random() * 0.65)

      this.particles.push({
        x: matterX,
        y: matterY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 65,
        size,
        color: i % 3 === 0 ? secondaryHex : colorHex,
        shape: i % 4 === 0 ? 'star' : 'dot',
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 8,
        age: 0,
        duration: 420 + Math.random() * 200,
      })
    }
  }

  emitWatermelonCelebration(matterX, matterY) {
    const colors = ['#43d962', '#ffd93d', '#ff5b6e', '#ffffff', '#2ca84a', '#5ce1e6']

    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2 + (Math.random() - 0.5) * 0.25
      const speed = 160 + Math.random() * 260
      const size = 5 + Math.random() * 6

      this.particles.push({
        x: matterX,
        y: matterY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 135,
        size,
        color: colors[i % colors.length],
        shape: i % 2 === 0 ? 'star' : 'dot',
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 10,
        age: 0,
        duration: 850 + Math.random() * 350,
      })
    }
  }

  emitFloatingScore(matterX, matterY, points, color) {
    this.floatingTexts.push({
      x: matterX,
      y: matterY - 8,
      text: `+${points}`,
      color: color || '#ffffff',
      age: 0,
      duration: 780,
    })
  }

  update(deltaMs) {
    const dt = deltaMs / 1000

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i]
      f.age += deltaMs
      if (f.age >= f.duration) this.flashes.splice(i, 1)
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]
      r.age += deltaMs
      if (r.age >= r.duration) this.rings.splice(i, 1)
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.age += deltaMs
      p.vy += 520 * dt // Gravity downward in 2D canvas coordinates
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.rotation += p.spin * dt
      if (p.age >= p.duration) this.particles.splice(i, 1)
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i]
      ft.age += deltaMs
      ft.y -= 48 * dt
      if (ft.age >= ft.duration) this.floatingTexts.splice(i, 1)
    }
  }

  draw(ctx) {
    // 1. Expanding merge flashes
    for (const f of this.flashes) {
      const t = Math.min(1, f.age / f.duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const radius = f.startRadius + (f.endRadius - f.startRadius) * eased
      const alpha = 0.72 * (1 - t)

      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, radius)
      grad.addColorStop(0, `rgba(255, 250, 220, ${alpha})`)
      grad.addColorStop(0.55, `rgba(255, 232, 150, ${alpha * 0.45})`)
      grad.addColorStop(1, 'rgba(255, 232, 150, 0)')

      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(f.x, f.y, radius, 0, Math.PI * 2)
      ctx.fill()
    }

    // 2. Shockwave rings
    for (const r of this.rings) {
      const t = Math.min(1, r.age / r.duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const radius = r.startRadius + (r.endRadius - r.startRadius) * eased

      ctx.save()
      ctx.globalAlpha = 0.75 * (1 - t)
      ctx.strokeStyle = r.color
      ctx.lineWidth = Math.max(2, 6 * (1 - t))
      ctx.beginPath()
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // 3. Droplets & stars
    for (const p of this.particles) {
      const t = Math.min(1, p.age / p.duration)
      const scale = Math.max(0.15, 1 - t * 0.65)
      const alpha = 1 - Math.pow(t, 1.5)

      ctx.save()
      ctx.globalAlpha = alpha
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rotation)
      ctx.fillStyle = p.color

      const s = p.size * scale
      if (p.shape === 'star') {
        ctx.beginPath()
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2
          ctx.lineTo(Math.cos(a) * s * 1.35, Math.sin(a) * s * 1.35)
          ctx.lineTo(Math.cos(a + Math.PI / 4) * s * 0.45, Math.sin(a + Math.PI / 4) * s * 0.45)
        }
        ctx.closePath()
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.arc(0, 0, s, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // 4. Floating +points score popups
    for (const ft of this.floatingTexts) {
      const t = Math.min(1, ft.age / ft.duration)
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3
      const popScale = t < 0.16 ? 0.7 + (t / 0.16) * 0.45 : 1.15 - Math.min(0.15, (t - 0.16) * 0.3)

      ctx.save()
      ctx.globalAlpha = Math.max(0, alpha)
      ctx.translate(ft.x, ft.y)
      ctx.scale(popScale, popScale)
      ctx.font = '900 22px "Fredoka", "Nunito", system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 5
      ctx.lineJoin = 'round'
      ctx.strokeStyle = 'rgba(26, 15, 48, 0.88)'
      ctx.strokeText(ft.text, 0, 0)
      ctx.fillStyle = '#fff9d6'
      ctx.fillText(ft.text, 0, 0)
      ctx.restore()
    }
  }

  clear() {
    this.particles = []
    this.rings = []
    this.flashes = []
    this.floatingTexts = []
  }
}
