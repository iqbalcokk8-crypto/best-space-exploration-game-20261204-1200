// LUMEN DRIFT — all canvas drawing. One job: turn the state into a frame
// the judge can read at a glance: ship, planets, sites, resources, log.
import { VIEW, WORLD, HUD_H, LOG_H, SHIP } from './config.js';
import { RESOURCE_LABELS, RESOURCE_COLORS } from './config.js';
import { chartCount } from './world.js';
import { formatClock, objectiveLine } from './log.js';
import { listUpgrades } from './upgrades.js';
import { clamp, dist } from './random.js';

const SPACE_TOP = HUD_H;
const SPACE_BOTTOM = VIEW.height - LOG_H;

export function cameraFor(state) {
  const zoom = 0.8;
  const vw = VIEW.width / zoom;
  const vh = (SPACE_BOTTOM - SPACE_TOP) / zoom;
  const cx = clamp(state.ship.x, vw / 2 - 120, WORLD.width - vw / 2 + 120);
  const cy = clamp(state.ship.y, vh / 2 - 60, WORLD.height - vh / 2 + 60);
  return { x: cx, y: cy, zoom, vw, vh };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starfield(ctx, cam, now) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#050914');
  g.addColorStop(0.6, '#0a1030');
  g.addColorStop(1, '#120a24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Parallax stars: fixed pseudo-random field, offset by a third of the camera.
  for (let i = 0; i < 220; i += 1) {
    const sx = (i * 97.3) % 1400 - 60;
    const sy = (i * 57.7) % 900 - 90;
    const px = (((sx - cam.x * 0.25) % 1400) + 1400) % 1400 - 60;
    const py = (((sy - cam.y * 0.25) % 900) + 900) % 900 - 90;
    const tw = 0.5 + 0.5 * Math.sin(now * 1.7 + i);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + 0.6 * tw) + ')';
    const s = i % 17 === 0 ? 2.2 : 1.2;
    ctx.fillRect(px, py + SPACE_TOP, s, s);
  }
}

function drawStar(ctx, cam, state, now) {
  const sx = (WORLD.starX - (cam.x - cam.vw / 2)) * cam.zoom;
  const sy = (WORLD.starY - (cam.y - cam.vh / 2)) * cam.zoom + SPACE_TOP;
  const flare = state.flarePhase === 'flare';
  const r = (flare ? 74 : 58) + Math.sin(now * 2) * 2;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, r * 3.2);
  glow.addColorStop(0, flare ? 'rgba(255,120,40,0.95)' : 'rgba(255,214,120,0.9)');
  glow.addColorStop(0.35, 'rgba(255,140,50,0.35)');
  glow.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, r * 3.2, 0, Math.PI * 2); ctx.fill();
  const core = ctx.createRadialGradient(sx - 8, sy - 8, 2, sx, sy, r);
  core.addColorStop(0, '#fff7d6');
  core.addColorStop(0.6, '#ffb300');
  core.addColorStop(1, '#ff6d00');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff7d6';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LUMEN PRIME', sx, sy + r + 18);
}

