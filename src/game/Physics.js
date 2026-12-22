import Matter from 'matter-js'
import { FRUITS, GAME_CONFIG } from './FruitData.js'

const { Engine, Bodies, Body, Composite, Events } = Matter

export class PhysicsWorld {
  constructor({ onImpact } = {}) {
    this.onImpact = onImpact
    this.engine = Engine.create({
      positionIterations: 10,
      velocityIterations: 8,
      constraintIterations: 4,
    })
    this.engine.gravity.x = 0
    this.engine.gravity.y = 1.08
    this.engine.gravity.scale = 0.001

    this.world = this.engine.world
    this.mergeQueue = []
    this.nextFruitId = 1

    this.createBounds()
    this.bindCollisionEvents()
  }

  createBounds() {
    const {
      width,
      height,
      innerLeft,
      innerRight,
      innerBottom,
      wallPhysicsThickness,
    } = GAME_CONFIG

    const wallHeight = height + 400
    const wallCenterY = height / 2 - 100
    const halfWall = wallPhysicsThickness / 2

    const wallOptions = {
      isStatic: true,
      label: 'wall',
      friction: 0.45,
      restitution: 0.14,
    }

    this.floor = Bodies.rectangle(
      width / 2,
      innerBottom + halfWall,
      width + wallPhysicsThickness * 2,
      wallPhysicsThickness,
      wallOptions
    )

    this.leftWall = Bodies.rectangle(
      innerLeft - halfWall,
      wallCenterY,
      wallPhysicsThickness,
      wallHeight,
      wallOptions
    )

    this.rightWall = Bodies.rectangle(
      innerRight + halfWall,
      wallCenterY,
      wallPhysicsThickness,
      wallHeight,
      wallOptions
    )

    Composite.add(this.world, [this.floor, this.leftWall, this.rightWall])
  }

  bindCollisionEvents() {
    Events.on(this.engine, 'collisionStart', event => {
      for (const pair of event.pairs) {
        const { bodyA, bodyB } = pair
        const isFruitA = bodyA.label === 'fruit'
        const isFruitB = bodyB.label === 'fruit'

        if (!isFruitA && !isFruitB) continue

        if (isFruitA && isFruitB) {
          if (bodyA.plugin?.merged || bodyB.plugin?.merged) continue

          const levelA = bodyA.plugin.level
          const levelB = bodyB.plugin.level

          if (levelA === levelB && levelA < FRUITS.length - 1) {
            bodyA.plugin.merged = true
            bodyB.plugin.merged = true
            this.mergeQueue.push({
              bodyA,
              bodyB,
              level: levelA,
            })
            continue
          }

          if (this.onImpact) {
            const relVx = bodyA.velocity.x - bodyB.velocity.x
            const relVy = bodyA.velocity.y - bodyB.velocity.y
            const relSpeed = Math.hypot(relVx, relVy)
            if (relSpeed > 1.35) {
              this.onImpact(relSpeed, [bodyA.id, bodyB.id])
            }
          }
        } else if (this.onImpact) {
          const fruitBody = isFruitA ? bodyA : bodyB
          if (fruitBody.speed > 1.5) {
            this.onImpact(fruitBody.speed, [fruitBody.id])
          }
        }
      }
    })
  }

  clampPosition(x, y, radius) {
    const minX = GAME_CONFIG.innerLeft + radius + 0.5
    const maxX = GAME_CONFIG.innerRight - radius - 0.5
    const minY = radius + 4
    const maxY = GAME_CONFIG.innerBottom - radius - 0.5

    return {
      x: Math.max(minX, Math.min(maxX, x)),
      y: Math.max(minY, Math.min(maxY, y)),
    }
  }

  createFruitBody(x, y, level) {
    const data = FRUITS[level]
    const pos = this.clampPosition(x, y, data.radius)
    const id = this.nextFruitId++

    const body = Bodies.circle(pos.x, pos.y, data.radius, {
      restitution: data.restitution,
      friction: data.friction,
      frictionStatic: 0.6,
      frictionAir: 0.008,
      density: data.density,
      slop: 0.01,
      label: 'fruit',
    })

    body.plugin = {
      id,
      level,
      merged: false,
    }

    Composite.add(this.world, body)
    return { id, body }
  }

  removeBody(body) {
    if (body) {
      Composite.remove(this.world, body)
    }
  }

  hasBody(bodyId) {
    return Boolean(Composite.get(this.world, bodyId, 'body'))
  }

  step(deltaMs) {
    const clamped = Math.min(deltaMs, 32)
    const substeps = 2
    const stepDelta = clamped / substeps

    for (let i = 0; i < substeps; i++) {
      Engine.update(this.engine, stepDelta)
    }
  }

  enforceBounds(fruitsMap) {
    const { innerLeft, innerRight, innerBottom } = GAME_CONFIG

    for (const fruit of fruitsMap.values()) {
      const body = fruit.body
      const r = fruit.data.radius
      let nx = body.position.x
      let ny = body.position.y
      let vx = body.velocity.x
      let vy = body.velocity.y
      let changed = false

      if (nx < innerLeft + r) {
        nx = innerLeft + r
        if (vx < 0) vx = 0
        changed = true
      } else if (nx > innerRight - r) {
        nx = innerRight - r
        if (vx > 0) vx = 0
        changed = true
      }

      if (ny > innerBottom - r) {
        ny = innerBottom - r
        if (vy > 0) vy = 0
        changed = true
      }

      if (changed) {
        Body.setPosition(body, { x: nx, y: ny })
        Body.setVelocity(body, { x: vx, y: vy })
      }
    }
  }

  drainMerges() {
    if (this.mergeQueue.length === 0) return []
    return this.mergeQueue.splice(0, this.mergeQueue.length)
  }

  getAimGuideBottomY(x, radius, fruitsMap) {
    let lowestTopY = GAME_CONFIG.innerBottom

    for (const fruit of fruitsMap.values()) {
      const fx = fruit.body.position.x
      const fy = fruit.body.position.y
      const fr = fruit.data.radius
      const dx = Math.abs(fx - x)
      const combinedR = radius + fr

      if (dx < combinedR && fy > GAME_CONFIG.dropY) {
        const contactOffset = Math.sqrt(Math.max(0, combinedR * combinedR - dx * dx))
        const hitCenterY = fy - contactOffset
        if (hitCenterY < lowestTopY) {
          lowestTopY = hitCenterY
        }
      }
    }

    return Math.max(GAME_CONFIG.dropY + 12, lowestTopY)
  }

  reset() {
    for (const body of [...Composite.allBodies(this.world)]) {
      if (body.label === 'fruit') {
        Composite.remove(this.world, body)
      }
    }
    this.mergeQueue = []
    this.nextFruitId = 1
  }
}
