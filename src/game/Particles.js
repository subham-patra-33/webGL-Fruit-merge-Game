import * as THREE from 'three'
import { GAME_CONFIG } from './FruitData.js'

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene
    this.particles = []
    this.rings = []
    this.flashes = []
    this.sphereGeo = new THREE.SphereGeometry(1, 10, 8)
    this.ringGeo = new THREE.RingGeometry(0.72, 1.0, 32)
    this.flashGeo = new THREE.SphereGeometry(1, 16, 12)
  }

  toWorld(matterX, matterY) {
    return {
      x: matterX - GAME_CONFIG.width / 2,
      y: GAME_CONFIG.height / 2 - matterY,
    }
  }

  emitMergeBurst(matterX, matterY, colorHex, secondaryHex, radius) {
    const { x, y } = this.toWorld(matterX, matterY)

    // Glowing merge flash orb
    const flashMat = new THREE.MeshBasicMaterial({
      color: '#fff9dc',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const flashMesh = new THREE.Mesh(this.flashGeo, flashMat)
    flashMesh.position.set(x, y, 24)
    flashMesh.scale.setScalar(radius * 0.8)
    this.scene.add(flashMesh)

    this.flashes.push({
      mesh: flashMesh,
      startScale: radius * 0.85,
      endScale: radius * 1.9,
      age: 0,
      duration: 240,
    })

    // Expanding shockwave ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: secondaryHex || colorHex,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    const ringMesh = new THREE.Mesh(this.ringGeo, ringMat)
    ringMesh.position.set(x, y, 42)
    ringMesh.scale.setScalar(radius * 0.45)
    this.scene.add(ringMesh)

    this.rings.push({
      mesh: ringMesh,
      startScale: radius * 0.45,
      endScale: radius * 1.8,
      age: 0,
      duration: 340,
    })

    // Juicy 3D fruit droplets & splash mist
    const count = Math.min(22, 10 + Math.floor(radius / 10))
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45
      const speed = 130 + Math.random() * 170 + radius * 1.15
      const size = Math.max(3.2, Math.min(8.5, radius * 0.13)) * (0.65 + Math.random() * 0.65)

      const mat = new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? secondaryHex : colorHex,
        roughness: 0.22,
        emissive: colorHex,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.96,
      })

      const mesh = new THREE.Mesh(this.sphereGeo, mat)
      mesh.position.set(x, y, 36 + Math.random() * 18)
      mesh.scale.setScalar(size)
      this.scene.add(mesh)

      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 60,
        vz: (Math.random() - 0.5) * 90,
        size,
        age: 0,
        duration: 440 + Math.random() * 200,
      })
    }
  }

  emitWatermelonCelebration(matterX, matterY) {
    const { x, y } = this.toWorld(matterX, matterY)
    const colors = ['#43d962', '#ffd93d', '#ff5b6e', '#ffffff', '#2ca84a']

    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2 + (Math.random() - 0.5) * 0.25
      const speed = 180 + Math.random() * 260
      const size = 5 + Math.random() * 6
      const color = colors[i % colors.length]

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.45,
        roughness: 0.2,
        transparent: true,
        opacity: 1,
      })

      const mesh = new THREE.Mesh(this.sphereGeo, mat)
      mesh.position.set(x, y, 52 + Math.random() * 26)
      mesh.scale.setScalar(size)
      this.scene.add(mesh)

      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 130,
        vz: (Math.random() - 0.5) * 140,
        size,
        age: 0,
        duration: 850 + Math.random() * 350,
      })
    }
  }

  update(deltaMs) {
    const dt = deltaMs / 1000

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i]
      f.age += deltaMs
      const t = Math.min(1, f.age / f.duration)
      const eased = 1 - Math.pow(1 - t, 3)

      f.mesh.scale.setScalar(f.startScale + (f.endScale - f.startScale) * eased)
      f.mesh.material.opacity = 0.85 * (1 - t)

      if (t >= 1) {
        this.scene.remove(f.mesh)
        f.mesh.material.dispose()
        this.flashes.splice(i, 1)
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]
      r.age += deltaMs
      const t = Math.min(1, r.age / r.duration)
      const eased = 1 - Math.pow(1 - t, 3)

      const scale = r.startScale + (r.endScale - r.startScale) * eased
      r.mesh.scale.setScalar(scale)
      r.mesh.material.opacity = 0.78 * (1 - t)

      if (t >= 1) {
        this.scene.remove(r.mesh)
        r.mesh.material.dispose()
        this.rings.splice(i, 1)
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.age += deltaMs
      const t = Math.min(1, p.age / p.duration)

      p.vy -= 520 * dt
      p.mesh.position.x += p.vx * dt
      p.mesh.position.y += p.vy * dt
      p.mesh.position.z += p.vz * dt

      const scale = p.size * (1 - t * 0.7)
      p.mesh.scale.setScalar(Math.max(0.1, scale))
      p.mesh.material.opacity = 1 - Math.pow(t, 1.45)

      if (t >= 1) {
        this.scene.remove(p.mesh)
        p.mesh.material.dispose()
        this.particles.splice(i, 1)
      }
    }
  }

  clear() {
    for (const f of this.flashes) {
      this.scene.remove(f.mesh)
      f.mesh.material.dispose()
    }
    for (const r of this.rings) {
      this.scene.remove(r.mesh)
      r.mesh.material.dispose()
    }
    for (const p of this.particles) {
      this.scene.remove(p.mesh)
      p.mesh.material.dispose()
    }
    this.flashes = []
    this.rings = []
    this.particles = []
  }

  dispose() {
    this.clear()
    this.sphereGeo.dispose()
    this.ringGeo.dispose()
    this.flashGeo.dispose()
  }
}
