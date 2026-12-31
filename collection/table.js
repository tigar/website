const table = document.getElementById("games");
const tagFilter = document.getElementById("tag-filter");
const body = table.tBodies[0];
const headers = [...table.tHead.rows[0].cells];

const OPPOSITE = { ascending: "descending", descending: "ascending" };

function compareValues(a, b, direction) {
  if (!a || !b) return Number(!a) - Number(!b); // blanks go last either way
  const order = a.localeCompare(b, "en", { numeric: true });
  return direction === "ascending" ? order : -order;
}

function sortBy(header) {
  const direction = OPPOSITE[header.getAttribute("aria-sort")] || header.dataset.firstSort || "ascending";
  headers.forEach((other) => other.removeAttribute("aria-sort"));
  header.setAttribute("aria-sort", direction);

  const valueOf = (row) => row.cells[header.cellIndex].dataset.sort;
  body.append(...[...body.rows].sort((a, b) => compareValues(valueOf(a), valueOf(b), direction)));
}

function showGamesWithEveryCheckedTag() {
  const wanted = [...tagFilter.querySelectorAll(":checked")].map(({ value }) => value);
  for (const row of body.rows) {
    const tags = JSON.parse(row.dataset.tags);
    row.hidden = !wanted.every((tag) => tags.includes(tag));
  }
}

headers.forEach((header) => header.firstElementChild.addEventListener("click", () => sortBy(header)));
tagFilter?.addEventListener("change", showGamesWithEveryCheckedTag);
if (tagFilter) showGamesWithEveryCheckedTag(); // browsers can restore checked boxes on reload
