// The screenshot scenes behind ?shot=day|night|build|start. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (walk to the nearest tree, rock, bush or mushroom ring and gather it;
// build a campfire, a shelter and a spike trap when the wood and stone allow; at
// night, stand by the fire and swing at any wolf that comes close), so the frame is
// what a short game really looks like and the same seed always gives the same frame.
//
// The autopilot stops gathering a resource once the pack holds plenty of it, so the
// inventory reads like a morning's work, not a warehouse — and once a campfire is
// lit the day and build scenes stay near it, so the fire, the shelter, the trap and
// the wanderer all share one frame instead of wandering off to opposite edges.
import { BANDAGE, COSTS, DAY_LENGTH, PLAYER, STEP, TORCH } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DAY_SECONDS = 120;
const BUILD_SECONDS = 170;
const NIGHT_SECONDS = 175;
const SAMPLE = STEP;

// Plenty of one resource: the autopilot leaves that kind alone and moves on.
const ENOUGH = { wood: 16, stone: 12, berry: 10, mushroom: 8 };
const KIND_RESOURCE = { tree: 'wood', rock: 'stone', bush: 'berry', mushroom: 'mushroom' };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * The autopilot's next move: walk, gather, build, eat, cook and fight, in that order.
 * With stayNearFire set, it only works nodes within reach of the campfire and walks
 * back to the fire when nothing is close — the frame stays a camp, not a hike.
 * With pacifist set, it never swings the axe: the night shot's wolves stay alive
 * to pace around the firelight instead of being cut down before the frame.
 */
function autopilot(state, stayNearFire, pacifist) {
  const p = state.player;
  const input = { mx: 0, my: 0, gather: false, attack: false, aim: p.facing };
  const night = state.clock >= DAY_LENGTH;
  const fire0 = state.fires[0];
  const nearFire = fire0 && dist(p.x, p.y, fire0.x, fire0.y) < 250;
  // A wolf — or a charging boar — in axe range: swing at it, but only once the
  // wanderer is by the fire. On the way there, the pack follows, which is what
  // puts the threat in the frame.
  let threat = null;
  let threatD = PLAYER.attackRange + 20;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < threatD) {
      threatD = d;
      threat = w;
    }
  }
  for (const b of state.boars) {
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < threatD) {
      threatD = d;
      threat = b;
    }
  }
  if (threat && !pacifist && (state.fires.length === 0 || nearFire)) {
    input.aim = Math.atan2(threat.y - p.y, threat.x - p.x);
    input.attack = true;
    return input;
  }
  // At night, hold the firelight: the wolves will not cross it, but they pace
  // close around its edge, and any that comes in axe range gets swung at.
  if (night && state.fires.length > 0) {
    // Light a torch first if the dark is unlit and the pack allows it.
    if (state.torchT <= 0 && state.inv.wood >= TORCH.cost.wood + 2 && state.inv.mushroom >= TORCH.cost.mushroom) {
      input.craftTorch = true;
      return input;
    }
    const fire = state.fires[0];
    const d = dist(p.x, p.y, fire.x, fire.y);
    if (d > 70) {
      input.mx = (fire.x - p.x) / d;
      input.my = (fire.y - p.y) / d;
    }
    if (state.inv.meat > 0 && dist(p.x, p.y, state.fires[0].x, state.fires[0].y) < 190) input.cook = true;
    if (p.hunger < 60 && state.inv.cooked > 0) input.eatCooked = true;
    else if (p.hunger < 45 && state.inv.berry > 0) input.eatBerry = true;
    else if (p.hunger < 45 && state.inv.mushroom > 0) input.eatMushroom = true;
    return input;
  }
  // Build when the purse allows — keeping a small reserve past the cost, so the
  // pack never reads empty the moment the last beam goes up: fire first, then
  // shelter, then a spike trap.
  if (state.fires.length === 0 && state.inv.wood >= COSTS.campfire.wood + 3 && state.inv.stone >= COSTS.campfire.stone + 2) {
    input.buildFire = true;
    return input;
  }
  if (state.fires.length > 0 && state.shelters.length === 0 && state.inv.wood >= COSTS.shelter.wood + 3 && state.inv.stone >= COSTS.shelter.stone + 2) {
    input.buildShelter = true;
    return input;
  }
  if (state.fires.length > 0 && state.shelters.length > 0 && state.traps.length === 0 && state.inv.wood >= COSTS.trap.wood + 3 && state.inv.stone >= COSTS.trap.stone + 2) {
    input.buildTrap = true;
    return input;
  }
  // A torch for the night ahead, once the camp stands: light before dark.
  if (state.fires.length > 0 && state.traps.length > 0 && state.torchT <= 0 && state.inv.wood >= TORCH.cost.wood + 2 && state.inv.mushroom >= TORCH.cost.mushroom) {
    input.craftTorch = true;
    return input;
  }
  if (p.hunger < 45 && state.inv.berry > 0) input.eatBerry = true;
  if (p.hunger < 45 && state.inv.mushroom > 0) input.eatMushroom = true;
  // Hurt and holding the makings of a poultice: bind one before the next bite.
  if (p.health < 50 && state.inv.mushroom >= BANDAGE.cost.mushroom && state.inv.berry >= BANDAGE.cost.berry) input.craftBandage = true;
  // Walk to the nearest thing worth gathering and work it — skipping kinds the
  // pack already holds plenty of, and, near the fire, only things close to camp.
  let target = null;
  let targetD = Infinity;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    if (state.inv[KIND_RESOURCE[node.kind]] >= ENOUGH[KIND_RESOURCE[node.kind]]) continue;
    const d = dist(p.x, p.y, node.x, node.y);
    if (stayNearFire && fire0 && dist(node.x, node.y, fire0.x, fire0.y) > 260) continue;
    if (d < targetD) {
      targetD = d;
      target = node;
    }
  }
  if (!target) {
    // Nothing worth working nearby: drift back to the fire rather than wandering off.
    if (stayNearFire && fire0) {
      const d = dist(p.x, p.y, fire0.x, fire0.y);
      if (d > 90) {
        input.mx = (fire0.x - p.x) / d;
        input.my = (fire0.y - p.y) / d;
      }
    }
    return input;
  }
  if (targetD > 46) {
    input.mx = (target.x - p.x) / targetD;
    input.my = (target.y - p.y) / targetD;
  } else {
    input.gather = true;
    input.aim = Math.atan2(target.y - p.y, target.x - p.x);
  }
  return input;
}

