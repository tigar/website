// Editor for collection/notes.json that runs only on this computer: `npm run edit-collection`
const fs = require("fs");
const http = require("http");
const path = require("path");
const { execFile } = require("child_process");
const { lineItems, MODES, DURATION_BASES, TEACH_TIMES } = require("../../collection/lineItems.js");

const HOST = `localhost:${process.env.PORT || 8791}`;
const COLLECTION = path.join(__dirname, "../../collection");
const NOTES_FILE = path.join(COLLECTION, "notes.json");
const STARTER_TAGS = ["auction", "trick taking", "area control", "area majority"];
const STATIC_FILES = {
  "/": ["index.html", "text/html"],
  "/editor.js": ["editor.js", "text/javascript"],
  "/chipField.js": ["chipField.js", "text/javascript"],
  "/element.js": ["element.js", "text/javascript"],
};

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const readCollection = (file) => readJson(path.join(COLLECTION, file));

function editorData() {
  const owned = readCollection("bgg.json");
  const notes = readJson(NOTES_FILE);
  const usedTags = Object.values(notes).flatMap(({ tags }) => tags || []);
  return {
    // Without notes, each line item shows its default: what the site uses for anything left blank.
    games: lineItems(owned, {}).map((game) => ({ ...game, note: notes[game.id] || {} })),
    tags: [...new Set([...STARTER_TAGS, ...usedTags])].sort(),
    modes: MODES,
    durationBases: DURATION_BASES,
    teachTimes: TEACH_TIMES,
    strings: readCollection("strings.json"),
  };
}

function toNote(name, { teachTime, tags, players, minutes, basis, mode }) {
  const duration = {
    ...(minutes && { minutes }),
    ...(basis !== "overall" && { basis }),
  };
  return {
    name,
    teachTime,
    tags,
    ...(players.length && { players }),
    ...(Object.keys(duration).length && { duration }),
    ...(mode && { mode }),
  };
}

function saveNote(id, edits) {
  const owned = readCollection("bgg.json");
  const game = owned.find((item) => item.id === id);
  if (!game) throw new Error(`No game with id ${id}`);
  const notes = { ...readJson(NOTES_FILE), [id]: toNote(game.name, edits) };
  lineItems(owned, notes); // throws when a value isn't one the site can show
  fs.writeFileSync(NOTES_FILE, JSON.stringify(notes, null, 2) + "\n");
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function respond(request, response) {
  const send = (status, type, body) => response.writeHead(status, { "content-type": `${type}; charset=utf-8` }).end(body);
  if (request.headers.host !== HOST) return send(403, "text/plain", "Forbidden"); // keeps other websites out

  const { method, url } = request;
  const savedId = url.match(/^\/games\/(\d+)\/note$/)?.[1];
  if (method === "GET" && STATIC_FILES[url]) {
    const [file, type] = STATIC_FILES[url];
    return send(200, type, fs.readFileSync(path.join(__dirname, file)));
  }
  if (method === "GET" && url === "/data") return send(200, "application/json", JSON.stringify(editorData()));
  if (method === "PUT" && savedId) {
    saveNote(savedId, await readBody(request));
    return send(204, "text/plain");
  }
  return send(404, "text/plain", "Not found");
}

const server = http.createServer((request, response) =>
  respond(request, response).catch((error) => response.writeHead(400).end(error.message))
);

server.listen(HOST.split(":")[1], "localhost", () => {
  const address = `http://${HOST}/`;
  console.log(`Edit your collection at ${address} (Ctrl+C to stop)`);
  if (process.argv.includes("--open") && process.platform === "darwin") execFile("open", [address]);
});
