// LUMEN DRIFT — boot and game loop. One job: wire input, simulation and
// rendering together, and run the deterministic screenshot scenes.
import { VIEW, WORLD, HUD_H, LOG_H, SEED } from './config.js';
import { createWorld, stepWorld, fireScan, dockAction, nearestDockable } from './world.js';
import { createInput, attachInput, endFrame } from './input.js';
import { createAudio, playScan, playPickup, playDiscovery, playAlarm, playDock } from './audio.js';
import { render, cameraFor, dockButtons } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

function screenToWorld(state, sx, sy) {
  const cam = cameraFor(state);
  return {
    x: cam.x - cam.vw / 2 + sx / cam.zoom,
    y: cam.y - cam.vh / 2 + (sy - HUD_H) / cam.zoom,
  };
}

function boot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || SEED);
  const audio = createAudio();
  const input = createInput();

  if (shot) {
    const state = stageShot(shot, seed);
    render(ctx, state, 1.2);
    statusLine.textContent = 'LUMEN DRIFT screenshot scene: ' + shot;
    window.__shotReady = true;
    document.title = 'LUMEN DRIFT — shot ' + shot;
    return;
  }

  let state = createWorld(seed);
  // Test handle (read-only state + dock buttons) for the local play-test.
  window.__lumen = { get state() { return state; }, dockButtons: () => dockButtons(state) };
  let prevDiscoveries = 0;
  let prevFlare = 'calm';
  let prevStatus = 'title';
  let last = performance.now();

  const hooks = {
    click(sx, sy) {
      if (state.status === 'title') {
        state.status = 'play';
        playDiscovery(audio);
        return;
      }
      if (state.status === 'docked') {
        const { buttons } = dockButtons(state);
        for (const b of buttons) {
          if (b.action && sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
            if (b.action === 'leave') { state.status = 'play'; state.dockTarget = null; }
            else { dockAction(state, b.action); playPickup(audio); }
            return;
          }
        }
        return;
      }
      if (state.status === 'play' && sy > HUD_H && sy < VIEW.height - LOG_H) {
        state.navTarget = screenToWorld(state, sx, sy);
      }
    },
    dockChoice(index) {
      if (state.status !== 'docked') return;
      const { buttons } = dockButtons(state);
      const usable = buttons.filter((b) => b.action);
      const b = usable[index];
      if (!b) return;
      if (b.action === 'leave') { state.status = 'play'; state.dockTarget = null; }
      else { dockAction(state, b.action); playPickup(audio); }
    },
  };
  attachInput(input, canvas, hooks);

  function frame(now) {
    const realDt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (input.restart) {
      state = createWorld(seed);
      prevDiscoveries = 0;
      prevFlare = 'calm';
      prevStatus = 'title';
    }
    if (input.confirm && state.status === 'title') state.status = 'play';
    if (input.pause && state.status === 'play') state.paused = !state.paused;
    let dt = realDt;
    if (state.hitStop > 0) {
      state.hitStop -= realDt;
      dt = realDt * 0.12;
    }
    const hadScan = !!state.scan;
    if (!state.paused) stepWorld(state, input, dt);
    if (state.scan && !hadScan) playScan(audio);
    if (state.stats.discoveries > prevDiscoveries) { playDiscovery(audio); prevDiscoveries = state.stats.discoveries; }
    if (state.flarePhase === 'warn' && prevFlare !== 'warn') playAlarm(audio);
    prevFlare = state.flarePhase;
    if (state.status === 'docked' && prevStatus !== 'docked') playDock(audio);
    prevStatus = state.status;
    statusLine.textContent = 'Fuel ' + Math.floor(state.fuel) + ', hull ' + Math.floor(state.hull) + ', chart ' + state.planets.filter((p) => p.surveyed).length + ' of 12.';
    render(ctx, state, now / 1000);
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
