const { lineItems } = require("./lineItems.js");
const owned = require("./bgg.json");
const notes = require("./notes.json");
const strings = require("./strings.json");

const games = lineItems(owned, notes);
const gameTags = [...new Set(games.flatMap(({ tags }) => tags))].sort();

module.exports = { games, gameTags, strings };
