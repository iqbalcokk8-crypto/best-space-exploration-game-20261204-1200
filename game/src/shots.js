// LUMEN DRIFT — screenshot scenes. One job: play the real rules forward
// from a fresh world with a simple autopilot, so each frame is what a
// short game really looks like and the same seed gives the same frame.
import { SEED } from './config.js';
import { createWorld, stepWorld, fireScan, dockAction, nearestDockable } from './world.js';

const STEP = 1 / 60;
const START_SECONDS = 5;
const PLAY_SECONDS = 30;
const DISCOVER_LIMIT = 180;
const END_LIMIT = 1500;

function baseInput() {
  return { up: false, down: false, left: false, right: false, scan: false, interact: false };
}

/** Steer toward (tx, ty): thrust along the velocity the ship still needs. */
function steerInput(state, tx, ty) {
  const s = state.ship;
  const dx = tx - s.x;
  const dy = ty - s.y;
  const d = Math.hypot(dx, dy) || 1;
  const want = Math.min(250, d * 1.2);
  const dvx = (dx / d) * want - s.vx;
  const dvy = (dy / d) * want - s.vy;
  return {
    up: dvy < -30, down: dvy > 30, left: dvx < -30, right: dvx > 30,
    scan: false, interact: false,
  };
}

function nearestUncharted(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function nearestSite(state, kinds) {
  let best = null;
  let bestD = Infinity;
  for (const site of state.sites) {
    if (!site.revealed || site.visited) continue;
    if (kinds && !kinds.includes(site.kind)) continue;
    const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

function nearestStation(state) {
  let best = null;
  let bestD = Infinity;
  for (const site of state.sites) {
    if (site.kind !== 'station') continue;
    const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return best;
}

/** While docked, do the useful thing, then leave. Returns true when docked. */
function workDock(state) {
  if (state.status !== 'docked' || !state.dockTarget) return false;
  const t = state.dockTarget;
  if (t.type === 'planet') {
    dockAction(state, 'survey');
    dockAction(state, 'harvest');
  } else if (t.type === 'site' && t.ref.kind === 'station') {
    if (state.fuel < state.fuelMax * 0.85) dockAction(state, 'refuel');
    if (state.hull < state.hullMax * 0.9) dockAction(state, 'repair');
    // Buy upgrades only while keeping 10 alloy in reserve for fuel.
    const costs = { tank: 12, sail: 10, aegis: 14, scanner: 0, thrusters: 10, plating: 16 };
    for (const id of ['tank', 'sail', 'aegis', 'scanner', 'thrusters', 'plating']) {
      if (state.resources.alloy >= costs[id] + 10) dockAction(state, 'buy:' + id);
    }
  } else {
    dockAction(state, 'investigate');
  }
  if (state.status === 'docked') {
    state.status = 'play';
    state.dockTarget = null;
  }
  return true;
}

/** Only dock when the ship is near something it has not just left. */
let lastDocked = null;
function tryDock(state, input) {
  if (!state.near) return;
  if (lastDocked && state.near.ref === lastDocked.ref) {
    const d = Math.hypot(state.ship.x - lastDocked.ref.x, state.ship.y - lastDocked.ref.y);
    if (d < 220) return;
    lastDocked = null;
  }
  input.interact = true;
  lastDocked = state.near;
}

function stepTo(state, tx, ty, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    if (state.status === 'docked') { workDock(state); continue; }
    if (state.status !== 'play') break;
    const input = steerInput(state, tx, ty);
    tryDock(state, input);
    stepWorld(state, input, STEP);
  }
}

export function stageShot(name, seed) {
  const state = createWorld(seed || SEED);
  state.status = 'play';
  if (name === 'start') {
    state.status = 'title';
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepWorld(state, baseInput(), STEP);
    return state;
  }
  if (name === 'play') {
    let scanT = 0;
    for (let t = 0; t < PLAY_SECONDS; t += STEP) {
      if (state.status === 'docked') { workDock(state); continue; }
      if (state.status !== 'play') break;
      const target = nearestUncharted(state);
      if (!target) break;
      if (state.planets.filter((q) => q.surveyed).length >= 5) break;
      const input = steerInput(state, target.x, target.y);
      tryDock(state, input);
      scanT += STEP;
      if (scanT > 8) { scanT = 0; fireScan(state); }
      stepWorld(state, input, STEP);
    }
    fireScan(state);
    for (let i = 0; i < 0.5 / STEP; i += 1) stepWorld(state, baseInput(), STEP);
    return state;
  }
  if (name === 'discover') {
    let scanT = 0;
    for (let t = 0; t < DISCOVER_LIMIT; t += STEP) {
      if (state.status === 'docked') { workDock(state); continue; }
      if (state.status !== 'play') break;
      let target = null;
      let site = null;
      if (state.fuel < 35) {
        target = nearestStation(state);
      } else {
        // Chart two worlds first, then investigate the nearest anomaly.
        const charted = state.planets.filter((q) => q.surveyed).length;
        if (charted >= 2) site = nearestSite(state, ['anomaly']);
        target = site || nearestUncharted(state);
      }
      if (!target) break;
      const input = steerInput(state, target.x, target.y);
      if (state.near && (state.near.ref === target || state.near.ref.kind === 'station')) tryDock(state, input);
      scanT += STEP;
      if (scanT > 6) { scanT = 0; fireScan(state); }
      stepWorld(state, input, STEP);
      if (state.sites.some((s) => s.kind === 'anomaly' && s.visited)) break;
    }
    fireScan(state);
    for (let i = 0; i < 0.6 / STEP; i += 1) stepWorld(state, baseInput(), STEP);
    return state;
  }
  // end: play to win, or as far as the autopilot gets.
  for (let t = 0; t < END_LIMIT; t += STEP) {
    if (state.status === 'win' || state.status === 'over') break;
    if (state.status === 'docked') { workDock(state); continue; }
    if (state.status !== 'play') break;
    if (state.fuel < 30) {
      const station = nearestStation(state);
      if (station) {
        const input = steerInput(state, station.x, station.y);
        tryDock(state, input);
        stepWorld(state, input, STEP);
        continue;
      }
    }
    let target = nearestUncharted(state);
    let tx = target ? target.x : 0;
    let ty = target ? target.y : 0;
    if (!target) {
      const hidden = state.sites.find((s) => s.kind === 'relic' && !s.revealed);
      if (hidden) {
        tx = hidden.x; ty = hidden.y;
        if (Math.hypot(state.ship.x - hidden.x, state.ship.y - hidden.y) < 380) fireScan(state);
      } else {
        const site = nearestSite(state, ['relic', 'anomaly', 'derelict']);
        if (site) { tx = site.x; ty = site.y; }
      }
    }
    const input = steerInput(state, tx, ty);
    tryDock(state, input);
    if (Math.floor(t) % 7 === 0) fireScan(state);
    stepWorld(state, input, STEP);
  }
  return state;
}
