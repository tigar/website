import { TIERS, DANDELION, ICONS, h, photo, loadStrings, loadData, isRevealed } from "/bonbons/common.js";

const PEOPLE = ["a", "k"];
const root = document.getElementById("app");
const sheet = document.getElementById("sheet");

let strings = {};
let data = null;

function lastForm() {
  try {
    const who = localStorage.getItem("bonbonsWho");
    return PEOPLE.includes(who) ? who : null;
  } catch {
    return null;
  }
}

function footer() {
  const who = lastForm();
  if (!who || !strings.linkToForm) return null;
  return h(
    "footer",
    { class: "foot" },
    h("a", { class: "foot__link", href: `/bonbons/${who}/` }, strings.linkToForm, h("span", { class: "foot__icon", html: ICONS.arrow }))
  );
}

const nameOf = (who) => (strings.people || {})[who];

// Today's chocolate isn't listed at all until the viewer has rated it; from the
// next day on it shows up like any other (sealed if they still haven't unlocked it).
function hasRated(day) {
  const viewer = lastForm();
  const rated = (who) => Boolean((data.rankings[who] || {})[day]);
  return viewer ? rated(viewer) : PEOPLE.every(rated);
}

function listedDays() {
  return data.days.filter((d) => d.day !== data.today || hasRated(d.day));
}

// Don't spoil a chocolate the viewer hasn't unlocked on their own form. If we
// can't tell who is looking, only show what both people have already unlocked.
function isSealed(day) {
  const viewer = lastForm();
  if (viewer) return !isRevealed(data, viewer, day.day);
  return !PEOPLE.every((who) => isRevealed(data, who, day.day));
}

function sealedTile(day) {
  const viewer = lastForm();
  const kids = [h("span", { class: "tile__frame", html: ICONS.lock }), h("span", { class: "tile__name" }, DANDELION.day(day.day))];
  return viewer
    ? h("a", { class: "tile tile--sealed", href: `/bonbons/${viewer}/?day=${day.day}` }, kids)
    : h("div", { class: "tile tile--sealed" }, kids);
}

function tile(day) {
  if (isSealed(day)) return sealedTile(day);
  return h(
    "button",
    { class: "tile", type: "button", onclick: () => open(day) },
    h("span", { class: "tile__frame" }, photo(day, 240, "tile__photo")),
    h("span", { class: "tile__name" }, day.treat_name)
  );
}

function row(tier, days, label) {
  return h(
    "div",
    { class: `row${tier ? "" : " row--unranked"}`, "data-tier": tier },
    h("div", { class: "row__label" }, tier || label),
    h("div", { class: "row__tiles" }, days.map(tile))
  );
}

function list(who) {
  const ranks = data.rankings[who] || {};
  const days = listedDays();
  const unranked = days.filter((d) => !ranks[d.day]);
  return h(
    "section",
    { class: "list" },
    h("h2", { class: "list__name" }, nameOf(who)),
    h(
      "div",
      { class: "board" },
      TIERS.map((t) => row(t, days.filter((d) => ranks[d.day] === t)))
    ),
    unranked.length ? h("div", { class: "board board--unranked" }, row(null, unranked, strings.unrankedLabel)) : null
  );
}

// The latest day this page would actually show to this viewer.
function spoilsThrough() {
  const shown = listedDays().filter((d) => !isSealed(d)).map((d) => d.day);
  return shown.length ? Math.max(...shown) : null;
}

// The warning has to be dismissed once per "through" day on each device, so it
// comes back whenever the list would show a newer chocolate than last time.
let acknowledged = null;
function acknowledgedThrough() {
  try {
    return Math.max(acknowledged || 0, Number(localStorage.getItem("bonbonsSpoilersOk")) || 0);
  } catch {
    return acknowledged || 0;
  }
}

function acknowledge(day) {
  acknowledged = day;
  try {
    localStorage.setItem("bonbonsSpoilersOk", String(day));
  } catch {
    /* private mode: remembered for this visit only */
  }
  render();
  window.scrollTo({ top: 0 });
}

function warning(day) {
  return h(
    "section",
    { class: "gate" },
    h("div", { class: "gate__icon", html: ICONS.lock }),
    h(
      "button",
      { class: "sealed__btn", type: "button", onclick: () => acknowledge(day) },
      (strings.spoilerWarning || "").replace("{day}", day),
      h("span", { class: "foot__icon", html: ICONS.arrow })
    )
  );
}

function render() {
  const through = spoilsThrough();
  if (through && through > acknowledgedThrough()) {
    root.replaceChildren(warning(through));
    return;
  }
  const parts = [
    strings.rankedHeading ? h("h1", { class: "title page-title" }, strings.rankedHeading) : null,
    data.days.length ? PEOPLE.map(list) : h("p", { class: "empty" }, strings.nothingUnlocked),
    footer(),
  ];
  root.replaceChildren(...parts.flat().filter(Boolean));
}

function open(day) {
  sheet.replaceChildren(
    h("button", { class: "sheet__close", type: "button", html: ICONS.close, onclick: () => sheet.close() }),
    h(
      "div",
      { class: "sheet__body" },
      photo(day, 900, "sheet__photo"),
      h("p", { class: "label" }, DANDELION.day(day.day)),
      h("h2", { class: "title" }, day.treat_name),
      h("p", { class: "byline" }, DANDELION.byline(day)),
      h("p", { class: "label sheet__chocolatier" }, day.chocolatier_name),
      h(
        "div",
        { class: "grades" },
        PEOPLE.map((who) => {
          const t = (data.rankings[who] || {})[day.day];
          return h(
            "div",
            { class: "grades__one" },
            h("span", { class: "label" }, nameOf(who)),
            h("span", { class: `chip${t ? "" : " chip--none"}`, "data-tier": t }, t)
          );
        })
      ),
      h("h3", { class: "label" }, DANDELION.tastingNotes),
      h("p", { class: "prose" }, day.tasting_notes),
      day.product_url && day.button_copy
        ? h("a", { class: "cta", href: day.product_url, target: "_blank", rel: "noopener" }, day.button_copy)
        : null
    )
  );
  sheet.showModal();
  sheet.scrollTop = 0;
}

sheet.addEventListener("click", (e) => {
  if (e.target === sheet) sheet.close();
});

async function refresh() {
  try {
    data = await loadData();
    render();
  } catch {
    /* keep whatever is on screen */
  }
}

(async () => {
  strings = await loadStrings();
  if (strings.tabTitleRanked) document.title = strings.tabTitleRanked;
  await refresh();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !sheet.open) refresh();
  });
})();
