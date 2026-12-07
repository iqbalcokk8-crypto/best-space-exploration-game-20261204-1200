// LUMEN DRIFT — tuning and content tables. One job: every number and name
// the world, the renderer and the shots agree on, in one place.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2000, height: 1300, starX: 1000, starY: 650 };
export const HUD_H = 58;
export const LOG_H = 108;
export const SEED = 20261204;

export const SHIP = {
  accel: 260, drag: 0.22, maxSpeed: 360, radius: 11,
  thrustFuelPerSec: 7.5, dockRange: 78,
};
export const FUEL = { start: 100, max: 100, scanCost: 4, scanCooldown: 3, scanRadius: 430 };
export const FLARE = { period: 78, warn: 10, duration: 10, hullDrain: 2.2 };
export const ASTEROIDS = 26;
export const WIN = { planets: 12, relics: 3 };

// Twelve worlds, each with its own look, resource and story line.
export const PLANETS = [
  { id: 'ember', name: 'Ember', orbit: 175, angle: 0.4, speed: 0.011, radius: 30, base: '#c33d12', band: '#f08a1d', resource: 'alloy', yield: 6, flavor: 'Rivers of glass run under a black crust.' },
  { id: 'verdana', name: 'Verdana', orbit: 225, angle: 2.1, speed: 0.009, radius: 34, base: '#2e7d32', band: '#7dc383', resource: 'biomass', yield: 6, flavor: 'A jungle that sings back when you scan it.' },
  { id: 'tidewater', name: 'Tidewater', orbit: 275, angle: 4.4, speed: 0.008, radius: 36, base: '#1565c0', band: '#4fc3f7', resource: 'biomass', yield: 5, flavor: 'One ocean, no shore, and something moving in it.' },
  { id: 'rust', name: 'Rust', orbit: 325, angle: 1.2, speed: 0.007, radius: 28, base: '#a05a2c', band: '#d98e4a', resource: 'alloy', yield: 5, flavor: 'Dunes of iron dust, older than any map.' },
  { id: 'glaciem', name: 'Glaciem', orbit: 380, angle: 5.5, speed: 0.006, radius: 32, base: '#bfe3ea', band: '#5aa9c9', resource: 'xeno', yield: 5, flavor: 'Crystal caves hum under the ice.' },
  { id: 'myrrh', name: 'Myrrh', orbit: 435, angle: 3.0, speed: 0.005, radius: 58, base: '#d8a24a', band: '#f2d492', resource: 'fuel', yield: 8, flavor: 'Gas giant. Its pull is a free ride if you dare.' },
  { id: 'kestrel', name: 'Kestrel', orbit: 485, angle: 0.9, speed: 0.0045, radius: 30, base: '#7b5ea7', band: '#c9a7e8', resource: 'data', yield: 5, flavor: 'Storms that never end, broadcasting numbers.' },
  { id: 'ossuary', name: 'Ossuary', orbit: 530, angle: 2.6, speed: 0.004, radius: 26, base: '#e8e0cc', band: '#b8ab8a', resource: 'data', yield: 5, flavor: 'White dunes. The charts call them bones.' },
  { id: 'bloom', name: 'Bloom', orbit: 575, angle: 4.9, speed: 0.0036, radius: 33, base: '#c2185b', band: '#f48fb1', resource: 'biomass', yield: 6, flavor: 'A fungus the size of a continent, dreaming.' },
  { id: 'nadir', name: 'Nadir', orbit: 615, angle: 1.7, speed: 0.0032, radius: 24, base: '#37474f', band: '#78909c', resource: 'alloy', yield: 6, flavor: 'Dark rock, rich veins, no sunrise.' },
  { id: 'halo', name: 'Halo', orbit: 660, angle: 5.9, speed: 0.0028, radius: 62, base: '#8d9a5b', band: '#d7e0a3', resource: 'fuel', yield: 8, flavor: 'Ringed giant. Sail its shadow and save your tanks.' },
  { id: 'farwatch', name: 'Farwatch', orbit: 705, angle: 3.8, speed: 0.0024, radius: 27, base: '#90caf9', band: '#e3f2fd', resource: 'xeno', yield: 6, flavor: 'The last lit world before the dark.' },
];