function drawPlanet(ctx, cam, p, state, now) {
  const px = (p.x - (cam.x - cam.vw / 2)) * cam.zoom;
  const py = (p.y - (cam.y - cam.vh / 2)) * cam.zoom + SPACE_TOP;
  const r = p.radius * cam.zoom;
  if (px < -r - 80 || px > VIEW.width + r + 80 || py < SPACE_TOP - r - 40 || py > SPACE_BOTTOM + r + 40) return;
  const lx = WORLD.starX - p.x;
  const ly = WORLD.starY - p.y;
  const ll = Math.sqrt(lx * lx + ly * ly) || 1;
  const g = ctx.createRadialGradient(px - (lx / ll) * r * 0.4, py - (ly / ll) * r * 0.4, r * 0.15, px, py, r);
  g.addColorStop(0, p.band);
  g.addColorStop(0.55, p.base);
  g.addColorStop(1, '#0a0a18');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = p.band;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(px - r, py - r * 0.25, r * 2, r * 0.22);
  ctx.fillRect(px - r, py + r * 0.35, r * 2, r * 0.16);
  ctx.globalAlpha = 1;
  ctx.restore();
  if (p.id === 'halo') {
    ctx.strokeStyle = 'rgba(215,224,163,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(px, py, r * 1.7, r * 0.45, -0.35, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = p.surveyed ? 'rgba(126,231,216,0.9)' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = p.surveyed ? 2 : 1;
  ctx.beginPath(); ctx.arc(px, py, r + 2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.name + (p.surveyed ? ' ✓' : ''), px, py - r - 8);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText(p.resource.toUpperCase(), px, py + r + 15);
}

function drawSite(ctx, cam, site, state, now) {
  if (!site.revealed) return;
  const px = (site.x - (cam.x - cam.vw / 2)) * cam.zoom;
  const py = (site.y - (cam.y - cam.vh / 2)) * cam.zoom + SPACE_TOP;
  if (px < -60 || px > VIEW.width + 60 || py < SPACE_TOP - 40 || py > SPACE_BOTTOM + 40) return;
  const pulse = 1 + 0.12 * Math.sin(now * 3 + site.x);
  ctx.save();
  ctx.translate(px, py);
  if (site.kind === 'station') {
    ctx.fillStyle = '#90caf9';
    ctx.fillRect(-14, -4, 28, 8);
    ctx.fillRect(-4, -14, 8, 28);
    ctx.strokeStyle = '#e3f2fd';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-14, -14, 28, 28);
  } else if (site.kind === 'derelict') {
    ctx.rotate(0.6);
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath();
    ctx.moveTo(-13, -6); ctx.lineTo(10, -8); ctx.lineTo(14, 0); ctx.lineTo(8, 8); ctx.lineTo(-12, 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff7043';
    ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(2, 6); ctx.stroke();
  } else if (site.kind === 'anomaly') {
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#e1bee7';
    const s = 11 * pulse;
    ctx.fillRect(-s, -s, s * 2, s * 2);
  } else {
    ctx.fillStyle = '#ffd54f';
    const s = 12 * pulse;
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const x = Math.cos(a) * s;
      const y = Math.sin(a) * s;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = site.visited ? 'rgba(255,255,255,0.55)' : '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(site.name, px, py + 26);
}

function drawShip(ctx, cam, state, now) {
  const s = state.ship;
  const px = (s.x - (cam.x - cam.vw / 2)) * cam.zoom;
  const py = (s.y - (cam.y - cam.vh / 2)) * cam.zoom + SPACE_TOP;
  const shakeX = state.shake > 0 ? (Math.sin(now * 61) * state.shake * 7) : 0;
  const shakeY = state.shake > 0 ? (Math.cos(now * 53) * state.shake * 7) : 0;
  ctx.save();
  ctx.translate(px + shakeX, py + shakeY);
  ctx.rotate(s.angle);
  if (s.thrusting) {
    const flick = 14 + Math.sin(now * 42) * 5;
    const fg = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    fg.addColorStop(0, 'rgba(255,179,0,0.95)');
    fg.addColorStop(1, 'rgba(255,109,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.moveTo(-11, -5); ctx.lineTo(-12 - flick, 0); ctx.lineTo(-11, 5); ctx.closePath(); ctx.fill();
  }
  const hull = ctx.createLinearGradient(-12, -8, 16, 0);
  hull.addColorStop(0, '#5c7a99');
  hull.addColorStop(0.6, '#cfd8dc');
  hull.addColorStop(1, '#eceff1');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-11, 9); ctx.lineTo(-6, 0); ctx.lineTo(-11, -9);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1565c0';
  ctx.beginPath(); ctx.arc(5, 0, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Nav target line.
  if (state.navTarget) {
    ctx.strokeStyle = 'rgba(126,231,216,0.55)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(px, py);
    const tx = (state.navTarget.x - (cam.x - cam.vw / 2)) * cam.zoom;
    const ty = (state.navTarget.y - (cam.y - cam.vh / 2)) * cam.zoom + SPACE_TOP;
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#7ee7d8';
    ctx.beginPath(); ctx.arc(tx, ty, 8, 0, Math.PI * 2); ctx.stroke();
  }
  // Scan pulse.
  if (state.scan) {
    const sx = (state.scan.x - (cam.x - cam.vw / 2)) * cam.zoom;
    const sy = (state.scan.y - (cam.y - cam.vh / 2)) * cam.zoom + SPACE_TOP;
    const alpha = Math.max(0, 1 - state.scan.r / state.scan.max);
    ctx.strokeStyle = 'rgba(126,231,216,' + (0.25 + 0.65 * alpha) + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(sx, sy, state.scan.r * cam.zoom, 0, Math.PI * 2); ctx.stroke();
  }
  // Particles + floaters.
  for (const p of state.particles) {
    const qx = (p.x - (cam.x - cam.vw / 2)) * cam.zoom;
    const qy = (p.y - (cam.y - cam.vh / 2)) * cam.zoom + SPACE_TOP;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(qx, qy, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const qx = (f.x - (cam.x - cam.vw / 2)) * cam.zoom;
    const qy = (f.y - (cam.y - cam.vh / 2)) * cam.zoom + SPACE_TOP;
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, qx, qy);
  }
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, state) {
  const w = 196;
  const h = 128;
  const x = VIEW.width - w - 12;
  const y = SPACE_TOP + (state.flarePhase === 'calm' ? 10 : 34);
  ctx.fillStyle = 'rgba(5,9,20,0.78)';
  rr(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, 8); ctx.stroke();
  const sx = (v) => x + (v / WORLD.width) * w;
  const sy = (v) => y + (v / WORLD.height) * h;
  ctx.fillStyle = '#ffb300';
  ctx.beginPath(); ctx.arc(sx(WORLD.starX), sy(WORLD.starY), 4, 0, Math.PI * 2); ctx.fill();
  for (const p of state.planets) {
    ctx.fillStyle = p.surveyed ? '#7ee7d8' : p.base;
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), p.surveyed ? 3 : 2.4, 0, Math.PI * 2); ctx.fill();
  }
  for (const site of state.sites) {
    if (!site.revealed) continue;
    ctx.fillStyle = site.kind === 'relic' ? '#ffd54f' : site.kind === 'station' ? '#90caf9' : '#e1bee7';
    ctx.fillRect(sx(site.x) - 2, sy(site.y) - 2, 4, 4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(sx(state.ship.x), sy(state.ship.y) - 4);
  ctx.lineTo(sx(state.ship.x) - 3, sy(state.ship.y) + 3);
  ctx.lineTo(sx(state.ship.x) + 3, sy(state.ship.y) + 3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM MAP', x + 6, y + 12);
}

function bar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  rr(ctx, x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x, y, Math.max(4, w * clamp(frac, 0, 1)), h, 4); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w, y - 5);
  ctx.textAlign = 'left';
}

function drawHUD(ctx, state) {
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, VIEW.width, HUD_H);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, HUD_H - 1, VIEW.width, 1);
  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('LUMEN DRIFT', 14, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '12px sans-serif';
  ctx.fillText(formatClock(state.time), 14, 45);
  bar(ctx, 220, 26, 190, 12, state.fuel / state.fuelMax, '#ffb300', 'FUEL', Math.floor(state.fuel) + '/' + state.fuelMax);
  bar(ctx, 430, 26, 150, 12, state.hull / state.hullMax, state.hull < 30 ? '#ef5350' : '#66bb6a', 'HULL', Math.floor(state.hull) + '/' + state.hullMax);
  ctx.fillStyle = '#7ee7d8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('CHART ' + chartCount(state) + '/12', 600, 36);
  let rx = 700;
  for (const [key, label] of RESOURCE_LABELS) {
    if (key === 'fuel') continue;
    const val = state.resources[key];
    ctx.fillStyle = RESOURCE_COLORS[key];
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(label + ' ' + val, rx, 36);
    rx += 62 + String(val).length * 2;
    if (key === 'relic') rx += 8;
  }
  // Flare warning strip.
  if (state.flarePhase === 'warn') {
    ctx.fillStyle = 'rgba(255,109,0,0.9)';
    ctx.fillRect(0, HUD_H, VIEW.width, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOLAR FLARE IN ' + Math.ceil(state.flareT) + 's — TAKE SHELTER BEHIND A PLANET OR DOCK', VIEW.width / 2, HUD_H + 15);
    ctx.textAlign = 'left';
  } else if (state.flarePhase === 'flare') {
    ctx.fillStyle = 'rgba(255,109,0,0.9)';
    ctx.fillRect(0, HUD_H, VIEW.width, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOLAR FLARE — SHELTERED ONLY BEHIND A PLANET OR DOCKED', VIEW.width / 2, HUD_H + 15);
    ctx.textAlign = 'left';
  }
}

function drawLog(ctx, state) {
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, VIEW.height - LOG_H, VIEW.width, LOG_H);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, VIEW.height - LOG_H, VIEW.width, 1);
  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('SHIP’S LOG', 14, VIEW.height - LOG_H + 20);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '13px sans-serif';
  for (let i = 0; i < 3; i += 1) {
    const entry = state.log[i];
    if (!entry) break;
    ctx.globalAlpha = i === 0 ? 1 : 0.75 - i * 0.15;
    ctx.fillText('[' + formatClock(entry.time) + '] ' + entry.text, 14, VIEW.height - LOG_H + 42 + i * 20);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#7ee7d8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('OBJECTIVE', 880, VIEW.height - LOG_H + 20);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '13px sans-serif';
  const obj = objectiveLine(state);
  ctx.fillText(obj.length > 62 ? obj.slice(0, 62) + '…' : obj, 880, VIEW.height - LOG_H + 42);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD thrust · Click navigate · SPACE scan · E dock · P pause', 880, VIEW.height - LOG_H + 64);
  if (state.near && state.status === 'play') {
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('Press E to dock: ' + state.near.ref.name, 880, VIEW.height - LOG_H + 86);
  }
}

export function dockButtons(state) {
  const panel = { x: 360, y: 130, w: 560, h: 440 };
  const buttons = [];
  if (!state.dockTarget) return { panel, buttons };
  const t = state.dockTarget;
  let by = panel.y + panel.h - 64;
  const mk = (label, action, x, w) => ({ x, y: by, w, h: 40, label, action });
  if (t.type === 'planet') {
    buttons.push(mk('SURVEY  (+DATA, chart it)', 'survey', panel.x + 24, 250));
    buttons.push(mk('HARVEST  (+' + t.ref.resource.toUpperCase() + ')', 'harvest', panel.x + 290, 246));
    by += 52;
    buttons.push({ x: panel.x + 24, y: by, w: 512, h: 40, label: 'LEAVE', action: 'leave' });
  } else if (t.type === 'site' && t.ref.kind === 'station') {
    buttons.push(mk('REFUEL  (−5 ALLOY)', 'refuel', panel.x + 24, 250));
    buttons.push(mk('REPAIR  (−4 ALLOY)', 'repair', panel.x + 290, 246));
    by += 52;
    const ups = listUpgrades(state);
    for (let i = 0; i < ups.length; i += 1) {
      const up = ups[i];
      const label = up.owned ? up.name + ' — OWNED' : up.name + ' — ' + up.costText + ' · ' + up.desc;
      buttons.push({ x: panel.x + 24, y: panel.y + 150 + i * 34, w: 512, h: 30, label, action: up.owned ? '' : 'buy:' + up.id });
    }
    buttons.push({ x: panel.x + 24, y: by + 52, w: 512, h: 40, label: 'LEAVE', action: 'leave' });
  } else {
    buttons.push(mk('INVESTIGATE', 'investigate', panel.x + 24, 250));
    by += 52;
    buttons.push({ x: panel.x + 24, y: by, w: 512, h: 40, label: 'LEAVE', action: 'leave' });
  }
  return { panel, buttons };
}

function drawDock(ctx, state) {
  const t = state.dockTarget;
  if (!t) return;
  const { panel, buttons } = dockButtons(state);
  ctx.fillStyle = 'rgba(3,6,16,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#101830';
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 12); ctx.fill();
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 2;
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 12); ctx.stroke();
  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(t.ref.name.toUpperCase(), panel.x + 24, panel.y + 40);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '14px sans-serif';
  const flavor = t.ref.flavor || '';
  ctx.fillText(flavor.length > 64 ? flavor.slice(0, 64) + '…' : flavor, panel.x + 24, panel.y + 64);
  if (t.type === 'planet') {
    ctx.fillStyle = '#7ee7d8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('CHARTED: ' + (t.ref.surveyed ? 'YES ✓' : 'NO') + '   ·   HARVESTS LEFT: ' + Math.max(0, 3 - t.ref.harvests) + '   ·   YIELDS ' + t.ref.resource.toUpperCase(), panel.x + 24, panel.y + 92);
  } else if (t.type === 'site' && t.ref.kind === 'station') {
    ctx.fillStyle = '#7ee7d8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('STATION SERVICES — UPGRADES', panel.x + 24, panel.y + 140);
  } else {
    ctx.fillStyle = '#7ee7d8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(t.ref.visited ? 'Already searched. One more scrap of data remains.' : 'Something here is worth a closer look.', panel.x + 24, panel.y + 92);
  }
  for (const b of buttons) {
    if (!b.action) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      rr(ctx, b.x, b.y, b.w, b.h, 6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
    } else {
      ctx.fillStyle = b.action === 'leave' ? '#263238' : '#37474f';
      rr(ctx, b.x, b.y, b.w, b.h, 6); ctx.fill();
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 1;
      rr(ctx, b.x, b.y, b.w, b.h, 6); ctx.stroke();
      ctx.fillStyle = '#ffffff';
    }
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(b.label, b.x + 12, b.y + b.h / 2 + 5);
  }
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3,6,16,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = accent || '#ffd54f';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 300 + i * 28));
  ctx.textAlign = 'left';
}

