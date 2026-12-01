// The screenshot scenes behind ?shot=day|night|build|start. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (walk to the nearest tree, rock or bush and gather it; build a campfire
// and a shelter when the wood and stone allow; at night, stand by the fire and swing
// at any wolf that comes close), so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { COSTS, DAY_LENGTH, PLAYER, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DAY_SECONDS = 42;
const BUILD_SECONDS = 150;
const NIGHT_SECONDS = 175;
const SAMPLE = STEP;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The autopilot's next move: walk, gather, build, eat, cook and fight, in that order. */
function autopilot(state) {
  const p = state.player;
  const input = { mx: 0, my: 0, gather: false, attack: false, aim: p.facing };
  const night = state.clock >= DAY_LENGTH;
  // A wolf in axe range: swing at it — but only once the wanderer is by the fire.
  // On the way there, the pack follows, which is what puts the threat in the frame.
  const fire0 = state.fires[0];
  const nearFire = fire0 && dist(p.x, p.y, fire0.x, fire0.y) < 250;
  let threat = null;
  let threatD = PLAYER.attackRange + 20;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < threatD) {
      threatD = d;
      threat = w;
    }
  }
  if (threat && (state.fires.length === 0 || nearFire)) {
    input.aim = Math.atan2(threat.y - p.y, threat.x - p.x);
    input.attack = true;
    return input;
  }
  // At night, hold the firelight: the wolves will not cross it, but they pace
  // close around its edge, and any that comes in axe range gets swung at.
  if (night && state.fires.length > 0) {
    const fire = state.fires[0];
    const d = dist(p.x, p.y, fire.x, fire.y);
    if (d > 70) {
      input.mx = (fire.x - p.x) / d;
      input.my = (fire.y - p.y) / d;
    }
    if (state.inv.meat > 0 && state.fires.length > 0 && dist(p.x, p.y, state.fires[0].x, state.fires[0].y) < 190) input.cook = true;
    if (p.hunger < 60 && state.inv.cooked > 0) input.eatCooked = true;
    else if (p.hunger < 45 && state.inv.berry > 0) input.eatBerry = true;
    return input;
  }
  // Build when the purse allows: fire first, then shelter.
  if (state.fires.length === 0 && state.inv.wood >= COSTS.campfire.wood && state.inv.stone >= COSTS.campfire.stone) {
    input.buildFire = true;
    return input;
  }
  if (state.fires.length > 0 && state.shelters.length === 0 && state.inv.wood >= COSTS.shelter.wood && state.inv.stone >= COSTS.shelter.stone) {
    input.buildShelter = true;
    return input;
  }
  if (p.hunger < 45 && state.inv.berry > 0) input.eatBerry = true;
  // Walk to the nearest thing worth gathering and work it.
  let target = null;
  let targetD = Infinity;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const d = dist(p.x, p.y, node.x, node.y);
    if (d < targetD) {
      targetD = d;
      target = node;
    }
  }
  if (!target) return input;
  if (targetD > 46) {
    input.mx = (target.x - p.x) / targetD;
    input.my = (target.y - p.y) / targetD;
  } else {
    input.gather = true;
    input.aim = Math.atan2(target.y - p.y, target.x - p.x);
  }
  return input;
}

/**
 * Set `world` to the named scene (day, night, build or start; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'day') {
    for (let t = 0; t < DAY_SECONDS; t += SAMPLE) {
      world.step(SAMPLE, autopilot(world.state));
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'build') {
    for (let t = 0; t < BUILD_SECONDS; t += SAMPLE) {
      world.step(SAMPLE, autopilot(world.state));
      if (world.state.fires.length > 0 && world.state.shelters.length > 0 && world.state.inv.wood >= 2) break;
    }
    // Step a little further so the wanderer stands beside what was built.
    for (let t = 0; t < 3; t += SAMPLE) world.step(SAMPLE, autopilot(world.state));
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    for (let t = 0; t < NIGHT_SECONDS; t += SAMPLE) {
      world.step(SAMPLE, autopilot(world.state));
      if (world.state.clock >= DAY_LENGTH && world.state.wolves.length >= 2) break;
    }
    // Let the pack close in, and let the wanderer settle by the fire, so the frame
    // holds the firelight, the wanderer and a wolf at its edge all at once.
    for (let t = 0; t < 30; t += SAMPLE) {
      world.step(SAMPLE, autopilot(world.state));
      const p = world.state.player;
      const fire = world.state.fires[0];
      const nearFire = fire && Math.hypot(p.x - fire.x, p.y - fire.y) < 110;
      const nearWolf = world.state.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < 320);
      if (nearFire && nearWolf) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // start: a few seconds of the world living behind the title.
  for (let t = 0; t < 5; t += SAMPLE) world.step(SAMPLE, { mx: 0, my: 0 });
  return { screen: SCREEN_TITLE, best: 0 };
}
