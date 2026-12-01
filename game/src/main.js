// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the world's growth. ?shot=day|night|build|start (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createSounds } from './audio.js';
import { createWorld, EVENT_BOAR_CHARGE, EVENT_BUILD, EVENT_CHOP, EVENT_COOK, EVENT_EAT, EVENT_HIT, EVENT_NIGHT, EVENT_OVER, EVENT_SWING, EVENT_WOLF_DOWN } from './world.js';
import { ACTION_BUILD_FIRE, ACTION_BUILD_SHELTER, ACTION_BUILD_TRAP, ACTION_CONFIRM, ACTION_COOK, ACTION_CRAFT_BANDAGE, ACTION_CRAFT_TORCH, ACTION_EAT_BERRY, ACTION_EAT_COOKED, ACTION_EAT_MUSHROOM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sounds = createSounds();

// A hook for local play-testing: the page's own state, readable from the console.
window.__ember = { world, get state() { return world.state; } };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.daylight());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    pendingWorldActions = 0;
    screen = SCREEN_PLAY;
    sounds.unlock();
    announce(`Playing. Day 1. Gather wood, stone and berries before nightfall.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    const days = world.state.day - 1;
    if (days > best) {
      best = days;
      saveBest(best);
    }
    sounds.gameOver();
    announce(`Game over. ${world.state.overReason} Days survived: ${days}. Best ${best}.`);
  }

  function playSounds(events) {
    if (events & EVENT_CHOP) sounds.chop();
    if (events & EVENT_BUILD) sounds.build();
    if (events & EVENT_EAT) sounds.eat();
    if (events & EVENT_COOK) sounds.cook();
    if (events & EVENT_SWING) sounds.swing();
    if (events & EVENT_WOLF_DOWN) sounds.wolfDie();
    else if (events & EVENT_HIT) sounds.hurt();
    if (events & EVENT_BOAR_CHARGE) sounds.grunt();
    if (events & EVENT_NIGHT) sounds.nightfall();
  }

  // Edge-triggered actions are read once per frame. Screen actions (confirm, pause,
  // mute) are handled at once; world actions (build, eat, cook) wait for the next
  // world step, so a key pressed between steps is never swallowed by a fast frame.
  let pendingWorldActions = 0;
  const WORLD_ACTIONS = ACTION_BUILD_FIRE | ACTION_BUILD_SHELTER | ACTION_BUILD_TRAP | ACTION_CRAFT_TORCH | ACTION_CRAFT_BANDAGE | ACTION_EAT_BERRY | ACTION_EAT_MUSHROOM | ACTION_COOK | ACTION_EAT_COOKED;

  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const muted = sounds.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0 });
      return;
    }
    const dir = input.direction();
    const mouse = input.mouse();
    // Aim from the wanderer toward the mouse: the wanderer stands at the screen's centre
    // while the camera follows, so the aim is the mouse offset from the viewport centre.
    const aimAngle = Math.atan2(mouse.y - window.innerHeight / 2, mouse.x - window.innerWidth / 2);
    const events = world.step(STEP, {
      mx: dir.x,
      my: dir.y,
      aim: aimAngle,
      gather: input.gatherHeld(),
      attack: input.takeAttack(),
      buildFire: Boolean(actions & ACTION_BUILD_FIRE),
      buildShelter: Boolean(actions & ACTION_BUILD_SHELTER),
      buildTrap: Boolean(actions & ACTION_BUILD_TRAP),
      craftTorch: Boolean(actions & ACTION_CRAFT_TORCH),
      craftBandage: Boolean(actions & ACTION_CRAFT_BANDAGE),
      eatBerry: Boolean(actions & ACTION_EAT_BERRY),
      eatMushroom: Boolean(actions & ACTION_EAT_MUSHROOM),
      cook: Boolean(actions & ACTION_COOK),
      eatCooked: Boolean(actions & ACTION_EAT_COOKED),
    });
    playSounds(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_NIGHT) announce('Night falls. The wolves are out.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    pendingWorldActions |= actions & WORLD_ACTIONS;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(pendingWorldActions);
        pendingWorldActions = 0;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      pendingWorldActions = 0;
    }
    // A hook for local play-testing: the page's own state, readable from the console.
    window.__ember.screen = screen;
    renderer.draw(world.state, screen, best, world.daylight());
  }

  // Leaving the tab pauses a running game rather than letting hunger drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwild. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
