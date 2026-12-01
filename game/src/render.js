// Everything the eye sees: the wood, the pond, the campfires, the wolves, the wanderer,
// the night that swallows the light — and the HUD, drawn in the same art as the world.
// The world is always painted in daylight colours; dusk and night are laid over it.
import { CYCLE, DAY_LENGTH, FIRE_RADIUS, PLAYER, WOLF, WORLD } from './config.js';
import { POND } from './world.js';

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
    if (screen === SCREEN_TITLE) {
      // A slow drift over the clearing behind the title.
      return {
        x: WORLD.width / 2 + Math.cos(state.time * 0.05) * 260 - viewW / 2,
        y: WORLD.height / 2 + Math.sin(state.time * 0.04) * 180 - viewH / 2,
      };
    }
    return {
      x: clamp(p.x - viewW / 2, 0, Math.max(0, WORLD.width - viewW)),
      y: clamp(p.y - viewH / 2, 0, Math.max(0, WORLD.height - viewH)),
    };
  }

  function drawGround(state, cam, daylight) {
    const g = ctx.createLinearGradient(0, 0, viewW, viewH);
    g.addColorStop(0, mix('#7fae5f', '#243d2a', 1 - daylight));
    g.addColorStop(1, mix('#6a9a4e', '#1e3324', 1 - daylight));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
    // Grass tufts and flowers, swaying almost imperceptibly.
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
    const glow = ctx.createRadialGradient(x, y, 8, x, y, FIRE_RADIUS + 60);
    glow.addColorStop(0, 'rgba(255,170,60,0.34)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, FIRE_RADIUS + 60, 0, Math.PI * 2);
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
    const h = 26 + flick * 5;
    ctx.fillStyle = '#ff7a2a';
    ctx.beginPath();
    ctx.moveTo(x - 11, y);
    ctx.quadraticCurveTo(x - 6, y - h, x + flick * 2, y - h - 8);
    ctx.quadraticCurveTo(x + 7, y - h * 0.6, x + 11, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.quadraticCurveTo(x - 3, y - h * 0.6, x + flick, y - h * 0.75);
    ctx.quadraticCurveTo(x + 4, y - h * 0.4, x + 6, y);
    ctx.closePath();
    ctx.fill();
    // Embers rising off the flame.
    ctx.fillStyle = 'rgba(255,180,90,0.85)';
    for (let i = 0; i < 4; i += 1) {
      const t = (state.time * 0.5 + i * 0.27 + fire.flicker) % 1;
      ctx.beginPath();
      ctx.arc(x + Math.sin(i * 7 + state.time) * 8, y - 12 - t * 46, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShelter(s, cam, daylight) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -120 || x > viewW + 120 || y < -120 || y > viewH + 120) return;
    ctx.strokeStyle = mix('#6b4a2c', '#33241a', 1 - daylight);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 16);
    ctx.lineTo(x, y - 26);
    ctx.lineTo(x + 26, y + 16);
    ctx.stroke();
    ctx.fillStyle = mix('#8a6f4d', '#4a3a28', 1 - daylight);
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 18);
    ctx.lineTo(x, y - 30);
    ctx.lineTo(x + 30, y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = mix('#c9a86a', '#6a5636', 1 - daylight);
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 11, y - 18 + Math.abs(i) * 7);
      ctx.lineTo(x + i * 11, y + 14);
      ctx.stroke();
    }
    ctx.fillStyle = mix('#3d6b4f', '#1e3a28', 1 - daylight);
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWolf(w, cam, daylight) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    if (x < -80 || x > viewW + 80 || y < -80 || y > viewH + 80) return;
    const bob = Math.sin(w.phase * 3) * 2;
    const grey = w.hurtT > 0 ? '#c9a0a0' : mix('#8d94a0', '#4a505c', 1 - daylight);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 13, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = grey;
    ctx.beginPath();
    ctx.ellipse(x, y + bob, 25, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, tail — a wolf reads as a wolf even small.
    const hx = x + 23;
    ctx.beginPath();
    ctx.arc(hx, y - 2 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 7, y - 10 + bob);
    ctx.lineTo(hx - 3, y - 20 + bob);
    ctx.lineTo(hx + 1, y - 10 + bob);
    ctx.moveTo(hx + 5, y - 10 + bob);
    ctx.lineTo(hx + 8, y - 20 + bob);
    ctx.lineTo(hx + 11, y - 10 + bob);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 23, y + bob);
    ctx.quadraticCurveTo(x - 38, y - 4 + bob, x - 34, y - 16 + bob);
    ctx.quadraticCurveTo(x - 25, y - 6 + bob, x - 20, y - 2 + bob);
    ctx.closePath();
    ctx.fill();
    // The eyes burn red in the dark, so the pack reads even at the edge of the light.
    ctx.fillStyle = daylight < 0.5 ? '#ff5a4a' : '#3a2a22';
    if (daylight < 0.5) {
      ctx.shadowColor = '#ff5a4a';
      ctx.shadowBlur = 7;
    }
    ctx.beginPath();
    ctx.arc(hx + 4, y - 6 + bob, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx + 6, y - 1 + bob, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (w.hp < WOLF.hp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 16, y - 26 + bob, 32, 5);
      ctx.fillStyle = '#d94f43';
      ctx.fillRect(x - 16, y - 26 + bob, 32 * (w.hp / WOLF.hp), 5);
    }
  }

  function drawPlayer(state, cam, daylight) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.sin(state.time * 11) * 2 : Math.sin(state.time * 2) * 1;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const flash = p.hurtT > 0 && Math.floor(state.time * 14) % 2 === 0;
    // Cloak and hood of the wanderer.
    ctx.fillStyle = flash ? '#c94f43' : mix('#3d6b4f', '#22402e', 1 - daylight);
    ctx.beginPath();
    ctx.moveTo(x, y - 16 + bob);
    ctx.quadraticCurveTo(x + 13, y - 6 + bob, x + 11, y + 12);
    ctx.quadraticCurveTo(x, y + 17, x - 11, y + 12);
    ctx.quadraticCurveTo(x - 13, y - 6 + bob, x, y - 16 + bob);
    ctx.fill();
    ctx.fillStyle = flash ? '#e88a7a' : mix('#2c5240', '#16281c', 1 - daylight);
    ctx.beginPath();
    ctx.arc(x, y - 10 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#e8c39a', '#8a6f52', 1 - daylight);
    ctx.beginPath();
    ctx.arc(x, y - 9 + bob, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // The axe, swung toward where the wanderer faces.
    const swing = p.swingT > 0 ? Math.sin((p.swingT / 0.22) * Math.PI) * 1.1 : 0;
    const axeAngle = p.facing - 0.9 + swing * 1.8;
    const ax = x + Math.cos(axeAngle) * 18;
    const ay = y + Math.sin(axeAngle) * 12 + bob;
    ctx.strokeStyle = mix('#8a6f4d', '#4a3a28', 1 - daylight);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x, y + bob);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.fillStyle = mix('#b9bec7', '#5d6470', 1 - daylight);
    ctx.beginPath();
    ctx.arc(ax + Math.cos(axeAngle) * 5, ay + Math.sin(axeAngle) * 3, 6, 0, Math.PI * 2);
    ctx.fill();
    if (p.swingT > 0) {
      ctx.strokeStyle = 'rgba(255,233,168,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 46, p.facing - 0.9, p.facing + 0.9);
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
    const darkness = (1 - daylight) * 0.72 + (state.weather === 'rain' ? 0.06 : 0);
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
    hole(state.player.x, state.player.y, 235);
    for (const fire of state.fires) hole(fire.x, fire.y, FIRE_RADIUS + 130);
    for (const s of state.shelters) hole(s.x, s.y, 90);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(light, 0, 0, viewW, viewH);
    // Dusk warms the light before the dark settles in.
    if (daylight > 0 && daylight < 1) {
      ctx.fillStyle = `rgba(255,130,50,${(1 - daylight) * 0.1})`;
      ctx.fillRect(0, 0, viewW, viewH);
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
    // Sun or moon dial beside the clock.
    const cx = viewW / 2 - 92;
    const cy = pad + 12;
    if (phase === 'day') {
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#dfe6f2';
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
    ctx.textAlign = 'left';
    // Messages under the clock.
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    state.messages.forEach((m, i) => {
      ctx.globalAlpha = clamp(m.life, 0, 1);
      ctx.fillStyle = '#fff';
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 4;
      ctx.fillText(m.text, viewW / 2, pad + 66 + i * 20);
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
    // Build costs, so the choice is always in view.
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 3;
    ctx.fillText('1  Campfire — 5 wood, 3 stone      2  Shelter — 8 wood, 2 stone', 16, viewH - 20);
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · click swing · E gather · P pause · M mute', viewW - 16, viewH - 20);
    ctx.textAlign = 'left';
    ctx.shadowBlur = 0;
  }

  function drawHints(state) {
    const p = state.player;
    let hint = '';
    if (state.gatherTarget) {
      const kind = state.gatherTarget.kind;
      hint = kind === 'tree' ? 'Hold E — chop the pine' : kind === 'rock' ? 'Hold E — break stone' : 'Hold E — pick berries';
    } else {
      const fire = state.fires.find((f) => Math.hypot(f.x - p.x, f.y - p.y) < FIRE_RADIUS + 40);
      if (fire && state.inv.meat > 0) hint = 'Press 4 — cook raw meat at the fire';
      else if (state.inv.berry > 0 && p.hunger < 55) hint = 'Press 3 — eat berries';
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
    const { x, y } = panel(620, 400);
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
      'Gather wood, stone and berries by day. Build a campfire and a shelter.',
      'When night falls the wolves come — keep the fire between you and them.',
      'Eat to stay alive. Every dawn you see is another day survived.',
      '',
      'WASD / arrows — move      Mouse — aim      Click — swing the axe',
      'E — gather      1 — campfire      2 — shelter      3 — eat berries',
      '4 — cook meat at the fire      5 — eat cooked meat      P — pause',
    ];
    lines.forEach((line, i) => ctx.fillText(line, viewW / 2, y + 152 + i * 24));
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('Press SPACE or click to begin', viewW / 2, y + 356);
    if (best > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(`Best so far: ${best} day${best === 1 ? '' : 's'} survived`, viewW / 2, y + 382);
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
      `Wolves driven off: ${state.stats.wolvesDown}`,
      `Gathered: ${state.stats.gathered}  ·  Built: ${state.stats.built}  ·  Meals eaten: ${state.stats.eaten}`,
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
      for (const fire of state.fires) drawFire(fire, cam, state, daylight);
      for (const w of state.wolves) drawWolf(w, cam, daylight);
      if (screen !== SCREEN_TITLE) drawPlayer(state, cam, daylight);
      drawParticles(state, cam);
      drawRain(state, cam);
      drawNight(state, cam, daylight);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, daylight);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
    },
  };
}
