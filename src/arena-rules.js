export const ARENA_RULES = Object.freeze({
  matchSeconds: 180,
  overtimeSeconds: 60,
  coreHealth: 3200,
  partnerHealth: 1850,
  startingEnergy: 5,
  maxEnergy: 10,
  energyInterval: 1.2,
  lateEnergyMultiplier: 1.5,
  partnerRespawnSeconds: 7,
  partnerRespawnCost: 5,
  coreMissileDamage: 115,
  coreMissileInterval: 2.5,
  partnerAttackInterval: 1.8,
  partnerCoreDamage: 145
});

export const ELEMENTS = Object.freeze({
  fire:  { name: '불',   strong: 'grass', weak: 'water', color: '#ff7549' },
  grass: { name: '풀',   strong: 'earth', weak: 'fire',  color: '#78d78e' },
  earth: { name: '땅',   strong: 'water', weak: 'grass', color: '#d4ad79' },
  water: { name: '물',   strong: 'fire',  weak: 'earth', color: '#65c9ef' }
});

export function elementalMultiplier(attacker, defender) {
  if (!ELEMENTS[attacker] || !ELEMENTS[defender]) return 1;
  if (ELEMENTS[attacker].strong === defender) return 1.15;
  if (ELEMENTS[attacker].weak === defender) return 0.85;
  return 1;
}

export function calculateDamage(baseDamage, attacker, defender, shielded = false) {
  const base = Math.max(0, Number(baseDamage) || 0);
  const shieldFactor = shielded ? 0.65 : 1;
  return Math.max(0, Math.round(base * elementalMultiplier(attacker, defender) * shieldFactor));
}

export function canRespawn({ alive, respawnAt, now, energy, cost = ARENA_RULES.partnerRespawnCost }) {
  return !alive && Number(now) >= Number(respawnAt) && Number(energy) >= Number(cost);
}

export function spendEnergy(current, cost) {
  const energy = Math.max(0, Number(current) || 0);
  const price = Math.max(0, Number(cost) || 0);
  if (energy < price) return { ok: false, energy };
  return { ok: true, energy: Number((energy - price).toFixed(2)) };
}

export function restoreHealth(current, amount, maximum) {
  const hp = Math.max(0, Number(current) || 0);
  const heal = Math.max(0, Number(amount) || 0);
  const cap = Math.max(0, Number(maximum) || 0);
  return Math.min(cap, hp + heal);
}

export function nextHand(deck, hand, nextIndex) {
  if (!Array.isArray(deck) || !deck.length || !Array.isArray(hand) || !hand.length) {
    return { hand: Array.isArray(hand) ? [...hand] : [], nextIndex: Number(nextIndex) || 0 };
  }
  const updated = hand.slice(1);
  updated.push(deck[((Number(nextIndex) || 0) % deck.length)]);
  return { hand: updated, nextIndex: (Number(nextIndex) || 0) + 1 };
}
