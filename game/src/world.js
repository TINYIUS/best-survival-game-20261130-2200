// The Hollow Wood itself: the world, its trees, rocks and berry bushes, the campfires
// and shelters the player builds, the wolves that come out at night, and the day/night
// and weather rhythms that drive them all. No rendering lives here, only rules.
import {
  BANDAGE, BEST_KEY, BLOOD_MOON_EVERY, BLOOD_MOON_EXTRA_WOLVES, BLOOD_MOON_SPEED_MULT, BOAR,
  COSTS, CYCLE, DAY_LENGTH, FIRE_HEAL, FIRE_RADIUS, FOOD, HUNGER_DRAIN,
  NIGHT_LENGTH, PLAYER, RAIN_HUNGER_MULT, SHELTER_HEAL, STARVE_DAMAGE, TORCH, TRAP, WOLF, WORLD,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_PICKUP = 1;
export const EVENT_CHOP = 2;
export const EVENT_HIT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_BUILD = 16;
export const EVENT_EAT = 32;
export const EVENT_COOK = 64;
export const EVENT_NIGHT = 128;
export const EVENT_DAY = 256;
export const EVENT_OVER = 512;
export const EVENT_SWING = 1024;
export const EVENT_BOAR_CHARGE = 2048;

const NODE_KINDS = {
  tree: { resource: 'wood', max: 3, radius: 22 },
  rock: { resource: 'stone', max: 3, radius: 20 },
  bush: { resource: 'berry', max: 4, radius: 18 },
  mushroom: { resource: 'mushroom', max: 3, radius: 14 },
};
const RESOURCE_LABEL = { wood: 'wood', stone: 'stone', berry: 'berries', mushroom: 'mushrooms', meat: 'raw meat', cooked: 'cooked meat' };
const POND = { x: 2050, y: 420, rx: 230, ry: 150 };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function scatterNodes(rng) {
  const nodes = [];
  const placed = [];
  function farEnough(x, y, min) {
    for (const p of placed) if (dist(x, y, p.x, p.y) < min) return false;
    return true;
  }
  function place(kind, count, minGap) {
    let tries = 0;
    while (nodes.filter((n) => n.kind === kind).length < count && tries < count * 40) {
      tries += 1;
      const x = rng.range(90, WORLD.width - 90);
      const y = rng.range(90, WORLD.height - 90);
      // Keep the pond clear and the spawn clearing open.
      if (dist(x, y, POND.x, POND.y) < 300) continue;
      if (dist(x, y, WORLD.width / 2, WORLD.height / 2) < 190) continue;
      if (!farEnough(x, y, minGap)) continue;
      placed.push({ x, y });
      nodes.push({
        kind,
        x,
        y,
        amount: NODE_KINDS[kind].max,
        max: NODE_KINDS[kind].max,
        radius: NODE_KINDS[kind].radius,
        shake: 0,
        regrowIn: 0,
        sway: rng.range(0, Math.PI * 2),
      });
    }
  }
  place('tree', 96, 74);
  place('rock', 38, 90);
  place('bush', 30, 90);
  place('mushroom', 26, 70);
  return nodes;
}

function scatterDecor(rng) {
  const decor = { tufts: [], flowers: [], stones: [], patches: [], fireflies: [], leaves: [], butterflies: [] };
  for (let i = 0; i < 420; i += 1) {
    decor.tufts.push({ x: rng.range(30, WORLD.width - 30), y: rng.range(30, WORLD.height - 30), s: rng.range(0.7, 1.4), ph: rng.range(0, 6.28) });
  }
  for (let i = 0; i < 90; i += 1) {
    decor.flowers.push({ x: rng.range(40, WORLD.width - 40), y: rng.range(40, WORLD.height - 40), hue: rng.pick(['#e8e6f0', '#f2c94c', '#e88ca0', '#f4f4f4']) });
  }
  for (let i = 0; i < 60; i += 1) {
    decor.stones.push({ x: rng.range(40, WORLD.width - 40), y: rng.range(40, WORLD.height - 40), r: rng.range(3, 8) });
  }
  // Soft darker grass patches, so the ground reads as meadow, not flat paint.
  for (let i = 0; i < 70; i += 1) {
    decor.patches.push({ x: rng.range(60, WORLD.width - 60), y: rng.range(60, WORLD.height - 60), rx: rng.range(46, 130), ry: rng.range(26, 70), tone: rng.pick(['#5d8a44', '#6a9a4e', '#557f3e']) });
  }
  // Fireflies that only the night shows, drifting over the clearing.
  for (let i = 0; i < 42; i += 1) {
    decor.fireflies.push({ x: rng.range(60, WORLD.width - 60), y: rng.range(60, WORLD.height - 60), ph: rng.range(0, 6.28), sp: rng.range(0.3, 0.9) });
  }
  // Leaves and pollen drifting on the day wind, so the air itself moves.
  for (let i = 0; i < 46; i += 1) {
    decor.leaves.push({ x: rng.range(30, WORLD.width - 30), y: rng.range(30, WORLD.height - 30), ph: rng.range(0, 6.28), sp: rng.range(6, 22), size: rng.range(2, 4.5), hue: rng.pick(['#c9d67a', '#e8c96a', '#d8e8a0', '#b8c96a']) });
  }
  // Butterflies over the meadow, only by day.
  for (let i = 0; i < 12; i += 1) {
    decor.butterflies.push({ x: rng.range(60, WORLD.width - 60), y: rng.range(60, WORLD.height - 60), ph: rng.range(0, 6.28), sp: rng.range(10, 26), hue: rng.pick(['#f2c94c', '#e8e6f0', '#e88ca0', '#f4a259']) });
  }
  return decor;
}

export function createWorld(rng) {
  const state = {
    time: 0,
    day: 1,
    clock: 0, // seconds into the current day/night cycle
    weather: 'clear',
    rainUntil: -1,
    nextRainAt: 55,
    rainDrops: [],
    player: null,
    inv: { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0, cooked: 0 },
    nodes: [],
    fires: [],
    shelters: [],
    traps: [],
    wolves: [],
    boars: [],
    torchT: 0, // seconds of torch burn left; 0 means no torch lit
    nextBoarAt: 20, // the first boar wanders in partway through day 1
    particles: [],
    floaters: [],
    messages: [],
    decor: null,
    stats: { gathered: 0, built: 0, wolvesDown: 0, boarsDown: 0, eaten: 0, cooked: 0, torchesLit: 0, bandagesUsed: 0 },
    over: false,
    overReason: '',
    nightSpawned: false,
    gatherTarget: null,
    gatherProgress: 0,
  };
  const world = {
    state,
    reset() {
      state.time = 0;
      state.day = 1;
      state.clock = 0;
      state.weather = 'clear';
      state.rainUntil = -1;
      state.nextRainAt = 55;
      state.rainDrops = [];
      state.player = {
        x: WORLD.width / 2,
        y: WORLD.height / 2,
        facing: -Math.PI / 2,
        health: PLAYER.maxHealth,
        hunger: PLAYER.maxHunger,
        attackCd: 0,
        swingT: 0,
        gatherT: 0,
        hurtT: 0,
        moving: false,
      };
      state.inv = { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0, cooked: 0 };
      state.nodes = scatterNodes(rng);
      state.fires = [];
      state.shelters = [];
      state.traps = [];
      state.wolves = [];
      state.boars = [];
      state.torchT = 0;
      state.nextBoarAt = 20;
      state.particles = [];
      state.floaters = [];
      state.messages = [];
      state.decor = scatterDecor(rng);
      state.stats = { gathered: 0, built: 0, wolvesDown: 0, boarsDown: 0, eaten: 0, cooked: 0, torchesLit: 0, bandagesUsed: 0 };
      state.over = false;
      state.overReason = '';
      state.nightSpawned = false;
      state.gatherTarget = null;
      state.gatherProgress = 0;
    },
    isNight() {
      return state.clock >= DAY_LENGTH;
    },
    daylight() {
      // 1 in full day, 0 in deep night, eased through dusk and dawn.
      const t = state.clock;
      if (t < DAY_LENGTH - 12) return 1;
      if (t < DAY_LENGTH) return 1 - (t - (DAY_LENGTH - 12)) / 12;
      if (t < DAY_LENGTH + 10) return 0;
      if (t < CYCLE - 8) return 0;
      return (t - (CYCLE - 8)) / 8;
    },
    clockLabel() {
      // The wood's clock: day starts at 06:00, night falls at 22:00.
      const minutes = Math.floor(((state.clock / CYCLE) * 24 * 60 + 6 * 60) % (24 * 60));
      const h = String(Math.floor(minutes / 60)).padStart(2, '0');
      const m = String(minutes % 60).padStart(2, '0');
      return `${h}:${m}`;
    },
    step(dt, input) {
      return stepWorld(state, dt, input || {});
    },
  };
  world.reset();
  return world;
}

function addMessage(state, text) {
  state.messages.push({ text, life: 3.2 });
  if (state.messages.length > 4) state.messages.shift();
}

function addFloater(state, x, y, text, color) {
  // A little sideways jitter, so two popups born on the same step never sit on each other.
  state.floaters.push({ x: x + (Math.random() - 0.5) * 30, y, text, color: color || '#ffe9a8', life: 1.4 });
}

function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = (speed || 90) * (0.4 + Math.random() * 0.8);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.4, color, size: 2 + Math.random() * 3 });
  }
}

