export const TIERS = ["S", "A", "B", "C", "D", "F"];
export const PEOPLE = ["a", "k", "b", "s"];

// Labels copied verbatim from dandelionchocolate.com/pages/daily-unveil.
// Every other visible string comes from /bonbons/strings.json (written by Adam).
export const DANDELION = {
  month: "DEC",
  today: "TODAY",
  day: (n) => `DAY ${n}`,
  tastingNotes: "TODAY'S TASTING NOTES",
  byline: (d) => `by ${d.collaborator_name} in ${d.collaborator_location}`,
};

export const ICONS = {
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l9 16H3z M12 10v5 M12 17.5v.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  tiers: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h4M11 6h9M4 12h4M11 12h6M4 18h4M11 18h3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false || kid === "") continue;
    el.append(kid);
  }
  return el;
}

export const sized = (url, width) => (url ? `${url}${url.includes("?") ? "&" : "?"}width=${width}` : "");

export function photo(day, width, cls) {
  if (!day.treat_image) return null;
  const img = h("img", { class: cls, src: sized(day.treat_image, width), alt: day.treat_name, loading: "lazy", decoding: "async" });
  img.addEventListener("error", () => img.remove());
  return img;
}

export async function loadStrings() {
  try {
    const r = await fetch("/bonbons/strings.json", { cache: "no-cache" });
    return r.ok ? await r.json() : {};
  } catch {
    return {};
  }
}

export async function loadData() {
  const r = await fetch("/api/bonbons", { cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export async function saveRank(who, day, tier) {
  const r = await fetch("/api/bonbons", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ who, day, tier }),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export async function revealDay(who, day) {
  const r = await fetch("/api/bonbons", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ who, day, reveal: true }),
  });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export const isRevealed = (data, who, day) => ((data.revealed || {})[who] || []).includes(day);

// Who is using this phone: set by opening a form, or by answering the tier list's prompt.
export function rememberedWho() {
  try {
    const who = localStorage.getItem("bonbonsWho");
    return PEOPLE.includes(who) ? who : null;
  } catch {
    return null;
  }
}

export function rememberWho(who) {
  try {
    localStorage.setItem("bonbonsWho", who);
  } catch {
    /* private mode: remembered for this visit only */
  }
}

// "DEC 16", plus today / yesterday / two days ago when it's that recent.
export function whenLabel(day, strings) {
  const date = `${DANDELION.month} ${day.day}`;
  const relative = (strings.relativeDays || [])[day.age];
  return relative ? `${date} · ${relative}` : date;
}
