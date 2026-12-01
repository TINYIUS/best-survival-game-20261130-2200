// Everything the eye sees: the wood, the pond, the campfires, the wolves, the wanderer,
// the night that swallows the light — and the HUD, drawn in the same art as the world.
// The world is always painted in daylight colours; dusk and night are laid over it.
import { BLOOD_MOON_EVERY, BOAR, CYCLE, DAY_LENGTH, FIRE_RADIUS, PLAYER, TORCH, WOLF, WORLD } from './config.js';
import { POND, currentObjective } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lctx = light.getContext('2d');
  let viewW = 0;
  let viewH = 0;
  let dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = canvas.clientWidth || window.innerWidth;
    viewH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    light.width = canvas.width;
    light.height = canvas.height;
  }
  window.addEventListener('resize', resize);
  resize();

  function camera(state, screen) {
    const p = state.player;
    let cam;
    if (screen === SCREEN_TITLE) {
      // A slow drift over the clearing behind the title.
      cam = {
        x: WORLD.width / 2 + Math.cos(state.time * 0.05) * 260 - viewW / 2,
        y: WORLD.height / 2 + Math.sin(state.time * 0.04) * 180 - viewH / 2,
      };
    } else {
      cam = {
        x: clamp(p.x - viewW / 2, 0, Math.max(0, WORLD.width - viewW)),
        y: clamp(p.y - viewH / 2, 0, Math.max(0, WORLD.height - viewH)),
      };
    }
    // A hit shakes the frame a touch, so a bite reads in the hands as well as the eyes.
    if (p.hurtT > 0) {
      cam.x += (Math.random() - 0.5) * 9 * p.hurtT;
      cam.y += (Math.random() - 0.5) * 9 * p.hurtT;
    }
    return cam;
  }

  function drawGround(state, cam, daylight) {
    const g = ctx.createLinearGradient(0, 0, viewW, viewH);
    g.addColorStop(0, mix('#7fae5f', '#243d2a', 1 - daylight));
    g.addColorStop(1, mix('#6a9a4e', '#1e3324', 1 - daylight));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
    // Soft meadow patches, so the ground reads as a wood floor, not flat paint.
    for (const pt of state.decor.patches) {
      const x = pt.x - cam.x;
      const y = pt.y - cam.y;
      if (x < -pt.rx || x > viewW + pt.rx || y < -pt.ry || y > viewH + pt.ry) continue;
      ctx.fillStyle = mix(pt.tone, '#1c2f22', 1 - daylight);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(x, y, pt.rx, pt.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Leaves and pollen riding the wind — only the day shows them. The drift
    // wraps around the world, so the air never runs out of leaves.
    if (daylight > 0.25) {
      for (const leaf of state.decor.leaves) {
        const drift = (leaf.x + state.time * leaf.sp) % WORLD.width;
        const lx = drift + Math.sin(state.time * 0.4 + leaf.ph) * 30 - cam.x;
        const ly = leaf.y + Math.cos(state.time * 0.3 + leaf.ph) * 14 - cam.y;
        if (lx < -10 || lx > viewW + 10 || ly < -10 || ly > viewH + 10) continue;
        ctx.globalAlpha = 0.55 * daylight;
        ctx.fillStyle = leaf.hue;
        ctx.beginPath();
        ctx.ellipse(lx, ly, leaf.size, leaf.size * 0.55, Math.sin(state.time + leaf.ph), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    for (const t of state.decor.tufts) {
      const x = t.x - cam.x;
      const y = t.y - cam.y;
      if (x < -20 || x > viewW + 20 || y < -20 || y > viewH + 20) continue;
      const sway = Math.sin(state.time * 1.2 + t.ph) * 2;
      ctx.strokeStyle = mix('#5d8a44', '#2c4a30', 1 - daylight);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + sway - 3, y - 9 * t.s);
      ctx.moveTo(x, y);
      ctx.lineTo(x + sway, y - 12 * t.s);
      ctx.moveTo(x, y);
      ctx.lineTo(x + sway + 3, y - 9 * t.s);
      ctx.stroke();
    }
    for (const f of state.decor.flowers) {
      const x = f.x - cam.x;
      const y = f.y - cam.y;
      if (x < -10 || x > viewW + 10 || y < -10 || y > viewH + 10) continue;
      ctx.fillStyle = mix(f.hue, '#5a6a72', 1 - daylight);
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of state.decor.stones) {
      const x = s.x - cam.x;
      const y = s.y - cam.y;
      if (x < -12 || x > viewW + 12 || y < -12 || y > viewH + 12) continue;
      ctx.fillStyle = mix('#8d949c', '#3a4150', 1 - daylight);
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // The pond: still water that catches the sky.
    const px = POND.x - cam.x;
    const py = POND.y - cam.y;
    ctx.fillStyle = mix('#5fa8c9', '#16283e', 1 - daylight);
    ctx.beginPath();
    ctx.ellipse(px, py, POND.rx, POND.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mix('#8fd0e8', '#2c4a63', 1 - daylight);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(px, py, POND.rx - 6, POND.ry - 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    const shimmer = Math.sin(state.time * 0.8) * 14;
    ctx.beginPath();
    ctx.ellipse(px - 40 + shimmer, py - 20, 60, 10, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    // Reeds at the pond's rim, swaying over the water.
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2 + 0.35;
      const rx = px + Math.cos(a) * (POND.rx - 8);
      const ry = py + Math.sin(a) * (POND.ry - 6);
      if (rx < -20 || rx > viewW + 20 || ry < -30 || ry > viewH + 30) continue;
      const sway = Math.sin(state.time * 1.1 + i * 1.3) * 3;
      ctx.strokeStyle = mix('#4a7a3c', '#243d22', 1 - daylight);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + sway, ry - 16, rx + sway * 1.6, ry - 30 - (i % 3) * 5);
      ctx.stroke();
      ctx.fillStyle = mix('#7a5a38', '#3a2c1a', 1 - daylight);
      ctx.beginPath();
      ctx.ellipse(rx + sway * 1.6, ry - 32 - (i % 3) * 5, 2.6, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Butterflies over the meadow by day: two wings, always moving.
    if (daylight > 0.5) {
      for (const b of state.decor.butterflies) {
        const drift = (b.x + state.time * b.sp) % WORLD.width;
        const bx = drift + Math.sin(state.time * 0.7 + b.ph) * 40 - cam.x;
        const by = b.y + Math.cos(state.time * 0.9 + b.ph) * 18 - cam.y;
        if (bx < -14 || bx > viewW + 14 || by < -14 || by > viewH + 14) continue;
        const flap = Math.sin(state.time * 12 + b.ph) * 0.9;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(Math.sin(state.time * 0.7 + b.ph) * 0.4);
        ctx.globalAlpha = 0.9 * daylight;
        ctx.fillStyle = b.hue;
        ctx.beginPath();
        ctx.ellipse(-3.4, 0, 3.6, 2.6 + flap, -0.5, 0, Math.PI * 2);
        ctx.ellipse(3.4, 0, 3.6, 2.6 + flap, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawNode(state, node, cam, daylight) {
    const x = node.x - cam.x;
    const y = node.y - cam.y;
    if (x < -90 || x > viewW + 90 || y < -90 || y > viewH + 90) return;
    const shakeX = node.shake > 0 ? Math.sin(state.time * 40) * 3 * node.shake : 0;
    if (node.kind === 'tree') {
      if (node.amount <= 0) {
        ctx.fillStyle = mix('#7a5a38', '#3a2f22', 1 - daylight);
        ctx.beginPath();
        ctx.ellipse(x, y, 14, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.fillStyle = mix('#6b4a2c', '#33241a', 1 - daylight);
      ctx.fillRect(x - 5 + shakeX, y - 6, 10, 22);
      const greens = ['#2e6b34', '#3a7d3c', '#4a9148'];
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = mix(greens[i], '#16281c', 1 - daylight);
        const w = 46 - i * 11;
        const ty = y - 14 - i * 20;
        ctx.beginPath();
        ctx.moveTo(x + shakeX - w / 2, ty + 18);
        ctx.lineTo(x + shakeX, ty - 16);
        ctx.lineTo(x + shakeX + w / 2, ty + 18);
        ctx.closePath();
        ctx.fill();
      }
    } else if (node.kind === 'rock') {
      ctx.fillStyle = mix('#9aa1ab', '#4a505c', 1 - daylight);
      ctx.beginPath();
      ctx.moveTo(x - 20 + shakeX, y + 8);
      ctx.lineTo(x - 12 + shakeX, y - 14);
      ctx.lineTo(x + 8 + shakeX, y - 16);
      ctx.lineTo(x + 20 + shakeX, y + 2);
      ctx.lineTo(x + 12 + shakeX, y + 12);
      ctx.lineTo(x - 10 + shakeX, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = mix('#c3c9d1', '#5d6470', 1 - daylight);
      ctx.beginPath();
      ctx.moveTo(x - 12 + shakeX, y - 14);
      ctx.lineTo(x + 8 + shakeX, y - 16);
      ctx.lineTo(x + 14 + shakeX, y - 2);
      ctx.lineTo(x - 4 + shakeX, y - 4);
      ctx.closePath();
      ctx.fill();
    } else if (node.kind === 'mushroom') {
      // A little ring of red-capped mushrooms in the shade.
      if (node.amount <= 0) {
        ctx.fillStyle = mix('#7a6a4e', '#3a3222', 1 - daylight);
        for (const [ox, oy] of [[-8, 2], [6, 4], [0, -4]]) {
          ctx.beginPath();
          ctx.arc(x + ox + shakeX, y + oy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }
      const caps = [[-9, 3, 6], [7, 5, 7], [0, -5, 6]];
      for (let i = 0; i < Math.min(node.amount, caps.length); i += 1) {
        const [ox, oy, r] = caps[i];
        ctx.fillStyle = mix('#f4e8dc', '#8a7a62', 1 - daylight);
        ctx.fillRect(x + ox - 1.6 + shakeX, y + oy, 3.2, 6);
        ctx.fillStyle = mix('#d94f43', '#6e241e', 1 - daylight);
        ctx.beginPath();
        ctx.arc(x + ox + shakeX, y + oy, r, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = mix('#f4f4f4', '#8a8a7a', 1 - daylight);
        ctx.beginPath();
        ctx.arc(x + ox - 2 + shakeX, y + oy - 2.5, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Berry bush: a low thicket, its fruit showing while any are left.
      ctx.fillStyle = mix('#2f6b2e', '#172e1a', 1 - daylight);
      for (const [ox, oy, r] of [[-10, 2, 13], [8, 4, 14], [0, -8, 13]]) {
        ctx.beginPath();
        ctx.arc(x + ox + shakeX, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (node.amount > 0) {
        ctx.fillStyle = mix('#e86a7a', '#7a2e38', 1 - daylight);
        const spots = [[-12, -2], [6, -10], [12, 6], [-2, 8], [2, -2]];
        for (let i = 0; i < Math.min(node.amount, spots.length); i += 1) {
          ctx.beginPath();
          ctx.arc(x + spots[i][0], y + spots[i][1], 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // The gather ring: what the wanderer is working on, and how far along.
    if (state.gatherTarget === node && state.gatherProgress > 0) {
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, node.radius + 12, -Math.PI / 2, -Math.PI / 2 + state.gatherProgress * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawFire(fire, cam, state, daylight) {
    const x = fire.x - cam.x;
    const y = fire.y - cam.y;
    if (x < -260 || x > viewW + 260 || y < -260 || y > viewH + 260) return;
    const flick = Math.sin(state.time * 9 + fire.flicker) * 0.5 + Math.sin(state.time * 17 + fire.flicker * 2) * 0.3;
    const glow = ctx.createRadialGradient(x, y, 8, x, y, FIRE_RADIUS + 110);
    glow.addColorStop(0, 'rgba(255,170,60,0.42)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, FIRE_RADIUS + 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#8d949c', '#3a4150', 1 - daylight);
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 16, y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = mix('#6b4a2c', '#33241a', 1 - daylight);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 4);
    ctx.lineTo(x + 12, y - 4);
    ctx.moveTo(x - 12, y - 4);
    ctx.lineTo(x + 12, y + 4);
    ctx.stroke();
    const h = 34 + flick * 6;
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath();
    ctx.moveTo(x - 13, y);
    ctx.quadraticCurveTo(x - 7, y - h, x + flick * 2, y - h - 10);
    ctx.quadraticCurveTo(x + 8, y - h * 0.6, x + 13, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.quadraticCurveTo(x - 4, y - h * 0.6, x + flick, y - h * 0.78);
    ctx.quadraticCurveTo(x + 5, y - h * 0.4, x + 7, y);
    ctx.closePath();
    ctx.fill();
    // Embers rising off the flame.
    ctx.fillStyle = 'rgba(255,180,90,0.85)';
    for (let i = 0; i < 6; i += 1) {
      const t = (state.time * 0.5 + i * 0.27 + fire.flicker) % 1;
      ctx.beginPath();
      ctx.arc(x + Math.sin(i * 7 + state.time) * 10, y - 14 - t * 56, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTrap(t, cam, daylight) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    if (x < -80 || x > viewW + 80 || y < -80 || y > viewH + 80) return;
    // A ring of sharpened stakes around a baited mound.
    ctx.fillStyle = mix('#5d4630', '#2e2418', 1 - daylight);
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#c9a86a', '#6a5636', 1 - daylight);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const sx = x + Math.cos(a) * 18;
      const sy = y + Math.sin(a) * 12;
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy + 6);
      ctx.lineTo(sx, sy - 16);
      ctx.lineTo(sx + 4, sy + 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = mix('#c96a5a', '#6e2e26', 1 - daylight);
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShelter(s, cam, daylight) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -140 || x > viewW + 140 || y < -140 || y > viewH + 140) return;
    // Bedroll and log pile beside the lean-to, so the camp reads as lived in.
    ctx.fillStyle = mix('#3d6b4f', '#1e3a28', 1 - daylight);
    ctx.beginPath();
    ctx.ellipse(x - 34, y + 22, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#8a6f4d', '#4a3a28', 1 - daylight);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.roundRect(x + 30 + i * 3, y + 14 + i * 3, 16, 6, 3);
      ctx.fill();
    }
    ctx.strokeStyle = mix('#6b4a2c', '#33241a', 1 - daylight);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 32, y + 20);
    ctx.lineTo(x, y - 32);
    ctx.lineTo(x + 32, y + 20);
    ctx.stroke();
    ctx.fillStyle = mix('#8a6f4d', '#4a3a28', 1 - daylight);
    ctx.beginPath();
    ctx.moveTo(x - 37, y + 22);
    ctx.lineTo(x, y - 37);
    ctx.lineTo(x + 37, y + 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = mix('#c9a86a', '#6a5636', 1 - daylight);
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 13, y - 22 + Math.abs(i) * 8);
      ctx.lineTo(x + i * 13, y + 17);
      ctx.stroke();
    }
    ctx.fillStyle = mix('#3d6b4f', '#1e3a28', 1 - daylight);
    ctx.beginPath();
    ctx.ellipse(x, y + 22, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWolf(w, cam, daylight) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    if (x < -100 || x > viewW + 100 || y < -100 || y > viewH + 100) return;
    const night = daylight < 0.5;
    const bob = Math.sin(w.phase * 3) * 2;
    // Drawn 1.3x life size: the pack has to read at a glance, even shrunk.
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(1.3, 1.3);
    const grey = w.hurtT > 0 ? '#c9a0a0' : mix('#8d94a0', '#4a505c', 1 - daylight);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = grey;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, tail — a wolf reads as a wolf even small.
    ctx.beginPath();
    ctx.arc(24, -2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(17, -10);
    ctx.lineTo(21, -21);
    ctx.lineTo(25, -10);
    ctx.moveTo(29, -10);
    ctx.lineTo(32, -21);
    ctx.lineTo(35, -10);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.quadraticCurveTo(-40, -4, -36, -17);
    ctx.quadraticCurveTo(-26, -6, -21, -2);
    ctx.closePath();
    ctx.fill();
    // Legs, mid-stride.
    ctx.strokeStyle = grey;
    ctx.lineWidth = 4;
    const stride = Math.sin(w.phase * 6) * 4;
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(-14 + stride, 18);
    ctx.moveTo(14, 10);
    ctx.lineTo(14 - stride, 18);
    ctx.stroke();
    // The eyes burn red in the dark, so the pack reads even at the edge of the light.
    ctx.fillStyle = night ? '#ff5a4a' : '#3a2a22';
    if (night) {
      ctx.shadowColor = '#ff5a4a';
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.arc(28, -6, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(30, -1, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
    if (w.hp < WOLF.hp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 20, y - 30 + bob, 40, 5);
      ctx.fillStyle = '#d94f43';
      ctx.fillRect(x - 20, y - 30 + bob, 40 * (w.hp / WOLF.hp), 5);
    }
  }

  function drawBoar(b, cam, daylight) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    if (x < -100 || x > viewW + 100 || y < -100 || y > viewH + 100) return;
    const bob = Math.sin(b.phase * 3) * 1.5;
    // Drawn 1.25x life size, low and bristled: a boar reads nothing like a wolf.
    ctx.save();
    ctx.translate(x, y + bob);
    if (b.charging) ctx.rotate(Math.sin(b.phase * 9) * 0.03);
    ctx.scale(1.25, 1.25);
    const brown = b.hurtT > 0 ? '#a08070' : mix('#7a5a3a', '#3a2c1c', 1 - daylight);
    const dark = mix('#4a3520', '#241a10', 1 - daylight);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body, low-slung and heavy at the shoulders.
    ctx.fillStyle = brown;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 28, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // A bristled ridge along the back.
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-24, -10);
    ctx.quadraticCurveTo(0, -22, 22, -8);
    ctx.stroke();
    // Head down, snout forward, white tusks curving up.
    ctx.fillStyle = brown;
    ctx.beginPath();
    ctx.arc(26, 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#8a6a4a', '#4a3626', 1 - daylight);
    ctx.beginPath();
    ctx.ellipse(34, 4, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f4e8dc';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(30, 8);
    ctx.quadraticCurveTo(34, 12, 33, 4);
    ctx.moveTo(36, 8);
    ctx.quadraticCurveTo(40, 12, 39, 4);
    ctx.stroke();
    // Small angry eye, and a curled tail.
    ctx.fillStyle = '#1e1410';
    ctx.beginPath();
    ctx.arc(28, -3, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-28, -2);
    ctx.quadraticCurveTo(-38, -6, -34, -14);
    ctx.stroke();
    // Short legs, mid-charge when it lowers its head.
    ctx.strokeStyle = dark;
    ctx.lineWidth = 4.5;
    const stride = Math.sin(b.phase * (b.charging ? 11 : 5)) * 4;
    ctx.beginPath();
    ctx.moveTo(-16, 10);
    ctx.lineTo(-16 + stride, 19);
    ctx.moveTo(16, 10);
    ctx.lineTo(16 - stride, 19);
    ctx.stroke();
    ctx.restore();
    if (b.hp < BOAR.hp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 20, y - 32 + bob, 40, 5);
      ctx.fillStyle = '#d94f43';
      ctx.fillRect(x - 20, y - 32 + bob, 40 * (b.hp / BOAR.hp), 5);
    }
  }

  // Red chevrons at the screen's edge, pointing at threats the camera cannot see:
  // the danger shows itself before it arrives.
  function drawThreatArrows(state, cam) {
    const threats = [];
    for (const w of state.wolves) threats.push(w);
    for (const b of state.boars) threats.push(b);
    if (threats.length === 0) return;
    const cx = viewW / 2;
    const cy = viewH / 2;
    for (const t of threats) {
      const sx = t.x - cam.x;
      const sy = t.y - cam.y;
      if (sx > 20 && sx < viewW - 20 && sy > 20 && sy < viewH - 20) continue;
      const dx = sx - cx;
      const dy = sy - cy;
      const angle = Math.atan2(dy, dx);
      const ex = clamp(cx + Math.cos(angle) * (viewW / 2 - 26), 26, viewW - 26);
      const ey = clamp(cy + Math.sin(angle) * (viewH / 2 - 26), 26, viewH - 26);
      const pulse = 0.65 + 0.35 * Math.abs(Math.sin(state.time * 5));
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(angle);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#ff5a4a';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, -8);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer(state, cam, daylight) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.sin(state.time * 11) * 2 : Math.sin(state.time * 2) * 1;
    // Drawn 1.35x life size, with a pale rim: the wanderer is the centre of every frame.
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(1.35, 1.35);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const flash = p.hurtT > 0 && Math.floor(state.time * 14) % 2 === 0;
    // Cloak and hood of the wanderer.
    ctx.fillStyle = flash ? '#c94f43' : mix('#3d6b4f', '#22402e', 1 - daylight);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(14, -7, 12, 12);
    ctx.quadraticCurveTo(0, 18, -12, 12);
    ctx.quadraticCurveTo(-14, -7, 0, -18);
    ctx.fill();
    // A pale rim, so the dark cloak never melts into the night.
    ctx.strokeStyle = 'rgba(255,233,168,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(14, -7, 12, 12);
    ctx.quadraticCurveTo(0, 18, -12, 12);
    ctx.quadraticCurveTo(-14, -7, 0, -18);
    ctx.stroke();
    ctx.fillStyle = flash ? '#e88a7a' : mix('#2c5240', '#16281c', 1 - daylight);
    ctx.beginPath();
    ctx.arc(0, -11, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#e8c39a', '#8a6f52', 1 - daylight);
    ctx.beginPath();
    ctx.arc(0, -10, 6, 0, Math.PI * 2);
    ctx.fill();
    // Belt and satchel: the wanderer carries the wood they cut.
    ctx.fillStyle = mix('#6b4a2c', '#33241a', 1 - daylight);
    ctx.fillRect(-11, 2, 22, 3);
    ctx.fillStyle = mix('#8a6f4d', '#4a3a28', 1 - daylight);
    ctx.beginPath();
    ctx.roundRect(6, 4, 8, 9, 2);
    ctx.fill();
    // The axe, swung toward where the wanderer faces.
    const swing = p.swingT > 0 ? Math.sin((p.swingT / 0.22) * Math.PI) * 1.1 : 0;
    const axeAngle = p.facing - 0.9 + swing * 1.8;
    const ax = Math.cos(axeAngle) * 20;
    const ay = Math.sin(axeAngle) * 13;
    ctx.strokeStyle = mix('#8a6f4d', '#4a3a28', 1 - daylight);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = mix('#b9bec7', '#5d6470', 1 - daylight);
    ctx.beginPath();
    ctx.arc(ax + Math.cos(axeAngle) * 5, ay + Math.sin(axeAngle) * 3, 7, 0, Math.PI * 2);
    ctx.fill();
    // A lit torch in the off hand: a small flame that bobs as the wanderer walks.
    if (state.torchT > 0) {
      const flick = Math.sin(state.time * 11) * 1.5;
      const tx = -14;
      const ty = -2 + bob * 0.4;
      ctx.strokeStyle = mix('#6b4a2c', '#33241a', 1 - daylight);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tx, ty + 10);
      ctx.lineTo(tx, ty - 2);
      ctx.stroke();
      ctx.fillStyle = '#ff7a2a';
      ctx.beginPath();
      ctx.moveTo(tx - 5, ty - 2);
      ctx.quadraticCurveTo(tx - 3, ty - 12 + flick, tx + flick * 0.5, ty - 15);
      ctx.quadraticCurveTo(tx + 4, ty - 9, tx + 5, ty - 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.arc(tx, ty - 6, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (p.swingT > 0) {
      ctx.strokeStyle = 'rgba(255,233,168,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 52, p.facing - 0.9, p.facing + 0.9);
      ctx.stroke();
    }
  }

  function drawParticles(state, cam) {
    for (const pt of state.particles) {
      const x = pt.x - cam.x;
      const y = pt.y - cam.y;
      ctx.globalAlpha = clamp(pt.life * 2, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(x, y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      const x = f.x - cam.x;
      const y = f.y - cam.y;
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, y);
    }
    ctx.globalAlpha = 1;
  }

  function drawNight(state, cam, daylight) {
    const darkness = (1 - daylight) * 0.46 + (state.weather === 'rain' ? 0.06 : 0);
    if (darkness <= 0.01) return;
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, viewW, viewH);
    lctx.fillStyle = `rgba(5,9,24,${darkness})`;
    lctx.fillRect(0, 0, viewW, viewH);
    lctx.globalCompositeOperation = 'destination-out';
    function hole(wx, wy, r) {
      const x = wx - cam.x;
      const y = wy - cam.y;
      const g = lctx.createRadialGradient(x, y, r * 0.25, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(x, y, r, 0, Math.PI * 2);
      lctx.fill();
    }
    hole(state.player.x, state.player.y, 300);
    for (const fire of state.fires) hole(fire.x, fire.y, FIRE_RADIUS + 170);
    for (const s of state.shelters) hole(s.x, s.y, 110);
    for (const t of state.traps) hole(t.x, t.y, 60);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(light, 0, 0, viewW, viewH);
    // A lit torch warms the dark around the wanderer.
    if (state.torchT > 0) {
      const tx = state.player.x - cam.x;
      const ty = state.player.y - cam.y;
      const warm = ctx.createRadialGradient(tx, ty, 10, tx, ty, TORCH.lightRadius + 90);
      warm.addColorStop(0, 'rgba(255,170,60,0.20)');
      warm.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = warm;
      ctx.beginPath();
      ctx.arc(tx, ty, TORCH.lightRadius + 90, 0, Math.PI * 2);
      ctx.fill();
    }
    // On a blood moon the whole night runs red.
    const bloodMoon = state.day % BLOOD_MOON_EVERY === 0;
    if (bloodMoon && daylight < 0.5) {
      ctx.fillStyle = 'rgba(150,30,30,0.10)';
      ctx.fillRect(0, 0, viewW, viewH);
    }
    // Dusk warms the light before the dark settles in.
    if (daylight > 0 && daylight < 1) {
      ctx.fillStyle = `rgba(255,130,50,${(1 - daylight) * 0.1})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    // Stars overhead and fireflies low over the grass: the night has a sky of its own.
    if (daylight < 0.35) {
      // The moon itself, high in the sky — red on a blood moon night. It hangs
      // low on the right, clear of the score lines at the top.
      const mx = viewW - 120;
      const my = 170;
      const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 64);
      moonGlow.addColorStop(0, bloodMoon ? 'rgba(255,90,70,0.35)' : 'rgba(220,230,245,0.30)');
      moonGlow.addColorStop(1, 'rgba(220,230,245,0)');
      ctx.fillStyle = moonGlow;
      ctx.beginPath();
      ctx.arc(mx, my, 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bloodMoon ? '#ff7a5e' : '#e8ecf4';
      ctx.beginPath();
      ctx.arc(mx, my, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bloodMoon ? 'rgba(180,50,35,0.6)' : 'rgba(160,170,190,0.55)';
      ctx.beginPath();
      ctx.arc(mx - 8, my - 5, 5, 0, Math.PI * 2);
      ctx.arc(mx + 9, my + 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
      const starA = (0.35 - daylight) / 0.35;
      ctx.fillStyle = '#e8ecf4';
      for (let i = 0; i < 70; i += 1) {
        const sx = ((i * 173.31) % 1) * viewW;
        const sy = ((i * 97.17) % 1) * viewH * 0.55;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 0.9 + i * 1.7));
        ctx.globalAlpha = starA * tw * (i % 3 === 0 ? 0.9 : 0.45);
        ctx.beginPath();
        ctx.arc(sx, sy, i % 5 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const f of state.decor.fireflies) {
        const fx = f.x - cam.x + Math.sin(state.time * f.sp + f.ph) * 26;
        const fy = f.y - cam.y + Math.cos(state.time * f.sp * 0.8 + f.ph) * 16;
        if (fx < -10 || fx > viewW + 10 || fy < -10 || fy > viewH + 10) continue;
        const glow = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.6 + f.ph * 3));
        ctx.globalAlpha = starA * glow;
        ctx.fillStyle = '#ffe98a';
        ctx.shadowColor = '#ffe98a';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }
  }

  function drawRain(state, cam) {
    if (state.weather !== 'rain') return;
    ctx.strokeStyle = 'rgba(180,205,235,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of state.rainDrops) {
      const x = d.x - cam.x;
      const y = d.y - cam.y;
      if (x < -20 || x > viewW + 20 || y < -20 || y > viewH + 20) continue;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 22);
    }
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, fill, label, text) {
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h, 4);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 8, y + h / 2 + 4);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 8, y + h / 2 + 4);
    ctx.textAlign = 'left';
  }

  function drawHud(state, daylight) {
    const p = state.player;
    const pad = 16;
    // Health and hunger, top left.
    bar(pad, pad, 230, 18, p.health / PLAYER.maxHealth, p.health < 30 ? '#e2483a' : '#d94f43', 'HEALTH', String(Math.ceil(p.health)));
    bar(pad, pad + 26, 230, 18, p.hunger / PLAYER.maxHunger, p.hunger < 25 ? '#e08a1e' : '#e8a13a', 'HUNGER', String(Math.ceil(p.hunger)));
    // Day, clock and weather, top centre. The wood's clock runs 06:00 at dawn
    // to 06:00 again: a full day/night cycle is one wood-day of 24 hours.
    const minutes = Math.floor(((state.clock / CYCLE) * 24 * 60 + 6 * 60) % (24 * 60));
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 4;
    ctx.fillText(`Day ${state.day}`, viewW / 2, pad + 18);
    ctx.font = '15px system-ui, sans-serif';
    const weather = state.weather === 'rain' ? ' · rain' : '';
    const phase = state.clock < DAY_LENGTH ? 'day' : 'night';
    ctx.fillText(`${hh}:${mm}${weather}`, viewW / 2, pad + 40);
    ctx.shadowBlur = 0;
    // The day's own bar: gold for the light hours, dark for the night, with a
    // sun or moon that travels it — the rhythm of light and dark is always in
    // view, not only in the numbers.
    const barX = viewW / 2 - 60;
    const barY = pad + 50;
    const barW = 120;
    const dayFrac = DAY_LENGTH / CYCLE;
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    ctx.beginPath();
    ctx.roundRect(barX - 2, barY - 2, barW + 4, 9, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,215,106,0.85)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * dayFrac, 5, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(70,90,140,0.9)';
    ctx.beginPath();
    ctx.roundRect(barX + barW * dayFrac, barY, barW * (1 - dayFrac), 5, 2);
    ctx.fill();
    const dotX = barX + (state.clock / CYCLE) * barW;
    ctx.fillStyle = phase === 'day' ? '#ffd76a' : (state.day % BLOOD_MOON_EVERY === 0 ? '#ff7a5e' : '#dfe6f2');
    ctx.beginPath();
    ctx.arc(dotX, barY + 2.5, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Sun or moon dial beside the clock.
    const cx = viewW / 2 - 92;
    const cy = pad + 12;
    if (phase === 'day') {
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = state.day % BLOOD_MOON_EVERY === 0 ? '#ff7a5e' : '#dfe6f2';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(10,16,12,0.72)';
      ctx.beginPath();
      ctx.arc(cx + 4, cy - 2, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Score, top right.
    ctx.textAlign = 'right';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`Days survived: ${state.day - 1}`, viewW - pad, pad + 16);
    ctx.fillStyle = '#fff';
    ctx.fillText(`Wolves driven off: ${state.stats.wolvesDown}`, viewW - pad, pad + 36);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`Boars brought down: ${state.stats.boarsDown}`, viewW - pad, pad + 56);
    // The current goal, under the score: one line that always says what to do next.
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`◆ ${currentObjective(state)}`, viewW - pad, pad + 80);
    // A lit torch shows its remaining burn beside the bars.
    if (state.torchT > 0) {
      ctx.textAlign = 'left';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = '#ffb347';
      ctx.fillText(`Torch ${Math.ceil(state.torchT)}s`, pad, pad + 62);
      ctx.textAlign = 'right';
    }
    ctx.textAlign = 'left';
    // Messages under the clock and the day bar.
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    state.messages.forEach((m, i) => {
      ctx.globalAlpha = clamp(m.life, 0, 1);
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 4;
      ctx.fillText(m.text, viewW / 2, pad + 80 + i * 20);
    });
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    drawInventory(state);
    drawHints(state);
  }

  function drawInventory(state) {
    const slots = [
      { key: 'wood', label: 'Wood', count: state.inv.wood, color: '#c98f4e', hotkey: '' },
      { key: 'stone', label: 'Stone', count: state.inv.stone, color: '#b9bec7', hotkey: '' },
      { key: 'berry', label: 'Berries', count: state.inv.berry, color: '#e86a7a', hotkey: '3 eat' },
      { key: 'mushroom', label: 'Mushroom', count: state.inv.mushroom, color: '#f2c94c', hotkey: '6 eat' },
      { key: 'meat', label: 'Raw meat', count: state.inv.meat, color: '#c96a5a', hotkey: '4 cook' },
      { key: 'cooked', label: 'Cooked', count: state.inv.cooked, color: '#ffd27a', hotkey: '5 eat' },
    ];
    const size = 62;
    const gap = 8;
    const total = slots.length * size + (slots.length - 1) * gap;
    let x = (viewW - total) / 2;
    const y = viewH - size - 16;
    ctx.font = 'bold 11px system-ui, sans-serif';
    slots.forEach((slot) => {
      ctx.fillStyle = 'rgba(10,16,12,0.72)';
      ctx.beginPath();
      ctx.roundRect(x, y, size, size, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,233,168,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // A drawn icon per resource, no images needed.
      const ix = x + size / 2;
      const iy = y + 24;
      if (slot.key === 'wood') {
        ctx.fillStyle = '#8a5a30';
        ctx.beginPath();
        ctx.roundRect(ix - 14, iy - 5, 28, 10, 5);
        ctx.fill();
        ctx.fillStyle = '#c98f4e';
        ctx.beginPath();
        ctx.arc(ix + 13, iy, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (slot.key === 'stone') {
        ctx.fillStyle = '#9aa1ab';
        ctx.beginPath();
        ctx.moveTo(ix - 12, iy + 6);
        ctx.lineTo(ix - 6, iy - 8);
        ctx.lineTo(ix + 8, iy - 8);
        ctx.lineTo(ix + 13, iy + 6);
        ctx.closePath();
        ctx.fill();
      } else if (slot.key === 'berry') {
        ctx.fillStyle = '#e86a7a';
        for (const [ox, oy] of [[-7, 2], [5, -3], [7, 5]]) {
          ctx.beginPath();
          ctx.arc(ix + ox, iy + oy, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (slot.key === 'mushroom') {
        ctx.fillStyle = '#f4e8dc';
        ctx.fillRect(ix - 2, iy - 2, 4, 9);
        ctx.fillStyle = '#d94f43';
        ctx.beginPath();
        ctx.arc(ix, iy - 2, 8, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#f4f4f4';
        ctx.beginPath();
        ctx.arc(ix - 3, iy - 5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (slot.key === 'meat') {
        ctx.fillStyle = '#c96a5a';
        ctx.beginPath();
        ctx.ellipse(ix, iy, 13, 8, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f4e8dc';
        ctx.beginPath();
        ctx.arc(ix + 12, iy - 6, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#8a5a30';
        ctx.beginPath();
        ctx.ellipse(ix, iy, 13, 8, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd27a';
        ctx.beginPath();
        ctx.ellipse(ix, iy - 2, 9, 5, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(String(slot.count), ix + 18, y + 16);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(slot.label, ix, y + size - 8);
      if (slot.hotkey) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = '10px system-ui, sans-serif';
        ctx.fillText(slot.hotkey, ix, y - 5);
        ctx.font = 'bold 11px system-ui, sans-serif';
      }
      x += size + gap;
    });
    ctx.textAlign = 'left';
    // Build costs, so the choice is always in view — two short lines at the left,
    // clear of the inventory slots in the middle.
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 3;
    ctx.fillText('1  Campfire  5 wood · 3 stone      2  Shelter  8 wood · 2 stone', 16, viewH - 56);
    ctx.fillText('7  Spike trap  4 wood · 2 stone      8  Torch  2 wood · 1 mushroom', 16, viewH - 38);
    ctx.fillText('9  Poultice  2 mushroom · 1 berry — heals 25', 16, viewH - 20);
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · click swing · E gather · P pause · M mute', viewW - 16, viewH - 20);
    ctx.textAlign = 'left';
    ctx.shadowBlur = 0;
  }

  function drawHints(state) {
    const p = state.player;
    let hint = '';
    // The gather hint only while the wanderer is actually working a node: standing
    // near a rock at night is not an invitation to chop it.
    if (state.gatherTarget && state.gatherProgress > 0) {
      const kind = state.gatherTarget.kind;
      hint = kind === 'tree' ? 'Hold E — chop the pine' : kind === 'rock' ? 'Hold E — break stone' : kind === 'mushroom' ? 'Hold E — pick mushrooms' : 'Hold E — pick berries';
    } else {
      const fire = state.fires.find((f) => Math.hypot(f.x - p.x, f.y - p.y) < FIRE_RADIUS + 40);
      if (fire && state.inv.meat > 0) hint = 'Press 4 — cook raw meat at the fire';
      else if (p.health < 55 && state.inv.mushroom >= 2 && state.inv.berry >= 1) hint = 'Press 9 — bind a poultice (heals 25)';
      else if (state.inv.berry > 0 && p.hunger < 55) hint = 'Press 3 — eat berries';
      else if (state.wolves.length > 0 && state.traps.length === 0 && state.inv.wood >= 4 && state.inv.stone >= 2) hint = 'Press 7 — set a spike trap for the wolves';
      else if (state.inv.wood < 5) hint = 'Gather wood and stone — night is coming';
    }
    if (!hint) return;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 4;
    ctx.fillText(hint, viewW / 2, viewH - 114);
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
  }

  function panel(w, h) {
    const x = (viewW - w) / 2;
    const y = (viewH - h) / 2;
    ctx.fillStyle = 'rgba(8,14,10,0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,168,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    return { x, y };
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6,10,8,0.45)';
    ctx.fillRect(0, 0, viewW, viewH);
    const { x, y } = panel(620, 494);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('EMBERWILD', viewW / 2, y + 78);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText('Survive the Hollow Wood', viewW / 2, y + 112);
    ctx.fillStyle = '#fff';
    ctx.font = '15px system-ui, sans-serif';
    const lines = [
      'Gather wood, stone, berries and mushrooms by day.',
      'Build a campfire, a shelter and spike traps to hold the night off.',
      'Bramble boars charge by day — bring them down for meat.',
      'Light a torch (8) to carry light and hold the wolves back.',
      'Bind a poultice (9) from mushrooms and berries to mend a wound.',
      'Every third night the blood moon rises and the pack grows bold.',
      'When night falls the wolves come — keep the fire between you and them.',
      'Eat to stay alive. Every dawn you see is another day survived.',
      '',
      'WASD / arrows — move      Mouse — aim      Click — swing the axe',
      'E — gather      1 — campfire      2 — shelter      7 — spike trap',
      '3 — eat berries      6 — eat mushrooms      4 — cook meat at the fire',
      '5 — eat cooked meat      8 — light a torch      9 — bind a poultice      P — pause',
    ];
    lines.forEach((line, i) => ctx.fillText(line, viewW / 2, y + 146 + i * 23));
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('Press SPACE or click to begin', viewW / 2, y + 452);
    if (best > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(`Best so far: ${best} day${best === 1 ? '' : 's'} survived`, viewW / 2, y + 478);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,10,8,0.55)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('Paused', viewW / 2, viewH / 2 - 10);
    ctx.fillStyle = '#fff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press P or click to carry on', viewW / 2, viewH / 2 + 26);
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(6,8,10,0.62)';
    ctx.fillRect(0, 0, viewW, viewH);
    const { x, y } = panel(560, 360);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9a7a';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('The Hollow claims another', viewW / 2, y + 64);
    ctx.fillStyle = '#fff';
    ctx.font = 'italic 16px Georgia, serif';
    ctx.fillText(state.overReason, viewW / 2, y + 96);
    ctx.font = '16px system-ui, sans-serif';
    const rows = [
      `Days survived: ${state.day - 1}`,
      `Wolves driven off: ${state.stats.wolvesDown}  ·  Boars brought down: ${state.stats.boarsDown}`,
      `Gathered: ${state.stats.gathered}  ·  Built: ${state.stats.built}  ·  Meals eaten: ${state.stats.eaten}  ·  Poultices: ${state.stats.bandagesUsed}`,
      `Best: ${best} day${best === 1 ? '' : 's'}`,
    ];
    rows.forEach((row, i) => ctx.fillText(row, viewW / 2, y + 140 + i * 28));
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('Press SPACE to try again', viewW / 2, y + 316);
    ctx.textAlign = 'left';
  }

  return {
    draw(state, screen, best, daylight) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cam = camera(state, screen);
      drawGround(state, cam, daylight);
      for (const node of state.nodes) drawNode(state, node, cam, daylight);
      for (const s of state.shelters) drawShelter(s, cam, daylight);
      for (const t of state.traps) drawTrap(t, cam, daylight);
      for (const fire of state.fires) drawFire(fire, cam, state, daylight);
      for (const w of state.wolves) drawWolf(w, cam, daylight);
      for (const b of state.boars) drawBoar(b, cam, daylight);
      if (screen !== SCREEN_TITLE) drawPlayer(state, cam, daylight);
      drawParticles(state, cam);
      drawRain(state, cam);
      drawNight(state, cam, daylight);
      drawThreatArrows(state, cam);
      // A soft vignette, so the frame holds together like a painting's edge.
      const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, Math.min(viewW, viewH) * 0.42, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.72);
      vig.addColorStop(0, 'rgba(8,12,10,0)');
      vig.addColorStop(1, 'rgba(8,12,10,0.22)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, viewW, viewH);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, daylight);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
    },
  };
}
