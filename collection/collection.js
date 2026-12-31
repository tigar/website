const controls = document.getElementById("controls");
const directionButton = document.getElementById("direction");
const list = document.getElementById("games");
const games = [...list.children]; // in name order, which settles ties when sorting

const FIRST_DIRECTION = { rating: "descending" };
const ARROWS = { ascending: "↑", descending: "↓" };
let direction = "ascending";

const isBetween = (value, range) => {
  const [low, high] = range.split("-").map(Number);
  return Number(value) >= low && Number(value) <= high;
};

const MATCHES = {
  players: (counts, wanted) => counts.split(",").includes(wanted),
  duration: (minutes, most) => Number(minutes) <= Number(most),
  teachTime: isBetween,
  mode: (mode, wanted) => mode === wanted,
  tags: (tags, wanted) => tags.split(",").includes(wanted),
};

const activeFilters = () => Object.keys(MATCHES).filter((field) => controls.elements[field]?.value);

function filterGames() {
  const active = activeFilters();
  for (const { dataset, style } of games) {
    const matches = active.every((field) => MATCHES[field](dataset[field], controls.elements[field].value));
    style.display = matches ? "" : "none";
  }
}

function compareValues(a, b) {
  if (!a || !b) return Number(!a) - Number(!b); // blanks go last either way
  const order = a.localeCompare(b, "en", { numeric: true });
  return direction === "ascending" ? order : -order;
}

function sortGames() {
  const field = controls.elements.sort.value;
  list.append(...[...games].sort((a, b) => compareValues(a.dataset[field], b.dataset[field])));
  directionButton.textContent = ARROWS[direction];
}

function labelPill(select) {
  const chosen = select.selectedOptions[0].text;
  const { label } = select.dataset;
  const isActiveFilter = Boolean(label && select.value);
  const needsLabel = isActiveFilter && /\d/.test(chosen); // "4" is unclear alone, "Co-op" isn't
  select.previousElementSibling.textContent = needsLabel ? `${label}: ${chosen}` : chosen;
  select.parentElement.classList.toggle("pill--active", isActiveFilter);
}

// Duration, rule minutes and co-op vs competitive only show while they're filtered or sorted by.
function showRelevantDetails() {
  list.dataset.show = [...activeFilters(), controls.elements.sort.value].join(" ");
}

controls.addEventListener("change", ({ target }) => {
  labelPill(target);
  if (target.name === "sort") {
    direction = FIRST_DIRECTION[target.value] || "ascending";
    sortGames();
  } else {
    filterGames();
  }
  showRelevantDetails();
});

directionButton.addEventListener("click", () => {
  direction = direction === "ascending" ? "descending" : "ascending";
  sortGames();
});