/** A wolf brought down — by axe or by trap — drops its meat and is counted once. */
function wolfDown(state, index) {
  const w = state.wolves[index];
  state.wolves.splice(index, 1);
  state.inv.meat += 1;
  state.stats.wolvesDown += 1;
  burst(state, w.x, w.y, '#8a97a8', 16, 140);
  addFloater(state, w.x, w.y - 30, '+1 raw meat', '#ffd27a');
  addMessage(state, 'Wolf driven off — its meat is yours.');
  return EVENT_WOLF_DOWN;
}

function nearestNode(state, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const d = dist(x, y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

function nearestFire(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const fire of state.fires) {
    const d = dist(x, y, fire.x, fire.y);
    if (d < bestD) {
      bestD = d;
      best = fire;
    }
  }
  return { fire: best, d: bestD };
}

function nearestShelter(state, x, y) {
  let bestD = Infinity;
  for (const s of state.shelters) bestD = Math.min(bestD, dist(x, y, s.x, s.y));
  return bestD;
}

function spawnWolves(state) {
  const bloodMoon = state.day % BLOOD_MOON_EVERY === 0;
  const count = Math.min(WOLF.nightSpawn + (state.day - 1) + (bloodMoon ? BLOOD_MOON_EXTRA_WOLVES : 0), WOLF.maxWolves + BLOOD_MOON_EXTRA_WOLVES);
  const p = state.player;
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const r = 520 + Math.random() * 160;
    const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(angle) * r));
    const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(angle) * r));
    state.wolves.push({ x, y, hp: WOLF.hp, radius: WOLF.radius, speed: WOLF.speed * (bloodMoon ? BLOOD_MOON_SPEED_MULT : 1), biteCd: 0, trapCd: 0, growlT: Math.random() * 2, hurtT: 0, phase: Math.random() * 6.28 });
  }
  addMessage(state, bloodMoon ? `Blood moon — night ${state.day}: ${count} wolves prowl the wood…` : `Night ${state.day}: ${count} wolves prowl the wood…`);
}

