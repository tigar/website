// Combines what BGG knows (bgg.json) with what Adam enters (notes.json) into one line item
// per board game, with its owned expansions folded in.
const MODES = ["co-op", "competitive"];
const DURATION_BASES = ["overall", "per player"];
const TEACH_TIMES = ["1 minute", "< 5", "< 15", "15-25", "25+"]; // shortest to longest

function oneOf(allowed, value, gameName) {
  if (!allowed.includes(value)) throw new Error(`notes.json, ${gameName}: "${value}" should be one of: ${allowed.join(", ")}`);
  return value;
}

const uniqueAscending = (numbers) => [...new Set(numbers)].sort((a, b) => a - b);
const range = (min, max) => (min === max ? `${max}` : `${min}–${max}`);
const withoutArticle = (name) => name.replace(/^(The|A|An) /, "");

// Accepts 45, "45" or "30-45".
function parseMinutes(minutes, gameName) {
  const [, min, max = min] = `${minutes}`.match(/^\s*(\d+)\s*(?:[-–]\s*(\d+)\s*)?$/) || [];
  if (!(Number(min) > 0 && Number(min) <= Number(max))) {
    throw new Error(`notes.json, ${gameName}: "${minutes}" should be minutes, such as 45 or 30-45`);
  }
  return [Number(min), Number(max)];
}

function durationOf(game, note, players) {
  const { minutes, basis = "overall" } = note.duration || {};
  const isPerPlayer = oneOf(DURATION_BASES, basis, game.name) === "per player";
  const [min, max] = minutes ? parseMinutes(minutes, game.name) : [game.minMinutes, game.maxMinutes];
  return {
    minutes: range(min, max),
    isPerPlayer,
    // Per-player times sort by a full table, so they compare fairly with overall times.
    sortValue: isPerPlayer ? max * Math.max(...players) : max,
  };
}

function playersOf(everything, note, gameName) {
  if (!note.players?.length) return uniqueAscending(everything.flatMap(({ players }) => players));
  const invalid = note.players.find((count) => !(Number.isInteger(count) && count > 0));
  if (invalid !== undefined) throw new Error(`notes.json, ${gameName}: player count "${invalid}" should be a whole number`);
  return uniqueAscending(note.players);
}

function teachTimeOf(game, { teachTime }) {
  if (!teachTime) return null;
  return { label: oneOf(TEACH_TIMES, teachTime, game.name), sortValue: TEACH_TIMES.indexOf(teachTime) + 1 };
}

function toLineItem(game, expansions, note = {}) {
  const everything = [game, ...expansions];
  const players = playersOf(everything, note, game.name);
  return {
    id: game.id,
    name: game.name,
    sortName: withoutArticle(game.name),
    expansions: expansions.map(({ name }) => name.replace(`${game.name}: `, "")),
    mode: oneOf(MODES, note.mode || (game.cooperative ? "co-op" : "competitive"), game.name),
    players,
    duration: durationOf(game, note, players),
    teachTime: teachTimeOf(game, note),
    rating: Math.max(...everything.map(({ rating }) => rating || 0)) || null,
    tags: note.tags || [],
  };
}

function lineItems(owned, notes) {
  const ownedIds = new Set(owned.map(({ id }) => id));
  const isBaseGame = ({ expands }) => !expands.some((id) => ownedIds.has(id));
  return owned
    .filter(isBaseGame)
    .map((game) => toLineItem(game, owned.filter(({ expands }) => expands.includes(game.id)), notes[game.id]))
    .sort((a, b) => a.sortName.localeCompare(b.sortName));
}

module.exports = { lineItems, MODES, DURATION_BASES, TEACH_TIMES };
