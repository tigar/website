import { tagField } from "/tagField.js";
import { element } from "/element.js";

const { games, tags, modes, durationBases, teachTimes, strings } = await (await fetch("/data")).json();

const dropdown = (name, label, options, selected) =>
  element("select", { name, ariaLabel: label }, ...options.map(([value, text]) => new Option(text, value, false, value === selected)));

const sameText = (values) => values.map((value) => [value, value]);

function gameRow({ id, name, expansions, mode, duration, note }) {
  const { columns } = strings;
  const { teachTime = "", tags: savedTags = [], mode: ownMode = "", duration: { minutes = "", basis = "overall" } = {} } = note;
  const modeOptions = [["", `${strings.modes[mode]} (default)`], ...modes.map((value) => [value, strings.modes[value]])];

  const ownTags = [...savedTags];
  const saveRow = () => save(id, row, ownTags);

  const row = element(
    "tr",
    {},
    element("th", { scope: "row" }, [name, ...expansions].join(" + ")),
    element("td", {}, dropdown("teachTime", columns.teachTime, [["", ""], ...sameText(teachTimes)], teachTime)),
    element("td", {}, tagField(ownTags, tags, saveRow)),
    element(
      "td",
      {},
      element("input", { name: "minutes", value: minutes, placeholder: duration.minutes, ariaLabel: columns.duration }),
      " ",
      dropdown("basis", columns.duration, sameText(durationBases), basis)
    ),
    element("td", {}, dropdown("mode", columns.mode, modeOptions, ownMode)),
    element("td", { className: "status", role: "status" })
  );
  row.addEventListener("change", saveRow);
  return row;
}

async function save(id, row, tags) {
  const status = row.querySelector(".status");
  const valueOf = (name) => row.querySelector(`[name="${name}"]`).value;
  const edits = {
    teachTime: valueOf("teachTime"),
    tags,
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

const { name, teachTime, duration, mode } = strings.columns;
document.getElementById("headings").append(...[name, teachTime, "Tags", duration, mode, ""].map((text) => element("th", { scope: "col" }, text)));
document.getElementById("games").append(...games.map(gameRow));
