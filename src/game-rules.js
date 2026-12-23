export function normalizeBattleDeck(deck, validCardIds, defaultDeck) {
  const valid = new Set(validCardIds);
  const result = [];
  const add = (id) => {
    if (valid.has(id) && !result.includes(id) && result.length < 8) result.push(id);
  };
  if (Array.isArray(deck)) deck.forEach(add);
  if (Array.isArray(defaultDeck)) defaultDeck.forEach(add);
  if (Array.isArray(validCardIds)) validCardIds.forEach(add);
  return result;
}

export const MATCH_COUNTDOWN = Object.freeze(['3', '2', '1', 'START']);

export function remainingMatchSeconds(elapsedSeconds, durationSeconds = 180) {
  const elapsed = Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0;
  const duration = Number.isFinite(durationSeconds) ? durationSeconds : 180;
  return Math.max(0, Math.ceil(duration - elapsed));
}
