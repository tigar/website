const { games, tags, modes, durationBases, teachTimes, strings } = await (await fetch("/data")).json();

function element(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
}

const dropdown = (name, label, options, selected) =>
  element("select", { name, ariaLabel: label }, ...options.map(([value, text]) => new Option(text, value, false, value === selected)));

const sameText = (values) => values.map((value) => [value, value]);

const tagCheckbox = (tag, checked) =>
  element("label", {}, element("input", { type: "checkbox", name: "tags", value: tag, checked }), ` ${tag}`);

function gameRow({ id, name, expansions, mode, duration, note }) {
  const { columns } = strings;
  const { teachTime = "", tags: ownTags = [], mode: ownMode = "", duration: { minutes = "", basis = "overall" } = {} } = note;
  const modeOptions = [["", `${strings.modes[mode]} (default)`], ...modes.map((value) => [value, strings.modes[value]])];

  const row = element(
    "tr",
    {},
    element("th", { scope: "row" }, [name, ...expansions].join(" + ")),
    element("td", {}, dropdown("teachTime", columns.teachTime, [["", ""], ...sameText(teachTimes)], teachTime)),
    element("td", { className: "tags" }, ...tags.map((tag) => tagCheckbox(tag, ownTags.includes(tag)))),
    element(
      "td",
      {},
      element("input", { type: "number", name: "minutes", min: 1, step: 1, value: minutes, placeholder: duration.minutes, ariaLabel: columns.duration }),
      " ",
      dropdown("basis", columns.duration, sameText(durationBases), basis)
    ),
    element("td", {}, dropdown("mode", columns.mode, modeOptions, ownMode)),
    element("td", { className: "status", role: "status" })
  );
  row.addEventListener("change", () => save(id, row));
  return row;
}

async function save(id, row) {
  const status = row.querySelector(".status");
  const invalid = row.querySelector(":invalid");
  if (invalid) return showStatus(status, invalid.validationMessage, true);

  const valueOf = (name) => row.querySelector(`[name="${name}"]`).value;
  const edits = {
    teachTime: valueOf("teachTime"),
    tags: [...row.querySelectorAll('[name="tags"]:checked')].map(({ value }) => value),
    minutes: valueOf("minutes"),
    basis: valueOf("basis"),
    mode: valueOf("mode"),
  };
  try {
    const response = await fetch(`/notes/${id}`, { method: "PUT", body: JSON.stringify(edits) });
    showStatus(status, response.ok ? "✓" : await response.text(), !response.ok);
  } catch {
    showStatus(status, "Not saved. Is the editor still running?", true);
  }
}

function showStatus(status, text, failed) {
  status.textContent = text;
  status.classList.toggle("failed", failed);
}

function addTag(event) {
  event.preventDefault();
  const tag = event.target.elements.tag.value.trim().toLowerCase();
  if (tag && !tags.includes(tag)) {
    tags.push(tag);
    document.querySelectorAll(".tags").forEach((cell) => cell.append(tagCheckbox(tag, false)));
  }
  event.target.reset();
}

const { name, teachTime, duration, mode } = strings.columns;
document.getElementById("headings").append(...[name, teachTime, "Tags", duration, mode, ""].map((text) => element("th", { scope: "col" }, text)));
document.getElementById("games").append(...games.map(gameRow));
document.getElementById("new-tag").addEventListener("submit", addTag);
