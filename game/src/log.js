// LUMEN DRIFT — the ship's log. One job: record what was found, with the
// mission clock, and keep the objective line honest.
export function formatClock(seconds) {
  const sol = Math.floor(seconds / 60) + 1;
  const sec = Math.floor(seconds % 60);
  return 'SOL ' + sol + ' · ' + String(sec).padStart(2, '0') + 's';
}

export function addLog(state, text) {
  state.log.unshift({ time: state.time, text });
  if (state.log.length > 40) state.log.length = 40;
}

export function objectiveLine(state) {
  const charted = state.planets.filter((p) => p.surveyed).length;
  const relics = state.resources.relic;
  if (state.status === 'win') return 'The Far Beacon is awake. You charted it all.';
  if (charted < 12) return 'Chart the 12 worlds (' + charted + '/12) — then find the 3 relic vaults (' + relics + '/3).';
  if (relics < 3) return 'All worlds charted. Recover the relic vaults (' + relics + '/3) — scan to reveal them.';
  return 'Return to the Far Beacon vault. The end of the map is here.';
}
