// LUMEN DRIFT — the simulation. One job: the rules of the star system.
// Physics, fuel, scanning, docking, flares, asteroids, winning and losing.
import { WORLD, SHIP, FUEL, FLARE, ASTEROIDS, PLANETS, SITES, UPGRADES, SEED } from './config.js';
import { mulberry32, range, clamp, dist } from './random.js';
import { addLog } from './log.js';

const GRAVITY_STAR = 2200000;
const GRAVITY_GIANT = 620000;
const BELT_IN = 735;
const BELT_OUT = 790;

export function planetPos(p, time) {
  const a = p.angle + p.speed * time;
  return { x: WORLD.starX + Math.cos(a) * p.orbit, y: WORLD.starY + Math.sin(a) * p.orbit * 0.82 };
}

export function createWorld(seed) {
  const rng = mulberry32(seed || SEED);
  const planets = PLANETS.map((p) => ({ ...p, surveyed: false, harvests: 0, x: 0, y: 0 }));
  const sites = SITES.map((s) => ({ ...s, found: !s.hidden, visited: false, revealed: !s.hidden }));
  const asteroids = [];
  for (let i = 0; i < ASTEROIDS; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = range(rng, BELT_IN, BELT_OUT);
    asteroids.push({
      angle: a, orbit: r, speed: range(rng, 0.004, 0.009), radius: range(rng, 6, 15),
      x: 0, y: 0, hitCooldown: 0,
    });
  }
  const state = {
    seed: seed || SEED, rng, time: 0, status: 'title', paused: false,
    ship: { x: 830, y: 540, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: FUEL.start, fuelMax: FUEL.max, hull: 100, hullMax: 100,
    resources: { alloy: 4, xeno: 0, data: 0, biomass: 0, relic: 0 },
    planets, sites, asteroids,
    scan: null, scanCooldown: 0, navTarget: null,
    upgrades: new Set(), log: [], particles: [], floaters: [],
    shake: 0, hitStop: 0, banner: null, dockTarget: null, near: null,
    strandedT: 0, stats: { scans: 0, docks: 0, slingshots: 0, discoveries: 0 },
    slingCooldown: 0,
  };
  for (const p of planets) { const pos = planetPos(p, 0); p.x = pos.x; p.y = pos.y; }
  for (const a of asteroids) {
    a.x = WORLD.starX + Math.cos(a.angle) * a.orbit;
    a.y = WORLD.starY + Math.sin(a.angle) * a.orbit * 0.82;
  }
  addLog(state, 'Launch from Haven Ring. Chart the 12 worlds, find the 3 relic vaults.');
  addLog(state, 'Fuel is light: thrust burns it, the star gives it back. Scan to reveal what hides.');
  return state;
}

export function chartCount(state) {
  return state.planets.filter((p) => p.surveyed).length;
}

function shelteredBy(state) {
  const s = state.ship;
  for (const p of state.planets) {
    const dStar = dist(WORLD.starX, WORLD.starY, p.x, p.y);
    const dShip = dist(WORLD.starX, WORLD.starY, s.x, s.y);
    if (dShip <= dStar) continue;
    const aStar = Math.atan2(p.y - WORLD.starY, p.x - WORLD.starX);
    const aShip = Math.atan2(s.y - WORLD.starY, s.x - WORLD.starX);
    let diff = Math.abs(aStar - aShip);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < 0.14 && dist(s.x, s.y, p.x, p.y) < p.radius + 140) return p;
  }
  return null;
}

function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = state.rng() * Math.PI * 2;
    const v = range(state.rng, speed * 0.4, speed);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: range(state.rng, 0.4, 0.9), max: 0.9, color, size: range(state.rng, 1.5, 3.5) });
  }
  if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
}

export function floater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || '#ffffff', life: 1.6 });
  if (state.floaters.length > 24) state.floaters.shift();
}

function banner(state, text, sub) {
  state.banner = { text, sub: sub || '', t: 3.2 };
}

export function nearestDockable(state) {
  const s = state.ship;
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    const d = dist(s.x, s.y, p.x, p.y) - p.radius;
    if (d < bestD) { bestD = d; best = { type: 'planet', ref: p, d }; }
  }
  for (const site of state.sites) {
    if (!site.revealed) continue;
    const d = dist(s.x, s.y, site.x, site.y) - site.radius;
    if (d < bestD) { bestD = d; best = { type: 'site', ref: site, d }; }
  }
  return bestD < 64 ? best : null;
}