// Eighteen sites worth reaching: 4 stations, 6 derelicts, 5 anomalies, 3 relic vaults.
export const SITES = [
  { id: 'haven', kind: 'station', name: 'Haven Ring', x: 830, y: 470, radius: 26, flavor: 'Fuel, repairs and a warm light. Home.' },
  { id: 'lantern', kind: 'station', name: 'Lantern Port', x: 1230, y: 830, radius: 26, flavor: 'Traders, charts and strong coffee.' },
  { id: 'anchorage', kind: 'station', name: 'Kestrel Anchorage', x: 700, y: 950, radius: 26, flavor: 'A dock bolted to a storm.' },
  { id: 'outpost', kind: 'station', name: 'Farwatch Outpost', x: 640, y: 320, radius: 26, flavor: 'The last door before the dark.' },
  { id: 'marrow', kind: 'derelict', name: 'Wreck of the SS Marrow', x: 760, y: 700, radius: 18, flavor: 'Her log ends mid-sentence.' },
  { id: 'choir', kind: 'derelict', name: 'Derelict: Choir of Nine', x: 1300, y: 560, radius: 18, flavor: 'Nine crew, one song, no bodies.' },
  { id: 'merchant', kind: 'derelict', name: 'Hulk: Pale Merchant', x: 1080, y: 990, radius: 18, flavor: 'Cargo holds full of someone else’s maps.' },
  { id: 'barge', kind: 'derelict', name: 'Cartographer’s Barge', x: 900, y: 330, radius: 18, flavor: 'Its charts show a thirteenth world.' },
  { id: 'sunskipper', kind: 'derelict', name: 'Wreck: Sunskipper', x: 1480, y: 700, radius: 18, flavor: 'Scorched by flying too close to the light.' },
  { id: 'silence', kind: 'derelict', name: 'Hulk: The Long Silence', x: 620, y: 560, radius: 18, flavor: 'Power still on. Nobody home.' },
  { id: 'whisper', kind: 'anomaly', name: 'Whisper Signal', x: 1150, y: 430, radius: 15, flavor: 'A voice counting down from a million.' },
  { id: 'knot', kind: 'anomaly', name: 'Gravity Knot', x: 850, y: 880, radius: 15, flavor: 'Space folded here, once, and never smoothed out.' },
  { id: 'nebula', kind: 'anomaly', name: 'Choir Nebula', x: 1380, y: 900, radius: 15, flavor: 'Gas that glows in time with your heartbeat.' },
  { id: 'lightning', kind: 'anomaly', name: 'Frozen Lightning', x: 640, y: 760, radius: 15, flavor: 'A bolt caught mid-strike, still warm.' },
  { id: 'patient', kind: 'anomaly', name: 'The Patient Star', x: 1560, y: 520, radius: 15, flavor: 'A star that waits. For what, it will not say.' },
  { id: 'vault1', kind: 'relic', name: 'Vault of First Light', x: 1000, y: 240, radius: 16, hidden: true, flavor: 'The first lamp ever lit beyond the home world.' },
  { id: 'vault2', kind: 'relic', name: 'Vault of the Cartographer', x: 1620, y: 830, radius: 16, hidden: true, flavor: 'Every map that was ever true, in one room.' },
  { id: 'vault3', kind: 'relic', name: 'Vault of the Far Beacon', x: 560, y: 1080, radius: 16, hidden: true, flavor: 'The beacon at the edge. It has been calling for centuries.' },
];

export const UPGRADES = [
  { id: 'tank', name: 'Deep Tank', cost: { alloy: 12 }, desc: '+40 max fuel', apply: (s) => { s.fuelMax += 40; } },
  { id: 'sail', name: 'Solar Sail', cost: { alloy: 10, data: 4 }, desc: 'Fuel regens near the star', apply: (s) => { s.upgrades.add('sail'); } },
  { id: 'aegis', name: 'Aegis Shield', cost: { alloy: 14, data: 6 }, desc: 'Flare + asteroid damage halved', apply: (s) => { s.upgrades.add('aegis'); } },
  { id: 'scanner', name: 'Wide Scanner', cost: { data: 10 }, desc: 'Scan radius 650, cooldown 2s', apply: (s) => { s.upgrades.add('scanner'); } },
  { id: 'thrusters', name: 'Ion Thrusters', cost: { alloy: 10, xeno: 4 }, desc: '+35% thrust', apply: (s) => { s.upgrades.add('thrusters'); } },
  { id: 'plating', name: 'Ablative Hull', cost: { alloy: 16 }, desc: '+50 max hull', apply: (s) => { s.hullMax += 50; s.hull += 50; } },
];

export const RESOURCE_LABELS = [
  ['fuel', 'FUEL'], ['alloy', 'ALLOY'], ['xeno', 'XENO'], ['data', 'DATA'], ['biomass', 'BIO'], ['relic', 'RELIC'],
];
export const RESOURCE_COLORS = { fuel: '#ffb300', alloy: '#b0bec5', xeno: '#7ee7d8', data: '#64b5f6', biomass: '#81c784', relic: '#e1bee7' };