/** The day's own threat: a bramble boar wanders in from the treeline. */
function spawnBoars(state, count) {
  const p = state.player;
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const r = 480 + Math.random() * 180;
    const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(angle) * r));
    const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(angle) * r));
    state.boars.push({ x, y, hp: BOAR.hp, radius: BOAR.radius, biteCd: 0, trapCd: 0, hurtT: 0, charging: false, recoverT: 0, phase: Math.random() * 6.28, wx: Math.random() * Math.PI * 2 });
  }
  if (count === 1) addMessage(state, 'A bramble boar snuffles out of the thicket…');
  else addMessage(state, `${count} bramble boars wander in from the treeline…`);
}

/** A boar brought down — by axe or by trap — drops two raw meat and is counted once. */
function boarDown(state, index) {
  const b = state.boars[index];
  state.boars.splice(index, 1);
  state.inv.meat += 2;
  state.stats.boarsDown += 1;
  burst(state, b.x, b.y, '#8a6a4a', 16, 140);
  addFloater(state, b.x, b.y - 30, '+2 raw meat', '#ffd27a');
  addMessage(state, 'Boar brought down — its meat is yours. Cook it at the fire.');
  return EVENT_WOLF_DOWN;
}

/** The one thing the wanderer should be doing next, for the HUD's goal line. */
export function currentObjective(state) {
  if (state.fires.length === 0) return 'Build a campfire — press 1';
  if (state.shelters.length === 0) return 'Build a shelter — press 2';
  if (state.stats.wolvesDown + state.stats.boarsDown < 1) return 'Drive off a wolf or a boar';
  if (state.day < BLOOD_MOON_EVERY) return `Survive to Day ${BLOOD_MOON_EVERY} — the blood moon rises`;
  return 'Survive — every dawn counts';
}