export function fireScan(state) {
  if (state.scanCooldown > 0 || state.fuel < FUEL.scanCost || state.status !== 'play') return false;
  state.fuel -= FUEL.scanCost;
  state.scanCooldown = state.upgrades.has('scanner') ? 2 : FUEL.scanCooldown;
  const radius = state.upgrades.has('scanner') ? 650 : FUEL.scanRadius;
  state.scan = { x: state.ship.x, y: state.ship.y, r: 0, max: radius };
  state.stats.scans += 1;
  return true;
}

function revealByScan(state) {
  const scan = state.scan;
  for (const site of state.sites) {
    if (site.revealed) continue;
    if (dist(scan.x, scan.y, site.x, site.y) <= scan.r) {
      site.revealed = true;
      site.found = true;
      state.stats.discoveries += 1;
      addLog(state, 'Scan found ' + site.name + ' — ' + site.flavor);
      floater(state, site.x, site.y - 24, 'FOUND: ' + site.name, '#7ee7d8');
      burst(state, site.x, site.y, '#7ee7d8', 14, 60);
    }
  }
}

export function dockAction(state, action) {
  const target = state.dockTarget;
  if (!target) return;
  const res = state.resources;
  if (target.type === 'planet') {
    const p = target.ref;
    if (action === 'survey') {
      if (!p.surveyed) {
        p.surveyed = true;
        res.data += p.yield;
        addLog(state, 'Charted ' + p.name + ' (+' + p.yield + ' DATA) — ' + p.flavor);
        floater(state, p.x, p.y - p.radius - 14, 'CHARTED: ' + p.name, '#64b5f6');
        banner(state, 'WORLD CHARTED', p.name + ' · ' + chartCount(state) + '/12 worlds');
        state.hitStop = 0.09;
        state.shake = Math.max(state.shake, 0.25);
        burst(state, p.x, p.y, '#64b5f6', 18, 70);
        state.stats.discoveries += 1;
      } else {
        res.data += 1;
        addLog(state, 'Re-surveyed ' + p.name + ' (+1 DATA). Nothing new under its sun.');
      }
    } else if (action === 'harvest') {
      if (p.harvests >= 3) { addLog(state, p.name + ' is tapped out. Its veins are empty.'); return; }
      const gain = Math.max(2, p.yield - p.harvests * 2);
      p.harvests += 1;
      res[p.resource] += gain;
      addLog(state, 'Harvested ' + p.name + ' (+' + gain + ' ' + p.resource.toUpperCase() + ').');
      floater(state, p.x, p.y - p.radius - 14, '+' + gain + ' ' + p.resource.toUpperCase(), '#ffb300');
      if (state.rng() < 0.25) {
        state.hull = Math.max(1, state.hull - 3);
        addLog(state, 'Rough landing on ' + p.name + ' (−3 HULL).');
      }
    }
  } else if (target.type === 'site') {
    const site = target.ref;
    if (site.kind === 'station') {
      if (action === 'refuel') {
        if (res.alloy >= 5) { res.alloy -= 5; state.fuel = state.fuelMax; addLog(state, 'Refuelled at ' + site.name + ' (−5 ALLOY). Tanks full.'); }
        else if (res.alloy > 0) { const gain = res.alloy * 8; res.alloy = 0; state.fuel = Math.min(state.fuelMax, state.fuel + gain); addLog(state, 'Traded the last alloy for fuel (+' + gain + ' FUEL).'); }
        else addLog(state, 'No alloy to trade. Harvest a world first.');
      } else if (action === 'repair') {
        if (res.alloy >= 4) { res.alloy -= 4; state.hull = state.hullMax; addLog(state, 'Hull patched at ' + site.name + ' (−4 ALLOY).'); }
        else addLog(state, 'Repairs need 4 ALLOY. You have ' + res.alloy + '.');
      } else if (action.startsWith('buy:')) {
        const id = action.slice(4);
        const up = UPGRADES.find((u) => u.id === id);
        if (!up || state.upgrades.has(id)) return;
        const afford = Object.entries(up.cost).every(([k, v]) => res[k] >= v);
        if (!afford) { addLog(state, 'Cannot afford ' + up.name + ' yet.'); return; }
        for (const [k, v] of Object.entries(up.cost)) res[k] -= v;
        up.apply(state);
        if (id !== 'tank' && id !== 'plating') state.upgrades.add(id);
        addLog(state, 'Installed ' + up.name + ' — ' + up.desc + '.');
        floater(state, state.ship.x, state.ship.y - 24, up.name + ' INSTALLED', '#e1bee7');
      }
    } else if (action === 'investigate') {
      if (site.visited) { res.data += 1; addLog(state, site.name + ' gives up one more scrap of data (+1 DATA).'); return; }
      site.visited = true;
      state.stats.discoveries += 1;
      if (site.kind === 'derelict') {
        const alloy = 4 + Math.floor(state.rng() * 5);
        res.alloy += alloy; res.data += 2;
        addLog(state, 'Boarded ' + site.name + ' (+' + alloy + ' ALLOY, +2 DATA) — ' + site.flavor);
        floater(state, site.x, site.y - 22, '+' + alloy + ' ALLOY', '#b0bec5');
      } else if (site.kind === 'anomaly') {
        res.data += 4;
        const hidden = state.sites.filter((s) => s.kind === 'relic' && !s.revealed);
        const hint = hidden.length > 0 ? ' The scan hums toward ' + hidden[0].name + '.' : ' The vaults are all found.';
        addLog(state, 'Studied ' + site.name + ' (+4 DATA) — ' + site.flavor + hint);
        banner(state, 'ANOMALY LOGGED', site.name);
        state.hitStop = 0.09;
        burst(state, site.x, site.y, '#e1bee7', 20, 80);
      } else if (site.kind === 'relic') {
        res.relic += 1;
        addLog(state, 'RELIC RECOVERED: ' + site.name + ' (' + res.relic + '/3) — ' + site.flavor);
        banner(state, 'RELIC RECOVERED', site.name + ' · ' + res.relic + '/3');
        floater(state, site.x, site.y - 24, 'RELIC ' + res.relic + '/3', '#e1bee7');
        state.hitStop = 0.14;
        state.shake = Math.max(state.shake, 0.5);
        burst(state, site.x, site.y, '#e1bee7', 30, 110);
      }
    }
  }
  if (chartCount(state) >= 12 && state.resources.relic >= 3 && (state.status === 'play' || state.status === 'docked')) {
    state.status = 'win';
    banner(state, 'THE FAR BEACON WAKES', '12 worlds charted · 3 relics recovered');
    addLog(state, 'The Far Beacon wakes. The map is complete. You did it, cartographer.');
  }
}