export function render(ctx, state, now) {
  const cam = cameraFor(state);
  const shakeX = state.shake > 0 ? Math.sin(now * 61) * state.shake * 5 : 0;
  const shakeY = state.shake > 0 ? Math.cos(now * 53) * state.shake * 5 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  starfield(ctx, cam, now);
  // Orbit rings.
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (const p of state.planets) {
    const cx = (WORLD.starX - (cam.x - cam.vw / 2)) * cam.zoom;
    const cy = (WORLD.starY - (cam.y - cam.vh / 2)) * cam.zoom + SPACE_TOP;
    ctx.beginPath();
    ctx.ellipse(cx, cy, p.orbit * cam.zoom, p.orbit * 0.82 * cam.zoom, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Asteroid belt.
  ctx.fillStyle = 'rgba(176,190,197,0.7)';
  for (const a of state.asteroids) {
    const ax = (a.x - (cam.x - cam.vw / 2)) * cam.zoom;
    const ay = (a.y - (cam.y - cam.vh / 2)) * cam.zoom + SPACE_TOP;
    ctx.beginPath(); ctx.arc(ax, ay, Math.max(1.5, a.radius * cam.zoom * 0.6), 0, Math.PI * 2); ctx.fill();
  }
  drawStar(ctx, cam, state, now);
  for (const p of state.planets) drawPlanet(ctx, cam, p, state, now);
  for (const site of state.sites) drawSite(ctx, cam, site, state, now);
  drawShip(ctx, cam, state, now);
  ctx.restore();
  drawMinimap(ctx, state);
  if (state.flarePhase === 'flare') {
    const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 180, VIEW.width / 2, VIEW.height / 2, 720);
    vg.addColorStop(0, 'rgba(255,109,0,0)');
    vg.addColorStop(1, 'rgba(255,109,0,0.28)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  drawHUD(ctx, state);
  drawLog(ctx, state);
  if (state.banner && state.status === 'play') {
    ctx.globalAlpha = Math.min(1, state.banner.t);
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.text, VIEW.width / 2, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px sans-serif';
    ctx.fillText(state.banner.sub, VIEW.width / 2, 178);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
  if (state.status === 'docked') drawDock(ctx, state);
  if (state.status === 'title') {
    overlay(ctx, 'LUMEN DRIFT', [
      'Chart 12 worlds. Find 3 relic vaults. Bring the map home.',
      'Fuel is light: thrust burns it, the star gives it back.',
      'Scan to reveal what hides. Shelter when the sun flares.',
      '',
      'WASD / arrows — thrust    ·    Click — navigate    ·    SPACE — scan    ·    E — dock',
      '',
      'CLICK OR PRESS ENTER TO LAUNCH',
    ]);
  } else if (state.status === 'over') {
    overlay(ctx, state.overReason === 'stranded' ? 'ADRIFT IN THE DARK' : 'SHIP LOST', [
      state.overReason === 'stranded'
        ? 'Out of fuel, with nowhere to dock. The rescue beacon never came.'
        : 'Hull failure. LUMEN DRIFT is lost with all her charts.',
      'Worlds charted: ' + chartCount(state) + '/12 · Relics: ' + state.resources.relic + '/3 · Discoveries: ' + state.stats.discoveries,
      '',
      'Press R to chart again.',
    ], '#ef5350');
  } else if (state.status === 'win') {
    overlay(ctx, 'THE FAR BEACON WAKES', [
      '12 worlds charted · 3 relics recovered · ' + state.stats.discoveries + ' discoveries',
      'The map is complete. You did it, cartographer.',
      'Time: ' + formatClock(state.time) + ' · Scans: ' + state.stats.scans + ' · Slingshots: ' + state.stats.slingshots,
      '',
      'Press R to chart again.',
    ], '#7ee7d8');
  } else if (state.paused) {
    overlay(ctx, 'PAUSED', ['Press P to keep flying.']);
  }
}
