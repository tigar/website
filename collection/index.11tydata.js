const { lineItems, MODES, TEACH_TIMES } = require("./lineItems.js");
const owned = require("./bgg.json");
const notes = require("./notes.json");
const strings = require("./strings.json");

const MAX_MINUTES_CHOICES = [20, 30, 45, 60, 90];

const games = lineItems(owned, notes);
const uniqueAcrossGames = (field) => [...new Set(games.flatMap((game) => game[field]))];

const { columns } = strings;
const sameLabel = (value) => ({ value, label: value });

// "< 15" also covers the shorter times, while "15-25" and "25+" cover only themselves.
const teachTimeOption = (label, i) => ({ value: `${label.startsWith("<") ? 1 : i + 1}-${i + 1}`, label });

const filters = [
  { field: "players", options: uniqueAcrossGames("players").sort((a, b) => a - b).map(sameLabel) },
  { field: "duration", options: MAX_MINUTES_CHOICES.map((value) => ({ value, label: `≤ ${value}` })) },
  { field: "teachTime", options: TEACH_TIMES.map(teachTimeOption) },
  { field: "mode", options: MODES.map((value) => ({ value, label: strings.modes[value] })) },
  { field: "tags", options: uniqueAcrossGames("tags").sort().map(sameLabel) },
].filter(({ options }) => options.length);

const sorts = ["name", "rating", "players", "duration", "teachTime", "mode"].map((field) => ({ value: field, label: columns[field] }));

module.exports = { games, filters, sorts, strings };
