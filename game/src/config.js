// Tuning for Emberwild: every number the world, the player and the wolves live by.
// A full day is DAY_LENGTH seconds of light and NIGHT_LENGTH seconds of dark; hunger
// empties in about four minutes, so a player must keep gathering and eating.
export const STEP = 1 / 60;
export const WORLD = { width: 2600, height: 1800 };
export const DAY_LENGTH = 100;
export const NIGHT_LENGTH = 50;
export const CYCLE = DAY_LENGTH + NIGHT_LENGTH;

export const PLAYER = {
  radius: 16,
  speed: 178,
  maxHealth: 100,
  maxHunger: 100,
  attackRange: 82,
  attackArc: Math.PI * 0.62,
  attackDamage: 1,
  attackCooldown: 0.45,
  gatherRange: 62,
  gatherRate: 2.2, // resource units per second of gathering
};

export const WOLF = {
  radius: 15,
  speed: 136,
  hp: 3,
  damage: 8,
  biteCooldown: 1.0,
  fireKeepAway: 150, // wolves will not step inside a campfire's glow
  nightSpawn: 2, // wolves at the first nightfall, +1 each later night
  maxWolves: 7,
  trapCooldown: 1.2, // seconds before the same wolf can be cut by a trap again
};

export const TRAP = {
  radius: 24,
  damage: 1,
};

export const BOAR = {
  radius: 17,
  speed: 148, // its amble; a charge is faster
  chargeSpeed: 205,
  chargeRange: 320, // inside this, it lowers its head and comes at the wanderer
  hp: 4,
  damage: 6,
  biteCooldown: 1.2,
  maxBoars: 3,
};

export const TORCH = {
  cost: { wood: 2, mushroom: 1 },
  burnSeconds: 45, // each crafting adds this much burn, up to the cap
  maxBurn: 90,
  lightRadius: 170,
  keepAway: 100, // wolves will not step inside a lit torch's glow
};

export const BLOOD_MOON_EVERY = 3; // every third night the moon runs red
export const BLOOD_MOON_EXTRA_WOLVES = 2;
export const BLOOD_MOON_SPEED_MULT = 1.15;

export const BANDAGE = {
  cost: { mushroom: 2, berry: 1 },
  heal: 25, // a poultice of mushrooms and berries, bound on the spot
};

export const COSTS = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, stone: 2 },
  trap: { wood: 4, stone: 2 },
};

export const FOOD = {
  berryHunger: 18,
  mushroomHunger: 12,
  rawMeatHunger: 10,
  rawMeatHealth: -4,
  cookedMeatHunger: 45,
  cookedMeatHealth: 6,
};

export const HUNGER_DRAIN = 100 / 240; // per second while calm
export const RAIN_HUNGER_MULT = 1.5;
export const STARVE_DAMAGE = 3; // health per second at zero hunger: more than fire and shelter heal together, so hunger stays a real threat
export const FIRE_HEAL = 0.6; // health per second near a campfire
export const SHELTER_HEAL = 1.6; // health per second near a shelter
export const FIRE_RADIUS = 150; // light and warmth radius of a campfire

export const BEST_KEY = 'emberwild.best.days';
