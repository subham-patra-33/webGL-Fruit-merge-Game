export const GAME_CONFIG = {
  width: 560,
  height: 680,
  wallVisualThickness: 18,
  floorVisualHeight: 24,
  wallPhysicsThickness: 140,
  innerLeft: 18,
  innerRight: 560 - 18,
  innerBottom: 680 - 24,
  dangerLineY: 126,
  dropY: 58,
  dropCooldownMs: 420,
  gameOverGraceMs: 1800,
  spawnableMaxLevel: 4, // Cherry through Apple
  storageKeys: {
    bestScore: 'fruitMergeBestScore',
    sfxMuted: 'fruitMergeSfxMuted',
    musicEnabled: 'fruitMergeMusicEnabled',
  },
}

/**
 * Configurable 11-tier Suika-style fruit evolution table.
 * Radius controls both Matter.js collision bounds and 3D model scale.
 */
export const FRUITS = [
  {
    level: 0,
    name: 'Cherry',
    radius: 19,
    color: '#e52b38',
    secondaryColor: '#9b0f1b',
    accentColor: '#4caf50',
    points: 2,
    restitution: 0.22,
    friction: 0.38,
    density: 0.0012,
    spawnWeight: 26,
  },
  {
    level: 1,
    name: 'Strawberry',
    radius: 24,
    color: '#ff3b4e',
    secondaryColor: '#ffdf6b',
    accentColor: '#3ea344',
    points: 4,
    restitution: 0.2,
    friction: 0.42,
    density: 0.0012,
    spawnWeight: 25,
  },
  {
    level: 2,
    name: 'Grapes',
    radius: 31,
    color: '#8243c9',
    secondaryColor: '#562196',
    accentColor: '#66bb6a',
    points: 8,
    restitution: 0.18,
    friction: 0.45,
    density: 0.00125,
    spawnWeight: 22,
  },
  {
    level: 3,
    name: 'Orange',
    radius: 38,
    color: '#ff8f1f',
    secondaryColor: '#ff6600',
    accentColor: '#43a047',
    points: 12,
    restitution: 0.18,
    friction: 0.42,
    density: 0.0013,
    spawnWeight: 16,
  },
{
  level: 4,
  name: 'Apple',
  radius: 46,
  color: '#ff0000',
  secondaryColor: '#cc0000',
  accentColor: '#5cb85c',
  points: 18,
  restitution: 0.16,
  friction: 0.44,
  density: 0.00135,
  spawnWeight: 11,
},
  {
    level: 5,
    name: 'Pear',
    radius: 54,
    color: '#b7db46',
    secondaryColor: '#8cb828',
    accentColor: '#6d4c3d',
    points: 26,
    restitution: 0.15,
    friction: 0.45,
    density: 0.0014,
    spawnWeight: 0,
  },
  {
    level: 6,
    name: 'Peach',
    radius: 63,
    color: '#ff9e80',
    secondaryColor: '#ff6270',
    accentColor: '#56b35b',
    points: 36,
    restitution: 0.14,
    friction: 0.46,
    density: 0.00145,
    spawnWeight: 0,
  },
  {
    level: 7,
    name: 'Pineapple',
    radius: 72,
    color: '#f5b82e',
    secondaryColor: '#b56e14',
    accentColor: '#3f9c42',
    points: 48,
    restitution: 0.12,
    friction: 0.5,
    density: 0.0015,
    spawnWeight: 0,
  },
  {
    level: 8,
    name: 'Melon',
    radius: 82,
    color: '#a8de70',
    secondaryColor: '#d9eec0',
    accentColor: '#6d8f44',
    points: 62,
    restitution: 0.12,
    friction: 0.48,
    density: 0.00155,
    spawnWeight: 0,
  },
  {
    level: 9,
    name: 'Coconut',
    radius: 93,
    color: '#784e35',
    secondaryColor: '#4c2f1f',
    accentColor: '#f4eee6',
    points: 80,
    restitution: 0.1,
    friction: 0.52,
    density: 0.0016,
    spawnWeight: 0,
  },
  {
    level: 10,
    name: 'Watermelon',
    radius: 105,
    color: '#349e47',
    secondaryColor: '#164d21',
    accentColor: '#ef5350',
    points: 120,
    restitution: 0.1,
    friction: 0.5,
    density: 0.0017,
    spawnWeight: 0,
  },
]

export function pickRandomSpawnLevel() {
  const pool = FRUITS.slice(0, GAME_CONFIG.spawnableMaxLevel + 1)
  const totalWeight = pool.reduce((sum, item) => sum + item.spawnWeight, 0)
  let roll = Math.random() * totalWeight

  for (const fruit of pool) {
    roll -= fruit.spawnWeight
    if (roll <= 0) {
      return fruit.level
    }
  }

  return 0
}
