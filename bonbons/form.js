import { TIERS, DANDELION, ICONS, h, photo, loadStrings, loadData, saveRank, revealDay, isRevealed } from "/bonbons/common.js";

const who = document.documentElement.dataset.who;
try {
  localStorage.setItem("bonbonsWho", who);
} catch {
  /* private mode: the tier list just won't link back */
}
const root = document.getElementById("app");

let strings = {};
let data = null;
let selected = Number(new URLSearchParams(location.search).get("day")) || null;
let status = null; // null | "saved" | "error"
let statusTimer = null;

const myRanks = () => data.rankings[who] || (data.rankings[who] = {});

function ribbon() {
  const pills = [];
  for (let n = 1; n <= data.total; n++) {
    const unlocked = data.days.some((d) => d.day === n);
    const graded = myRanks()[n];
    pills.push(
      h(
        "button",
        {
          class: `pill${n === selected ? " is-selected" : ""}${unlocked ? "" : " is-locked"}`,
          type: "button",
          disabled: !unlocked,
          "data-day": n,
          onclick: () => select(n),
        },
        h("span", { class: "pill__month" }, n === data.today ? DANDELION.today : DANDELION.month),
        h("span", { class: "pill__num" }, String(n)),
        graded ? h("span", { class: "pill__grade", "data-tier": graded }, graded) : null
      )
    );
  }
  return h("nav", { class: "ribbon" }, h("div", { class: "ribbon__days" }, pills));
}

function card() {
  const day = data.days.find((d) => d.day === selected);
  if (!day) return h("p", { class: "empty" }, strings.nothingUnlocked);
  if (!isRevealed(data, who, day.day)) {
    return h(
      "main",
      { class: "card card--sealed" },
      h("div", { class: "card__photo sealed__block", html: ICONS.lock }),
      h("p", { class: "label" }, DANDELION.day(day.day)),
      h(
        "button",
        { class: "sealed__btn", type: "button", onclick: () => reveal(day.day) },
        strings.spoilerPrompt,
        h("span", { class: "foot__icon", html: ICONS.arrow })
      )
    );
  }
  const mine = myRanks()[day.day];

  return h(
    "main",
    { class: "card" },
    photo(day, 900, "card__photo"),
    h("p", { class: "label" }, DANDELION.day(day.day)),
    h("h1", { class: "title" }, day.treat_name),
    h("p", { class: "byline" }, DANDELION.byline(day)),
    h(
      "section",
      { class: "grade" },
      strings.formHeading ? h("h2", { class: "label grade__heading" }, strings.formHeading) : null,
      strings.formSubheading ? h("p", { class: "grade__sub" }, strings.formSubheading) : null,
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
              onclick: () => grade(day.day, mine === t ? null : t),
            },
            t
          )
        )
      ),
      h(
        "div",
        { class: `status${status ? ` is-${status}` : ""}`, "aria-live": "polite" },
        status === "saved" ? h("span", { class: "status__icon", html: ICONS.check }) : null,
        status === "error" ? h("span", { class: "status__icon", html: ICONS.alert }) : null,
        status === "error" ? strings.saveError : null
      )
    ),
    h(
      "section",
      { class: "notes" },
      h("h2", { class: "label" }, DANDELION.tastingNotes),
      h("p", { class: "prose" }, day.tasting_notes)
    )
  );
}

function footer() {
  return h(
    "footer",
    { class: "foot" },
    h(
      "a",
      { class: "foot__link", href: "/bonbons-ranked/" },
      h("span", { class: "foot__icon", html: ICONS.tiers }),
      strings.linkToRanked,
      h("span", { class: "foot__icon", html: ICONS.arrow })
    )
  );
}

function render({ keepScroll = true } = {}) {
  const old = root.querySelector(".ribbon__days");
  const left = old ? old.scrollLeft : null;
  root.replaceChildren(
    h("header", { class: "top" }, h("p", { class: "label top__who" }, (strings.people || {})[who]), ribbon()),
    card(),
    footer()
  );
  const days = root.querySelector(".ribbon__days");
  if (keepScroll && left !== null) days.scrollLeft = left;
  else {
    const pill = days.querySelector(".is-selected");
    if (pill) days.scrollLeft = pill.offsetLeft - days.clientWidth / 2 + pill.clientWidth / 2;
  }
}

function select(n) {
  selected = n;
  setStatus(null);
  render();
  window.scrollTo({ top: 0 });
}

function setStatus(s) {
  clearTimeout(statusTimer);
  status = s;
  if (s === "saved") statusTimer = setTimeout(() => { status = null; render(); }, 1800);
}

// Once seen it can't be unseen, so the card opens straight away and stays open
// for this visit even if saving the unlock fails.
const revealedHere = new Set();

async function reveal(day) {
  revealedHere.add(day);
  keepRevealed();
  render();
  try {
    const res = await revealDay(who, day);
    data.revealed[who] = res.revealed;
    keepRevealed();
  } catch {
    /* stays open locally; the unlock is retried on the next tap or rating */
  }
}

function keepRevealed() {
  data.revealed = data.revealed || {};
  const list = new Set([...(data.revealed[who] || []), ...revealedHere]);
  data.revealed[who] = [...list];
}

// Saves run one at a time, in tap order, so quick taps can't land out of order.
let saveQueue = Promise.resolve();
let saveSeq = 0;

async function grade(day, tier) {
  const ranks = myRanks();
  const before = ranks[day];
  if (tier === null) delete ranks[day];
  else ranks[day] = tier;
  // Optimistic: show the grade as saved straight away, and undo it only if the save fails.
  const mine = ++saveSeq;
  setStatus("saved");
  render();
  const run = saveQueue.then(() => saveRank(who, day, tier));
  saveQueue = run.catch(() => {});
  try {
    const res = await run;
    if (mine === saveSeq) data.rankings[who] = res.ranks;
  } catch {
    if (mine !== saveSeq) return;
    if (before === undefined) delete ranks[day];
    else ranks[day] = before;
    setStatus("error");
    render();
    refresh();
  }
}

async function refresh() {
  try {
    data = await loadData();
  } catch {
    if (!data) return;
  }
  keepRevealed();
  if (!data.days.some((d) => d.day === selected)) {
    selected = data.today || (data.days.length ? data.days[data.days.length - 1].day : null);
    render({ keepScroll: false });
  } else render();
}

(async () => {
  strings = await loadStrings();
  if (strings.tabTitleForm) document.title = strings.tabTitleForm;
  await refresh();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refresh();
  });
})();