export function stepWorld(state, input, dt) {
  // Particles and banners always age, even on menus.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.life -= dt;
    f.y -= 22 * dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  if (state.banner) { state.banner.t -= dt; if (state.banner.t <= 0) state.banner = null; }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.4);
  if (state.scanCooldown > 0) state.scanCooldown -= dt;
  if (state.slingCooldown > 0) state.slingCooldown -= dt;
  if (state.status !== 'play') return;

  state.time += dt;
  const ship = state.ship;

  for (const p of state.planets) { const pos = planetPos(p, state.time); p.x = pos.x; p.y = pos.y; }
  for (const a of state.asteroids) {
    a.angle += a.speed * dt;
    a.x = WORLD.starX + Math.cos(a.angle) * a.orbit;
    a.y = WORLD.starY + Math.sin(a.angle) * a.orbit * 0.82;
    if (a.hitCooldown > 0) a.hitCooldown -= dt;
  }

  // Flare cycle: warn for the last 10s of the period, flare for the first 10s after.
  const cycle = state.time % FLARE.period;
  const flaring = cycle < FLARE.duration;
  const warning = !flaring && cycle >= FLARE.period - FLARE.warn;
  state.flarePhase = flaring ? 'flare' : warning ? 'warn' : 'calm';
  state.flareT = flaring ? FLARE.duration - cycle : warning ? FLARE.period - cycle : 0;
  if (flaring) {
    const shelter = shelteredBy(state);
    if (!shelter) {
      const drain = FLARE.hullDrain * (state.upgrades.has('aegis') ? 0.5 : 1);
      state.hull -= drain * dt;
      if (state.rng() < dt * 2) burst(state, ship.x, ship.y, '#ff7043', 2, 40);
    }
  }

  // Steering: keys win; otherwise the mouse nav target steers the ship.
  let ax = 0;
  let ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (ax === 0 && ay === 0 && state.navTarget) {
    const d = dist(ship.x, ship.y, state.navTarget.x, state.navTarget.y);
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (d < 30) {
      state.navTarget = null;
      ax = -ship.vx / 120; ay = -ship.vy / 120;
    } else {
      const want = Math.atan2(state.navTarget.y - ship.y, state.navTarget.x - ship.x);
      const tx = Math.cos(want);
      const ty = Math.sin(want);
      const dot = (ship.vx * tx + ship.vy * ty) / Math.max(1, speed);
      if (speed > 300 && dot > 0.9) { ax = 0; ay = 0; }
      else { ax = tx; ay = ty; }
    }
  }
  const mag = Math.sqrt(ax * ax + ay * ay);
  if (mag > 1) { ax /= mag; ay /= mag; }
  const thrust = mag > 0.05 && state.fuel > 0;
  ship.thrusting = thrust;
  if (thrust) {
    const power = SHIP.accel * (state.upgrades.has('thrusters') ? 1.35 : 1);
    ship.vx += ax * power * dt;
    ship.vy += ay * power * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.thrustFuelPerSec * dt);
    ship.angle = Math.atan2(ay, ax);
    const bx = ship.x - Math.cos(ship.angle) * 14;
    const by = ship.y - Math.sin(ship.angle) * 14;
    state.particles.push({ x: bx, y: by, vx: -Math.cos(ship.angle) * 90 + range(state.rng, -14, 14), vy: -Math.sin(ship.angle) * 90 + range(state.rng, -14, 14), life: 0.35, max: 0.35, color: '#ffb300', size: 2.5 });
  }

  // Gravity: the star and the two gas giants bend every route.
  const pull = (cx, cy, g, minD) => {
    const dx = cx - ship.x;
    const dy = cy - ship.y;
    const d = Math.max(minD, Math.sqrt(dx * dx + dy * dy));
    const a = Math.min(170, g / (d * d));
    ship.vx += (dx / d) * a * dt;
    ship.vy += (dy / d) * a * dt;
    return a;
  };
  pull(WORLD.starX, WORLD.starY, GRAVITY_STAR, 90);
  const myrrh = state.planets.find((p) => p.id === 'myrrh');
  const halo = state.planets.find((p) => p.id === 'halo');
  if (myrrh) pull(myrrh.x, myrrh.y, GRAVITY_GIANT, 70);
  if (halo) pull(halo.x, halo.y, GRAVITY_GIANT, 70);

  // Slingshot: screaming past a giant at speed is a free ride worth logging.
  const speedNow = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (state.slingCooldown <= 0 && speedNow > 380) {
    for (const g of [myrrh, halo]) {
      if (g && dist(ship.x, ship.y, g.x, g.y) < g.radius + 90) {
        state.slingCooldown = 8;
        state.stats.slingshots += 1;
        addLog(state, 'SLINGSHOT around ' + g.name + ' — free speed, no fuel burned.');
        floater(state, ship.x, ship.y - 24, 'SLINGSHOT!', '#ffd54f');
        break;
      }
    }
  }

  // Solar sail + scooping: light itself refuels you, if you fly for it.
  const dStar = dist(ship.x, ship.y, WORLD.starX, WORLD.starY);
  if (state.upgrades.has('sail') && dStar < 280) state.fuel = Math.min(state.fuelMax, state.fuel + 6 * dt);
  for (const g of [myrrh, halo]) {
    if (g && dist(ship.x, ship.y, g.x, g.y) < g.radius + 60 && speedNow < 220) {
      state.fuel = Math.min(state.fuelMax, state.fuel + 3 * dt);
    }
  }

  const dragF = Math.exp(-SHIP.drag * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  const sp = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (sp > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / sp; ship.vy *= SHIP.maxSpeed / sp; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Asteroid hits.
  for (const a of state.asteroids) {
    if (a.hitCooldown > 0) continue;
    if (dist(ship.x, ship.y, a.x, a.y) < a.radius + SHIP.radius) {
      a.hitCooldown = 1.2;
      const dmg = state.upgrades.has('aegis') ? 4 : 8;
      state.hull -= dmg;
      state.shake = Math.max(state.shake, 0.6);
      state.hitStop = 0.06;
      ship.vx *= -0.4; ship.vy *= -0.4;
      addLog(state, 'Asteroid strike (−' + dmg + ' HULL). The belt does not forgive.');
      burst(state, ship.x, ship.y, '#ff7043', 16, 120);
    }
  }

  // Scan pulse expands and reveals what hides.
  if (state.scan) {
    state.scan.r += 520 * dt;
    revealByScan(state);
    if (state.scan.r >= state.scan.max) state.scan = null;
  }
  if (input.scan) fireScan(state);

  state.near = nearestDockable(state);
  if (input.interact && state.near && state.status === 'play') {
    state.dockTarget = state.near;
    state.status = 'docked';
    state.stats.docks += 1;
    const t = state.near;
    addLog(state, 'Docked: ' + t.ref.name + '.');
  }

  // Stranded: out of fuel, adrift, nowhere to dock.
  if (state.fuel <= 0 && !state.near) {
    const spd = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (spd < 12) {
      state.strandedT += dt;
      if (state.strandedT > 4) {
        state.status = 'over';
        state.overReason = 'stranded';
        addLog(state, 'Out of fuel, adrift in the dark. The rescue beacon never came.');
      }
    } else state.strandedT = 0;
  } else state.strandedT = 0;

  if (state.hull <= 0) {
    state.hull = 0;
    state.status = 'over';
    state.overReason = 'destroyed';
    burst(state, ship.x, ship.y, '#ff7043', 40, 180);
    addLog(state, 'Hull failure. LUMEN DRIFT is lost with all her charts.');
  }
}
