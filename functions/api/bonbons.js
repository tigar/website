import DAYS from "../_data/bonbons.json";

const TIERS = ["S", "A", "B", "C", "D", "F"];
const WHO = ["a", "k"];

// Day N unlocks at 9am Pacific (PST, UTC-8) on December N, 2026.
const unlockAt = (day) => Date.UTC(2026, 11, day, 17, 0, 0);
const isUnlocked = (day, now) => now >= unlockAt(day);

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

// Days both of us had already opened before spoiler locks existed.
const PRE_REVEALED = [1, 2, 3];

// A day is revealed for someone once they unlock it (or have rated it).
async function readRevealed(env, who, ranks) {
  const stored = await env.BONBONS.get(`seen:${who}`, "json");
  const days = new Set([...PRE_REVEALED, ...(Array.isArray(stored) ? stored : []), ...Object.keys(ranks).map(Number)]);
  return [...days].sort((x, y) => x - y);
}

async function readRanks(env, who) {
  const stored = await env.BONBONS.get(`rank:${who}`, "json");
  return stored && typeof stored === "object" ? stored : {};
}

export async function onRequestGet({ env }) {
  const now = Date.now();
  const days = DAYS.filter((d) => isUnlocked(d.day, now));
  const latest = days.length ? days[days.length - 1].day : null;
  // "Today" is the latest unlocked day, for the 24 hours after it unlocks.
  const today = latest && now < unlockAt(latest + 1) ? latest : null;
  const [a, k] = await Promise.all(WHO.map((who) => readRanks(env, who)));
  const [ra, rk] = await Promise.all([readRevealed(env, "a", a), readRevealed(env, "k", k)]);
  return json({ total: DAYS.length, today, days, rankings: { a, k }, revealed: { a: ra, k: rk } });
}

export async function onRequestPut({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const { who, tier } = body || {};
  const day = Number(body && body.day);
  if (!WHO.includes(who)) return json({ error: "bad_who" }, 400);
  const reveal = body.reveal === true;
  if (!reveal && tier !== null && !TIERS.includes(tier)) return json({ error: "bad_tier" }, 400);
  if (!Number.isInteger(day) || !DAYS.some((d) => d.day === day)) return json({ error: "bad_day" }, 400);
  if (!isUnlocked(day, Date.now())) return json({ error: "locked" }, 403);

  if (reveal) {
    const stored = await env.BONBONS.get(`seen:${who}`, "json");
    const seen = new Set(Array.isArray(stored) ? stored : []);
    seen.add(day);
    await env.BONBONS.put(`seen:${who}`, JSON.stringify([...seen]));
    return json({ who, revealed: await readRevealed(env, who, await readRanks(env, who)) });
  }

  const ranks = await readRanks(env, who);
  if (tier === null) delete ranks[day];
  else ranks[day] = tier;
  await env.BONBONS.put(`rank:${who}`, JSON.stringify(ranks));
  return json({ who, ranks });
}