function stepWorld(state, dt, input) {
  const p = state.player;
  if (state.over) return EVENT_NONE;
  let events = EVENT_NONE;

  state.time += dt;
  const wasNight = state.clock >= DAY_LENGTH;
  state.clock += dt;
  if (state.clock >= CYCLE) {
    state.clock -= CYCLE;
    state.day += 1;
    state.nightSpawned = false;
    state.nextBoarAt = state.time + 15;
    events |= EVENT_DAY;
  }
  const night = state.clock >= DAY_LENGTH;
  if (night && !wasNight && !state.nightSpawned) {
    state.nightSpawned = true;
    // The boars retreat into the thicket as the wolves come out.
    if (state.boars.length > 0) state.boars = [];
    spawnWolves(state);
    events |= EVENT_NIGHT;
  }
  // Boars wander in during the day, a few at a time, never more than the cap.
  if (!night && state.time >= state.nextBoarAt && state.boars.length < BOAR.maxBoars) {
    const batch = Math.min(1 + Math.floor((state.day - 1) / 2), BOAR.maxBoars - state.boars.length);
    spawnBoars(state, batch);
    state.nextBoarAt = state.time + 45 + Math.random() * 30;
  }
  // A lit torch burns down; when it dies the dark closes back in.
  if (state.torchT > 0) {
    state.torchT -= dt;
    if (state.torchT <= 0) {
      state.torchT = 0;
      addMessage(state, 'The torch gutters out — the dark closes in.');
    }
  }

  // Weather: a rain shower may roll in during the day, then pass.
  if (state.weather === 'clear' && state.time >= state.nextRainAt && !night) {
    state.weather = 'rain';
    state.rainUntil = state.time + 22 + Math.random() * 18;
    addMessage(state, 'Rain rolls in — hunger drains faster. Keep a fire lit.');
  } else if (state.weather === 'rain' && state.time >= state.rainUntil) {
    state.weather = 'clear';
    state.nextRainAt = state.time + 50 + Math.random() * 60;
  }
  if (state.weather === 'rain') {
    for (let i = 0; i < 3; i += 1) {
      state.rainDrops.push({ x: p.x + (Math.random() - 0.5) * 1400, y: p.y - 500 + Math.random() * 120, vy: 640 + Math.random() * 220, life: 1.2 });
    }
  }
  for (let i = state.rainDrops.length - 1; i >= 0; i -= 1) {
    const d = state.rainDrops[i];
    d.y += d.vy * dt;
    d.life -= dt;
    if (d.life <= 0 || d.y > p.y + 520) state.rainDrops.splice(i, 1);
  }

  // Hunger drains; an empty belly eats health instead.
  const drain = HUNGER_DRAIN * (state.weather === 'rain' ? RAIN_HUNGER_MULT : 1);
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) {
    p.health -= STARVE_DAMAGE * dt;
    if (Math.random() < dt * 0.5) addFloater(state, p.x, p.y - 30, 'starving…', '#ff9a7a');
  }
  // Warmth and shelter slowly mend the wanderer.
  const fireNear = nearestFire(state, p.x, p.y);
  const shelterNear = nearestShelter(state, p.x, p.y);
  if (fireNear.d < FIRE_RADIUS + 40) p.health = Math.min(PLAYER.maxHealth, p.health + FIRE_HEAL * dt);
  if (shelterNear < 90) p.health = Math.min(PLAYER.maxHealth, p.health + SHELTER_HEAL * dt);

  // ---- movement, with a slide around trees, rocks and the pond's edge ----
  let mx = input.mx || 0;
  let my = input.my || 0;
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  p.moving = len > 0.05;
  if (p.moving) p.facing = Math.atan2(my, mx);
  let nx = p.x + mx * PLAYER.speed * dt;
  let ny = p.y + my * PLAYER.speed * dt;
  for (const node of state.nodes) {
    const d = dist(nx, ny, node.x, node.y);
    const min = node.radius * 0.7 + PLAYER.radius * 0.7;
    if (d < min && d > 0.01) {
      nx = node.x + ((nx - node.x) / d) * min;
      ny = node.y + ((ny - node.y) / d) * min;
    }
  }
  for (const fire of state.fires) {
    const d = dist(nx, ny, fire.x, fire.y);
    if (d < 26 && d > 0.01) {
      nx = fire.x + ((nx - fire.x) / d) * 26;
      ny = fire.y + ((ny - fire.y) / d) * 26;
    }
  }
  // The pond is wadeable at its rim but deep in the middle: push out of the centre.
  const pondD = Math.hypot((nx - POND.x) / POND.rx, (ny - POND.y) / POND.ry);
  if (pondD < 0.55) {
    const push = 0.55 / Math.max(pondD, 0.01);
    nx = POND.x + (nx - POND.x) * push;
    ny = POND.y + (ny - POND.y) * push;
  }
  p.x = Math.max(30, Math.min(WORLD.width - 30, nx));
  p.y = Math.max(30, Math.min(WORLD.height - 30, ny));
  if (input.aim !== undefined) p.facing = input.aim;

  // ---- gathering: hold E beside a tree, rock or berry bush ----
  const target = nearestNode(state, p.x, p.y, PLAYER.gatherRange + 30);
  state.gatherTarget = target;
  if (input.gather && target) {
    p.gatherT += dt;
    target.shake = 0.35;
    state.gatherProgress = (p.gatherT * PLAYER.gatherRate) % 1;
    if (p.gatherT * PLAYER.gatherRate >= 1) {
      p.gatherT = 0;
      const res = NODE_KINDS[target.kind].resource;
      target.amount -= 1;
      state.inv[res] += 1;
      state.stats.gathered += 1;
      burst(state, target.x, target.y - 10, res === 'wood' ? '#c98f4e' : res === 'stone' ? '#b9bec7' : res === 'mushroom' ? '#f2c94c' : '#e86a7a', 6, 70);
      addFloater(state, target.x, target.y - 34, `+1 ${RESOURCE_LABEL[res]}`, '#ffe9a8');
      events |= EVENT_CHOP;
      if (target.amount <= 0) {
        target.regrowIn = 90;
        addMessage(state, target.kind === 'tree' ? 'The pine is felled — it will regrow.' : target.kind === 'rock' ? 'The rock is picked clean.' : target.kind === 'mushroom' ? 'The mushrooms are picked — more will sprout.' : 'The bush is picked bare — berries return in time.');
      }
    }
  } else {
    p.gatherT = 0;
    state.gatherProgress = 0;
  }
  for (const node of state.nodes) {
    if (node.shake > 0) node.shake -= dt;
    if (node.amount <= 0 && node.regrowIn > 0) {
      node.regrowIn -= dt;
      if (node.regrowIn <= 0) node.amount = node.max;
    }
  }

  // ---- building: a campfire to hold the night off, a shelter to mend wounds ----
  // The structure goes in front of the wanderer, or around them in eighths of a turn —
  // the first free spot, so a fire never blocks the shelter beside it and a nearby
  // tree never blocks both.
  function findBuildSpot(distAhead, minGap) {
    const angles = [];
    for (let k = 0; k < 8; k += 1) angles.push(p.facing + (k * Math.PI) / 4);
    for (const a of angles) {
      const bx = p.x + Math.cos(a) * distAhead;
      const by = p.y + Math.sin(a) * distAhead;
      if (bx < 60 || bx > WORLD.width - 60 || by < 60 || by > WORLD.height - 60) continue;
      const clash = state.fires.some((f) => dist(bx, by, f.x, f.y) < minGap)
        || state.shelters.some((s) => dist(bx, by, s.x, s.y) < minGap)
        || state.traps.some((t) => dist(bx, by, t.x, t.y) < minGap)
        || state.nodes.some((n) => dist(bx, by, n.x, n.y) < n.radius + 12);
      if (!clash) return { x: bx, y: by };
    }
    return null;
  }
  function tryBuild(kind, cost, distAhead, place) {
    if (state.inv.wood < cost.wood || state.inv.stone < cost.stone) {
      addMessage(state, `Need ${cost.wood} wood and ${cost.stone} stone for a ${kind}.`);
      return;
    }
    const spot = findBuildSpot(distAhead, 64);
    if (!spot) {
      addMessage(state, 'No room here — step into the open and try again.');
      return;
    }
    state.inv.wood -= cost.wood;
    state.inv.stone -= cost.stone;
    place(spot.x, spot.y);
    state.stats.built += 1;
    events |= EVENT_BUILD;
    burst(state, spot.x, spot.y, '#ffb347', 14, 120);
  }
  if (input.buildFire) {
    tryBuild('campfire', COSTS.campfire, 52, (x, y) => {
      state.fires.push({ x, y, flicker: Math.random() * 6.28 });
      addMessage(state, 'Campfire built — its light keeps the wolves back.');
    });
  }
  if (input.buildShelter) {
    tryBuild('shelter', COSTS.shelter, 66, (x, y) => {
      state.shelters.push({ x, y });
      addMessage(state, 'Shelter built — rest beside it to heal.');
    });
  }
  if (input.buildTrap) {
    tryBuild('spike trap', COSTS.trap, 58, (x, y) => {
      state.traps.push({ x, y });
      addMessage(state, 'Spike trap set — wolves that cross it will bleed.');
    });
  }
  // ---- the torch: wood and mushroom pitch, a light to carry into the dark ----
  if (input.craftTorch) {
    if (state.inv.wood < TORCH.cost.wood || state.inv.mushroom < TORCH.cost.mushroom) {
      addMessage(state, `A torch needs ${TORCH.cost.wood} wood and ${TORCH.cost.mushroom} mushroom.`);
    } else {
      state.inv.wood -= TORCH.cost.wood;
      state.inv.mushroom -= TORCH.cost.mushroom;
      const wasLit = state.torchT > 0;
      state.torchT = Math.min(TORCH.maxBurn, state.torchT + TORCH.burnSeconds);
      state.stats.torchesLit += 1;
      events |= EVENT_BUILD;
      burst(state, p.x, p.y - 10, '#ffb347', 10, 100);
      addMessage(state, wasLit ? 'Torch fed — it burns brighter.' : 'Torch lit — its light holds the wolves back.');
    }
  }

  // ---- the poultice: mushrooms and berries bound into a bandage, spent to mend ----
  // Food becomes medicine: the trade is a meal's worth of berries against a
  // quarter of the wanderer's health, and it only helps while still alive.
  if (input.craftBandage) {
    if (state.inv.mushroom < BANDAGE.cost.mushroom || state.inv.berry < BANDAGE.cost.berry) {
      addMessage(state, `A poultice needs ${BANDAGE.cost.mushroom} mushrooms and ${BANDAGE.cost.berry} berry.`);
    } else if (p.health >= PLAYER.maxHealth) {
      addMessage(state, 'Already hale — save the poultice for a wound.');
    } else {
      state.inv.mushroom -= BANDAGE.cost.mushroom;
      state.inv.berry -= BANDAGE.cost.berry;
      p.health = Math.min(PLAYER.maxHealth, p.health + BANDAGE.heal);
      state.stats.bandagesUsed += 1;
      events |= EVENT_EAT;
      burst(state, p.x, p.y - 10, '#9ed08a', 10, 100);
      addFloater(state, p.x, p.y - 30, `+${BANDAGE.heal} health`, '#b8e8a0');
      addMessage(state, 'Poultice bound — the wound closes a little.');
    }
  }

  // ---- eating and cooking: berries now, meat cooked at the fire ----
  if (input.eatBerry) {
    if (state.inv.berry > 0) {
      state.inv.berry -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berryHunger);
      state.stats.eaten += 1;
      addFloater(state, p.x, p.y - 30, `+${FOOD.berryHunger} hunger`, '#ffb3c0');
      events |= EVENT_EAT;
    } else addMessage(state, 'No berries — gather some from a bush.');
  }
  if (input.eatMushroom) {
    if (state.inv.mushroom > 0) {
      state.inv.mushroom -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.mushroomHunger);
      state.stats.eaten += 1;
      addFloater(state, p.x, p.y - 30, `+${FOOD.mushroomHunger} hunger`, '#f2c94c');
      events |= EVENT_EAT;
    } else addMessage(state, 'No mushrooms — look for them in the shade of the pines.');
  }
  if (input.eatCooked) {
    if (state.inv.cooked > 0) {
      state.inv.cooked -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.cookedMeatHunger);
      p.health = Math.min(PLAYER.maxHealth, p.health + FOOD.cookedMeatHealth);
      state.stats.eaten += 1;
      addFloater(state, p.x, p.y - 30, `+${FOOD.cookedMeatHunger} hunger`, '#ffd27a');
      events |= EVENT_EAT;
    } else addMessage(state, 'No cooked meat — cook raw meat at a campfire.');
  }
  if (input.cook) {
    if (fireNear.d < FIRE_RADIUS + 40 && state.inv.meat > 0) {
      state.inv.meat -= 1;
      state.inv.cooked += 1;
      state.stats.cooked += 1;
      addFloater(state, p.x, p.y - 30, 'cooked +1 meat', '#ffd27a');
      events |= EVENT_COOK;
    } else if (state.inv.meat <= 0) addMessage(state, 'No raw meat — wolves drop it.');
    else addMessage(state, 'Stand by a campfire to cook.');
  }

  // ---- the axe: swing toward the mouse, bite what it finds ----
  if (p.attackCd > 0) p.attackCd -= dt;
  if (p.swingT > 0) p.swingT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (input.attack && p.attackCd <= 0) {
    p.attackCd = PLAYER.attackCooldown;
    p.swingT = 0.22;
    events |= EVENT_SWING;
    // One swing can bite a wolf or a boar: the same arc, the same axe.
    function swingAt(list, down) {
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const w = list[i];
        const d = dist(p.x, p.y, w.x, w.y);
        if (d > PLAYER.attackRange + w.radius) continue;
        const ang = Math.atan2(w.y - p.y, w.x - p.x);
        let diff = Math.abs(ang - p.facing);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff > PLAYER.attackArc / 2 + 0.25) continue;
        w.hp -= PLAYER.attackDamage;
        w.hurtT = 0.3;
        const kb = 130;
        w.x += Math.cos(ang) * kb * dt * 8;
        w.y += Math.sin(ang) * kb * dt * 8;
        burst(state, w.x, w.y, '#c94f43', 8, 110);
        addFloater(state, w.x, w.y - 24, 'hit!', '#ffb3a0');
        if (w.hp <= 0) events |= down(state, i);
      }
    }
    swingAt(state.wolves, wolfDown);
    swingAt(state.boars, boarDown);
  }

  // ---- wolves: they circle the firelight, then rush the wanderer ----
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const w = state.wolves[i];
    if (w.biteCd > 0) w.biteCd -= dt;
    if (w.trapCd > 0) w.trapCd -= dt;
    if (w.hurtT > 0) w.hurtT -= dt;
    w.phase += dt;
    // A spike trap cuts any beast that crosses it — wolf or boar alike.
    if (w.trapCd <= 0) {
      for (const t of state.traps) {
        if (dist(w.x, w.y, t.x, t.y) < TRAP.radius + WOLF.radius * 0.6) {
          w.hp -= TRAP.damage;
          w.hurtT = 0.3;
          w.trapCd = WOLF.trapCooldown;
          burst(state, w.x, w.y, '#c94f43', 8, 110);
          addFloater(state, w.x, w.y - 24, 'trap!', '#ffb3a0');
          if (w.hp <= 0) events |= wolfDown(state, i);
          break;
        }
      }
      if (w.hp <= 0) continue;
    }
    const d = dist(w.x, w.y, p.x, p.y);
    const fire = nearestFire(state, w.x, w.y);
    let ax = 0;
    let ay = 0;
    if (fire.d < WOLF.fireKeepAway && fire.fire) {
      // The fire's glow holds them: pace around it, snarling.
      const fa = Math.atan2(w.y - fire.fire.y, w.x - fire.fire.x);
      const want = WOLF.fireKeepAway + 30;
      const radial = fire.d < want ? 1 : -0.4;
      ax = Math.cos(fa) * radial + Math.cos(fa + Math.PI / 2) * 0.5;
      ay = Math.sin(fa) * radial + Math.sin(fa + Math.PI / 2) * 0.5;
      if (w.growlT <= 0) {
        w.growlT = 3 + Math.random() * 3;
        addFloater(state, w.x, w.y - 26, 'grrr…', '#c9cedb');
      } else w.growlT -= dt;
    } else if (state.torchT > 0 && d < TORCH.keepAway) {
      // A lit torch holds them off the same way a fire does, at arm's length.
      const ta = Math.atan2(w.y - p.y, w.x - p.x);
      const radial = d < TORCH.keepAway + 20 ? 1 : -0.4;
      ax = Math.cos(ta) * radial + Math.cos(ta + Math.PI / 2) * 0.5;
      ay = Math.sin(ta) * radial + Math.sin(ta + Math.PI / 2) * 0.5;
      if (w.growlT <= 0) {
        w.growlT = 3 + Math.random() * 3;
        addFloater(state, w.x, w.y - 26, 'grrr…', '#c9cedb');
      } else w.growlT -= dt;
    } else if (d > 26) {
      const a = Math.atan2(p.y - w.y, p.x - w.x);
      ax = Math.cos(a);
      ay = Math.sin(a);
    }
    const wl = Math.hypot(ax, ay) || 1;
    w.x += (ax / wl) * w.speed * dt;
    w.y += (ay / wl) * w.speed * dt;
    w.x = Math.max(30, Math.min(WORLD.width - 30, w.x));
    w.y = Math.max(30, Math.min(WORLD.height - 30, w.y));
    if (d < 34 && w.biteCd <= 0) {
      w.biteCd = WOLF.biteCooldown;
      p.health -= WOLF.damage;
      p.hurtT = 0.4;
      burst(state, p.x, p.y, '#c94f43', 10, 120);
      addFloater(state, p.x, p.y - 30, `-${WOLF.damage}`, '#ff8a7a');
      events |= EVENT_HIT;
    }
  }

  // ---- boars: they amble, snuffle, and charge when the wanderer comes close ----
  for (let i = state.boars.length - 1; i >= 0; i -= 1) {
    const b = state.boars[i];
    if (b.biteCd > 0) b.biteCd -= dt;
    if (b.trapCd > 0) b.trapCd -= dt;
    if (b.hurtT > 0) b.hurtT -= dt;
    b.phase += dt;
    if (b.trapCd <= 0) {
      for (const t of state.traps) {
        if (dist(b.x, b.y, t.x, t.y) < TRAP.radius + BOAR.radius * 0.6) {
          b.hp -= TRAP.damage;
          b.hurtT = 0.3;
          b.trapCd = WOLF.trapCooldown;
          burst(state, b.x, b.y, '#c94f43', 8, 110);
          addFloater(state, b.x, b.y - 24, 'trap!', '#ffb3a0');
          if (b.hp <= 0) events |= boarDown(state, i);
          break;
        }
      }
      if (b.hp <= 0) continue;
    }
    const d = dist(b.x, b.y, p.x, p.y);
    const wasCharging = b.charging;
    b.charging = d < BOAR.chargeRange;
    if (b.charging && !wasCharging) {
      addFloater(state, b.x, b.y - 30, 'snort!', '#d8c9a8');
      events |= EVENT_BOAR_CHARGE;
    }
    let bx = 0;
    let by = 0;
    if (b.recoverT > 0) {
      // After a bite the boar shakes its head and steadies itself: the wanderer's
      // window to swing back. It does not move while it recovers.
      b.recoverT -= dt;
    } else if (b.charging && d > 40) {
      // It charges until it is on the wanderer, then stands its ground to bite.
      const a = Math.atan2(p.y - b.y, p.x - b.x);
      bx = Math.cos(a);
      by = Math.sin(a);
      b.x += bx * BOAR.chargeSpeed * dt;
      b.y += by * BOAR.chargeSpeed * dt;
    } else if (!b.charging) {
      // Amble — but always downwind of the wanderer: the boar smells the camp
      // and drifts toward it, so it always closes in and eventually charges.
      const toPlayer = Math.atan2(p.y - b.y, p.x - b.x);
      let diff = toPlayer - b.wx;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      b.wx += diff * dt * 0.9 + (Math.random() - 0.5) * 0.4 * dt;
      b.x += Math.cos(b.wx) * BOAR.speed * 0.5 * dt;
      b.y += Math.sin(b.wx) * BOAR.speed * 0.5 * dt;
    }
    b.x = Math.max(30, Math.min(WORLD.width - 30, b.x));
    b.y = Math.max(30, Math.min(WORLD.height - 30, b.y));
    if (d < 38 && b.biteCd <= 0) {
      b.biteCd = BOAR.biteCooldown;
      b.recoverT = 0.9;
      p.health -= BOAR.damage;
      p.hurtT = 0.4;
      // The charge shoves the wanderer back a step.
      const ka = Math.atan2(p.y - b.y, p.x - b.x);
      p.x = Math.max(30, Math.min(WORLD.width - 30, p.x + Math.cos(ka) * 26));
      p.y = Math.max(30, Math.min(WORLD.height - 30, p.y + Math.sin(ka) * 26));
      burst(state, p.x, p.y, '#c94f43', 10, 120);
      addFloater(state, p.x, p.y - 30, `-${BOAR.damage}`, '#ff8a7a');
      events |= EVENT_HIT;
    }
  }
  // Dawn scatters the pack: the wolves slip back into the trees.
  if (!night && state.wolves.length > 0 && state.clock > 4) {
    state.wolves = [];
    addMessage(state, 'Dawn breaks — the wolves melt away.');
  }

  // ---- particles, floaters, messages ----
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.y -= 26 * dt;
    f.life -= dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  for (let i = state.messages.length - 1; i >= 0; i -= 1) {
    state.messages[i].life -= dt;
    if (state.messages[i].life <= 0) state.messages.splice(i, 1);
  }

  if (p.health <= 0) {
    p.health = 0;
    state.over = true;
    state.overReason = p.hunger <= 0 ? 'Hunger took the wanderer in the end.' : 'The wolves of the Hollow Wood took the wanderer.';
    events |= EVENT_OVER;
  }
  return events;
}

export { BEST_KEY, POND, RESOURCE_LABEL };
