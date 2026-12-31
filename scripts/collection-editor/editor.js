import { chipField } from "/chipField.js";
import { element } from "/element.js";

const { games, tags, modes, durationBases, teachTimes, strings } = await (await fetch("/data")).json();

const dropdown = (name, label, options, selected) =>
  element("select", { name, ariaLabel: label }, ...options.map(([value, text]) => new Option(text, value, false, value === selected)));

const COMMON_PLAYER_COUNTS = Array.from({ length: 12 }, (_, i) => `${i + 1}`);
const isWholeNumber = (text) => /^[1-9]\d*$/.test(text);

const sameText = (values) => values.map((value) => [value, value]);

function gameRow({ id, name, expansions, mode, players: defaultPlayers, duration, note }) {
  const { columns } = strings;
  const { teachTime = "", tags: savedTags = [], players: savedPlayers = defaultPlayers, mode: ownMode = "", duration: { minutes = "", basis = "overall" } = {} } = note;
  const modeOptions = [["", `${strings.modes[mode]} (default)`], ...modes.map((value) => [value, strings.modes[value]])];

  const ownTags = [...savedTags];
  const players = savedPlayers.map(String);
  const isDefault = () => players.join() === defaultPlayers.join();
  const saveRow = () => save(id, row, { tags: ownTags, players: isDefault() ? [] : players.map(Number) });

  const row = element(
    "tr",
    {},
    element("th", { scope: "row" }, [name, ...expansions].join(" + "), element("span", { className: "status", role: "status" })),
    element("td", {}, dropdown("teachTime", columns.teachTime, [["", ""], ...sameText(teachTimes)], teachTime)),
    element("td", {}, chipField({ values: ownTags, dictionary: tags, label: "Add a tag", onChange: saveRow })),
    element(
      "td",
      {},
      chipField({
        values: players,
        dictionary: COMMON_PLAYER_COUNTS,
        label: columns.players,
        accepts: isWholeNumber,
        compare: (a, b) => a - b,
        whenEmpty: defaultPlayers.map(String),
        onChange: saveRow,
      })
    ),
    element(
      "td",
      {},
      element("input", { name: "minutes", value: minutes, placeholder: duration.minutes, ariaLabel: columns.duration }),
      " ",
      dropdown("basis", columns.duration, sameText(durationBases), basis)
    ),
    element("td", {}, dropdown("mode", columns.mode, modeOptions, ownMode))
  );
  row.addEventListener("change", saveRow);
  return row;
}

async function save(id, row, chips) {
  const status = row.querySelector(".status");
  const valueOf = (name) => row.querySelector(`[name="${name}"]`).value;
  const edits = {
    teachTime: valueOf("teachTime"),
    ...chips,
    minutes: valueOf("minutes"),
    basis: valueOf("basis"),
    mode: valueOf("mode"),
  };
  try {
    const response = await fetch(`/games/${id}/note`, { method: "PUT", body: JSON.stringify(edits) });
    showStatus(status, response.ok ? "✓" : await response.text(), !response.ok);
  } catch {
    showStatus(status, "Not saved. Is the editor still running?", true);
  }
}

function showStatus(status, text, failed) {
  status.textContent = text;
  status.classList.toggle("failed", failed);
}

const { name, teachTime, tags: columnTags, players, duration, mode } = strings.columns;
document.getElementById("headings").append(...[name, teachTime, columnTags, players, duration, mode].map((text) => element("th", { scope: "col" }, text)));
document.getElementById("games").append(...games.map(gameRow));
