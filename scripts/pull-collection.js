// Refreshes collection/bgg.json from BoardGameGeek: `npm run pull-collection`
// Needs BGG_USERNAME and BGG_TOKEN in .env (get a token at https://boardgamegeek.com/applications).
// collection/notes.json is yours: this only adds blank entries for new games, never changes existing ones.
const fs = require("fs");
const path = require("path");
const { XMLParser } = require("fast-xml-parser");

const API = "https://boardgamegeek.com/xmlapi2";
const BGG_FILE = path.join(__dirname, "../collection/bgg.json");
const NOTES_FILE = path.join(__dirname, "../collection/notes.json");
const MAX_IDS_PER_REQUEST = 20;
const MAX_ATTEMPTS = 10;
const RETRY_DELAY_MS = 5000;

const { BGG_USERNAME, BGG_TOKEN } = process.env;

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  parseTagValue: false,
  htmlEntities: true,
  isArray: (tag) => ["item", "link", "poll", "results", "result"].includes(tag),
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchItems(endpoint, params) {
  const url = `${API}/${endpoint}?${new URLSearchParams(params)}`;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${BGG_TOKEN}` } });
    const isQueuedOrThrottled = response.status === 202 || response.status === 429;
    if (isQueuedOrThrottled) {
      await wait(RETRY_DELAY_MS);
      continue;
    }
    if (!response.ok) throw new Error(`BGG answered ${response.status} for ${endpoint}: ${await response.text()}`);
    const body = await response.text();
    const items = xml.parse(body).items?.item;
    if (!items) throw new Error(`BGG returned no ${endpoint} items: ${body.slice(0, 300)}`);
    return items;
  }
  throw new Error(`BGG was still not ready after ${MAX_ATTEMPTS} attempts at ${endpoint}`);
}

async function fetchThings(ids) {
  const things = [];
  for (let start = 0; start < ids.length; start += MAX_IDS_PER_REQUEST) {
    const id = ids.slice(start, start + MAX_IDS_PER_REQUEST).join(",");
    things.push(...(await fetchItems("thing", { id })));
  }
  return things;
}

// Counts where more voters said "Best" or "Recommended" than "Not Recommended".
function recommendedPlayerCounts(thing) {
  const poll = (thing.poll || []).find(({ name }) => name === "suggested_numplayers");
  return (poll?.results || [])
    .filter(({ numplayers }) => /^\d+$/.test(numplayers)) // skips "4+" style answers
    .filter(({ result = [] }) => {
      const votes = Object.fromEntries(result.map(({ value, numvotes }) => [value, Number(numvotes)]));
      return votes["Best"] + votes["Recommended"] > votes["Not Recommended"];
    })
    .map(({ numplayers }) => Number(numplayers));
}

function officialPlayerCounts(thing) {
  const min = Number(thing.minplayers.value);
  const max = Number(thing.maxplayers.value);
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

function toGame(owned, thing) {
  const links = thing.link || [];
  const recommended = recommendedPlayerCounts(thing);
  const baseGameLinks = links.filter(({ type, inbound }) => type === "boardgameexpansion" && inbound === "true");
  return {
    id: thing.id,
    name: owned.name["#text"],
    expands: thing.type === "boardgameexpansion" ? baseGameLinks.map(({ id }) => id) : [],
    cooperative: links.some(({ type, value }) => type === "boardgamemechanic" && value === "Cooperative Game"),
    players: recommended.length ? recommended : officialPlayerCounts(thing),
    minMinutes: Number(thing.minplaytime.value),
    maxMinutes: Number(thing.maxplaytime.value),
    rating: Number(owned.stats.rating.value) || null, // "N/A" when unrated
  };
}

const writeJson = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");

function addBlankNotes(games) {
  const notes = JSON.parse(fs.readFileSync(NOTES_FILE, "utf8"));
  const ownedIds = new Set(games.map(({ id }) => id));
  const isLineItem = ({ expands }) => !expands.some((id) => ownedIds.has(id));
  for (const { id, name } of games.filter(isLineItem)) notes[id] ??= { name, teachTime: "", tags: [] };
  writeJson(NOTES_FILE, notes);
}

async function main() {
  if (!BGG_USERNAME || !BGG_TOKEN) throw new Error("Set BGG_USERNAME and BGG_TOKEN in .env");

  const collection = await fetchItems("collection", { username: BGG_USERNAME, own: 1, stats: 1 });
  const ownedById = new Map(collection.map((item) => [item.objectid, item]));
  const things = await fetchThings([...ownedById.keys()]);
  const games = things
    .map((thing) => toGame(ownedById.get(thing.id), thing))
    .sort((a, b) => a.name.localeCompare(b.name));

  writeJson(BGG_FILE, games);
  addBlankNotes(games);
  console.log(`Saved ${games.length} games and expansions`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
