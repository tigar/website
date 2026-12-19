import { TIERS, PEOPLE, DANDELION, ICONS, h, photo, loadStrings, loadData, saveRank, isRevealed, rememberedWho, rememberWho, whenLabel } from "/bonbons/common.js";

const root = document.getElementById("app");
const sheet = document.getElementById("sheet");

let strings = {};
let data = null;
let viewer = rememberedWho(); // who is using this phone
let tab = viewer; // whose list is showing

const nameOf = (who) => (strings.people || {})[who];

// We can't tell who's looking until they've opened their own form on this phone,
// so ask once. Nothing is drawn behind the pop-up, and it can't be skipped:
// what counts as a spoiler depends on the answer.
function askWho() {
  const dialog = h(
    "dialog",
    { class: "who" },
    h("h2", { class: "title who__prompt" }, strings.whoPrompt),
    h(
      "div",
      { class: "who__names" },
      PEOPLE.map((who) =>
        h(
          "button",
          {
            class: "who__name",
            type: "button",
            onclick: () => {
              rememberWho(who);
              viewer = who;
              tab = who;
              dialog.close();
              dialog.remove();
              render();
            },
          },
          nameOf(who)
        )
      )
    )
  );
  dialog.addEventListener("cancel", (e) => e.preventDefault());
  document.body.append(dialog);
  dialog.showModal();
}

function footer() {
  if (!strings.linkToForm) return null;
  return h(
    "footer",
    { class: "foot" },
    h("a", { class: "foot__link", href: `/bonbons/${viewer}/` }, strings.linkToForm, h("span", { class: "foot__icon", html: ICONS.arrow }))
  );
}

// Today's chocolate isn't listed at all until someone has rated it; from the
// next day on it shows up like any other.
function hasRated(day) {
  return PEOPLE.some((who) => Boolean((data.rankings[who] || {})[day]));
}

function listedDays() {
  return data.days.filter((d) => d.day !== data.today || hasRated(d.day));
}

// Don't spoil a chocolate the viewer hasn't unlocked on their own form.
const isSealed = (day) => !isRevealed(data, viewer, day.day);

function sealedTile(day) {
  return h(
    "a",
    { class: "tile tile--sealed", href: `/bonbons/${viewer}/?day=${day.day}` },
    h("span", { class: "tile__frame", html: ICONS.lock }),
    h("span", { class: "tile__name" }, DANDELION.day(day.day))
  );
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

function tabs() {
  return h(
    "nav",
    { class: "tabs", role: "tablist" },
    PEOPLE.map((who) =>
      h(
        "button",
        {
          class: `tab${who === tab ? " is-on" : ""}`,
          type: "button",
          role: "tab",
          "aria-selected": who === tab ? "true" : "false",
          onclick: () => {
            tab = who;
            render();
          },
        },
        nameOf(who)
      )
    )
  );
}

function list(who) {
  const ranks = data.rankings[who] || {};
  const days = listedDays();
  const unranked = days.filter((d) => !ranks[d.day]);
  return h(
    "section",
    { class: "list", role: "tabpanel" },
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
  const shown = listedDays().filter((d) => !isSealed(d));
  return shown.length ? shown.reduce((latest, d) => (d.day > latest.day ? d : latest)) : null;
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
    h("p", { class: "label sealed__when" }, whenLabel(day, strings)),
    h(
      "button",
      { class: "sealed__btn", type: "button", onclick: () => acknowledge(day.day) },
      (strings.spoilerWarning || "").replace("{day}", day.day),
      h("span", { class: "foot__icon", html: ICONS.arrow })
    )
  );
}

function render() {
  if (!data) return;
  if (!viewer) {
    root.replaceChildren();
    if (!document.querySelector("dialog.who")) askWho();
    return;
  }
  const through = spoilsThrough();
  if (through && through.day > acknowledgedThrough()) {
    root.replaceChildren(warning(through));
    return;
  }
  const scrollLeft = root.querySelector(".tabs")?.scrollLeft;
  const parts = [
    strings.rankedHeading ? h("h1", { class: "title page-title" }, strings.rankedHeading) : null,
    data.days.length ? [tabs(), list(tab)] : h("p", { class: "empty" }, strings.nothingUnlocked),
    footer(),
  ];
  root.replaceChildren(...parts.flat().filter(Boolean));
  if (scrollLeft) root.querySelector(".tabs").scrollLeft = scrollLeft;
}

let openDay = null;
let sheetStatus = null; // null | "saved" | "error"
let sheetStatusTimer = null;

function setSheetStatus(s) {
  clearTimeout(sheetStatusTimer);
  sheetStatus = s;
  if (s === "saved") {
    sheetStatusTimer = setTimeout(() => {
      sheetStatus = null;
      if (sheet.open) drawSheet();
    }, 1800);
  }
}

// Only the viewer's own rating can be changed here: the buttons always save as
// whoever this phone is remembered as, never as the person whose tab is showing.
function editor(day) {
  const mine = (data.rankings[viewer] || {})[day.day];
  return h(
    "div",
    { class: "sheet__edit" },
    h("p", { class: "label" }, nameOf(viewer)),
    h(
      "div",
      { class: "tiers", role: "group" },
      TIERS.map((t) =>
        h(
          "button",
          {
            class: `tier${mine === t ? " is-on" : ""}`,
            type: "button",
            "data-tier": t,
            "aria-pressed": mine === t ? "true" : "false",
            onclick: () => regrade(day.day, mine === t ? null : t),
          },
          t
        )
      )
    ),
    h(
      "div",
      { class: `status${sheetStatus ? ` is-${sheetStatus}` : ""}`, "aria-live": "polite" },
      sheetStatus === "saved" ? h("span", { class: "status__icon", html: ICONS.check }) : null,
      sheetStatus === "error" ? h("span", { class: "status__icon", html: ICONS.alert }) : null,
      sheetStatus === "error" ? strings.saveError : null
    )
  );
}

// Saves run one at a time, in tap order, and show as saved straight away.
let saveQueue = Promise.resolve();
let saveSeq = 0;

async function regrade(day, tier) {
  const who = viewer;
  const ranks = data.rankings[who] || (data.rankings[who] = {});
  const before = ranks[day];
  if (tier === null) delete ranks[day];
  else ranks[day] = tier;
  const mine = ++saveSeq;
  setSheetStatus("saved");
  render();
  drawSheet();
  const run = saveQueue.then(() => saveRank(who, day, tier));
  saveQueue = run.catch(() => {});
  try {
    const res = await run;
    if (mine === saveSeq) data.rankings[who] = res.ranks;
  } catch {
    if (mine !== saveSeq) return;
    if (before === undefined) delete ranks[day];
    else ranks[day] = before;
    setSheetStatus("error");
    render();
    if (sheet.open) drawSheet();
  }
}

function open(day) {
  openDay = day;
  setSheetStatus(null);
  drawSheet();
  sheet.showModal();
  sheet.scrollTop = 0;
}

function drawSheet() {
  const day = openDay;
  const top = sheet.scrollTop;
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
      editor(day),
      h("h3", { class: "label" }, DANDELION.tastingNotes),
      h("p", { class: "prose" }, day.tasting_notes),
      day.product_url && day.button_copy
        ? h("a", { class: "cta", href: day.product_url, target: "_blank", rel: "noopener" }, day.button_copy)
        : null
    )
  );
  sheet.scrollTop = top;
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
