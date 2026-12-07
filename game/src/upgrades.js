// LUMEN DRIFT — the station shop view. One job: what the shop shows for
// each upgrade (owned, affordable, cost text) so the renderer stays dumb.
import { UPGRADES } from './config.js';

export function listUpgrades(state) {
  return UPGRADES.map((up) => {
    const owned = state.upgrades.has(up.id) || (up.id === 'tank' && state.fuelMax > 100) || (up.id === 'plating' && state.hullMax > 100);
    const costText = Object.entries(up.cost).map(([k, v]) => v + ' ' + k.toUpperCase()).join(' + ');
    const afford = Object.entries(up.cost).every(([k, v]) => state.resources[k] >= v);
    return { ...up, owned, afford, costText };
  });
}

export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id);
}