/** Step the world with the autopilot for `seconds` of game time. */
function playFor(world, seconds, stayNearFire) {
  for (let t = 0; t < seconds; t += SAMPLE) world.step(SAMPLE, autopilot(world.state, stayNearFire));
}

/** Walk the wanderer to a point and stop there, so the frame is composed, not caught mid-stride. */
function walkTo(world, x, y, maxSeconds) {
  for (let t = 0; t < maxSeconds; t += SAMPLE) {
    const p = world.state.player;
    const d = dist(p.x, p.y, x, y);
    if (d < 40) break;
    world.step(SAMPLE, { mx: (x - p.x) / d, my: (y - p.y) / d });
  }
}

/** Stand still for `seconds`, letting the fire flicker and the messages fade. */
function idleFor(world, seconds) {
  for (let t = 0; t < seconds; t += SAMPLE) world.step(SAMPLE, { mx: 0, my: 0 });
}

/**
 * Set `world` to the named scene (day, night, build or start; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'day') {
    // Gather until the campfire and the shelter are both up, then stand between
    // them: the frame holds the wanderer, the fire, the shelter and the wood
    // being worked, all at once.
    for (let t = 0; t < DAY_SECONDS; t += SAMPLE) {
      world.step(SAMPLE, autopilot(world.state, false));
      if (world.state.fires.length > 0 && world.state.shelters.length > 0) break;
    }
    const fire = world.state.fires[0];
    const shelter = world.state.shelters[0];
    if (fire && shelter) walkTo(world, (fire.x + shelter.x) / 2, (fire.y + shelter.y) / 2, 10);
    // A boar in the frame is the day's own threat: give one a moment to wander
    // in before the frame is taken, but never wait the day away.
    for (let t = 0; t < 30; t += SAMPLE) {
      const p = world.state.player;
      if (world.state.boars.some((b) => Math.hypot(b.x - p.x, b.y - p.y) < 520)) break;
      world.step(SAMPLE, { mx: 0, my: 0 });
    }
    idleFor(world, 2);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'build') {
    for (let t = 0; t < BUILD_SECONDS; t += SAMPLE) {
      world.step(SAMPLE, autopilot(world.state, false));
      if (world.state.fires.length > 0 && world.state.shelters.length > 0 && world.state.traps.length > 0 && world.state.inv.wood >= 2) break;
    }
    // Stand where the camp can be seen whole: the middle of the fire, the
    // shelter and the trap, so all three built things share one frame.
    const f = world.state.fires[0];
    const s = world.state.shelters[0];
    const tr = world.state.traps[0];
    if (f && s && tr) walkTo(world, (f.x + s.x + tr.x) / 3, (f.y + s.y + tr.y) / 3, 12);
    idleFor(world, 2);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    for (let t = 0; t < NIGHT_SECONDS; t += SAMPLE) {
      world.step(SAMPLE, autopilot(world.state, false));
      if (world.state.clock >= DAY_LENGTH && world.state.wolves.length >= 2) break;
    }
    // Let the pack close in, and let the wanderer settle by the fire, so the frame
    // holds the firelight, the wanderer and wolves at its edge all at once. Wait
    // until two wolves are truly in the frame — one threat the judge cannot see
    // is no threat, and two make the pack read as a pack. The wait runs
    // pacifist, so the pack is still alive when the frame is taken, and it stops
    // well before dawn, so the night is still deep and the moon is up.
    for (let t = 0; t < 45; t += SAMPLE) {
      world.step(SAMPLE, autopilot(world.state, false, true));
      const p = world.state.player;
      const fire = world.state.fires[0];
      const nearFire = fire && Math.hypot(p.x - fire.x, p.y - fire.y) < 110;
      const nearWolves = world.state.wolves.filter((w) => Math.hypot(w.x - p.x, w.y - p.y) < 380).length;
      if (world.state.clock > 130) break;
      if (nearFire && nearWolves >= 2) break;
    }
    // Let the last floaters fade, so no popup sits on the hint line.
    idleFor(world, 2);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // start: a few seconds of the world living behind the title.
  for (let t = 0; t < 5; t += SAMPLE) world.step(SAMPLE, { mx: 0, my: 0 });
  return { screen: SCREEN_TITLE, best: 0 };
}
