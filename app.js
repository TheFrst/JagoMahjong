/* ================== SETTINGS: paste your keys here ==================
   Accounts + public leaderboard: create a free project at supabase.com,
   then Project Settings > API: copy the "Project URL" and the "anon public" key. */
const SUPABASE_URL = "";
const SUPABASE_ANON_KEY = "";
/* Ads: Google AdSense publisher id ("ca-pub-...") and one slot id per place.
   In AdSense > Brand safety > Blocking controls, BLOCK "Gambling & Betting". */
const ADS = { adsenseClient: "", slots: { home: "", daily: "", practice: "", lesson: "" } };
/* Offline-only build: with no Supabase keys there are no accounts, no online play, no shared boards, no ads and no Pro.
   Everything marked data-online stays hidden (CSS) until the keys are filled in. */
const OFFLINE = !(SUPABASE_URL && SUPABASE_ANON_KEY);
if (!OFFLINE) document.documentElement.classList.add("online");
/* ==================================================================== */

/* JagoMahjong puzzle engine: shanten + ukeire (tile efficiency). Made by TheFrst.
   Tiles 0-33: 0-8 karakter (man), 9-17 bulat (pin), 18-26 bambu (sou),
   27-30 angin Timur/Selatan/Barat/Utara, 31-33 naga Putih/Hijau/Merah. */
const SUITS = ["Karakter", "Bulat", "Bambu"];
const HONORS = ["Angin Timur", "Angin Selatan", "Angin Barat", "Angin Utara", "Naga Putih", "Naga Hijau", "Naga Merah"];
function tileName(i) { return i < 27 ? `${i % 9 + 1} ${SUITS[Math.floor(i / 9)]}` : HONORS[i - 27]; }
function tileShort(i) { return i < 27 ? `${i % 9 + 1}${"kbm"[Math.floor(i / 9)]}` : ["Ti", "Se", "Ba", "Ut", "Pu", "Hi", "Me"][i - 27]; }

const memo = new Map();
function searchStd(c, i, m, t) {
  while (i < 34 && c[i] === 0) i++;
  if (i >= 34) return 2 * m + Math.min(t, 4 - m);
  let best = 0;
  const suited = i < 27, pos = i % 9;
  if (c[i] >= 3) { c[i] -= 3; best = Math.max(best, searchStd(c, i, m + 1, t)); c[i] += 3; }
  if (suited && pos <= 6 && c[i + 1] && c[i + 2]) {
    c[i]--; c[i + 1]--; c[i + 2]--; best = Math.max(best, searchStd(c, i, m + 1, t)); c[i]++; c[i + 1]++; c[i + 2]++;
  }
  if (m + t < 4) {
    if (c[i] >= 2) { c[i] -= 2; best = Math.max(best, searchStd(c, i, m, t + 1)); c[i] += 2; }
    if (suited && pos <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; best = Math.max(best, searchStd(c, i, m, t + 1)); c[i]++; c[i + 1]++; }
    if (suited && pos <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; best = Math.max(best, searchStd(c, i, m, t + 1)); c[i]++; c[i + 2]++; }
  }
  c[i]--; best = Math.max(best, searchStd(c, i, m, t)); c[i]++;
  return best;
}
function stdShanten(c) {
  const key = c.join("");
  if (memo.has(key)) return memo.get(key);
  let s = 8 - searchStd(c, 0, 0, 0);
  for (let i = 0; i < 34; i++) {
    if (c[i] >= 2) { c[i] -= 2; s = Math.min(s, 7 - searchStd(c, 0, 0, 0)); c[i] += 2; }
  }
  if (memo.size > 200000) memo.clear();
  memo.set(key, s);
  return s;
}
function sevenPairsShanten(c) {
  let p = 0, k = 0;
  for (let i = 0; i < 34; i++) { if (c[i] >= 1) k++; if (c[i] >= 2) p++; }
  return 6 - p + Math.max(0, 7 - k);
}
const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
function orphansShanten(c) {
  let u = 0, pair = 0;
  for (const t of ORPHANS) { if (c[t] > 0) u++; if (c[t] >= 2) pair = 1; }
  return 13 - u - pair;
}
/* HK, MCR and Riichi all accept the standard hand, seven pairs and thirteen orphans. */
function shanten(c) { return Math.min(stdShanten(c), sevenPairsShanten(c), orphansShanten(c)); }

function countsOf(tiles) { const c = new Array(34).fill(0); for (const t of tiles) c[t]++; return c; }

/* For a 14-tile hand: every possible discard, ranked best first. */
function analyze(tiles14) {
  const c = countsOf(tiles14), seen = countsOf(tiles14), out = [];
  for (let i = 0; i < 34; i++) {
    if (!c[i]) continue;
    c[i]--;
    const s = shanten(c);
    let uke = 0; const waits = [];
    for (let t = 0; t < 34; t++) {
      const left = 4 - seen[t];
      if (left <= 0) continue;
      c[t]++;
      if (shanten(c) < s) { uke += left; waits.push(t); }
      c[t]--;
    }
    c[i]++;
    out.push({ tile: i, shanten: s, ukeire: uke, waits });
  }
  out.sort((a, b) => a.shanten - b.shanten || b.ukeire - a.ukeire || a.tile - b.tile);
  return out;
}

/* Seeded random so everyone gets the same daily puzzle. */
function hashStr(s) { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^= h >>> 16) >>> 0; }; }
function rngFrom(seed) { let a = hashStr(String(seed))(); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Build a winning hand, then break 2-3 tiles: gives realistic 1-2 shanten puzzles with a clear best answer. */
function generatePuzzle(seed) {
  const rnd = rngFrom(seed);
  const pick = (n) => Math.floor(rnd() * n);
  for (let attempt = 0; attempt < 300; attempt++) {
    const c = new Array(34).fill(0), tiles = [];
    const add = (t) => { if (c[t] >= 4) return false; c[t]++; tiles.push(t); return true; };
    const pair = rnd() < 0.85 ? pick(27) : 27 + pick(7);
    if (!(add(pair) && add(pair))) continue;
    let ok = true;
    for (let m = 0; m < 4 && ok; m++) {
      for (let tries = 0; tries < 20; tries++) {
        if (rnd() < 0.72) { // sequence
          const suit = pick(3), start = suit * 9 + pick(7);
          if (c[start] < 4 && c[start + 1] < 4 && c[start + 2] < 4) { add(start); add(start + 1); add(start + 2); break; }
        } else {
          const t = rnd() < 0.8 ? pick(27) : 27 + pick(7);
          if (c[t] <= 1) { add(t); add(t); add(t); break; }
        }
        if (tries === 19) ok = false;
      }
    }
    if (!ok || tiles.length !== 14) continue;
    const breaks = 2 + pick(2);
    for (let b = 0; b < breaks; b++) {
      const idx = pick(14), old = tiles[idx];
      let nt; do { nt = rnd() < 0.82 ? pick(27) : 27 + pick(7); } while (nt === old || c[nt] >= 4);
      c[old]--; c[nt]++; tiles[idx] = nt;
    }
    const res = analyze(tiles), best = res[0];
    if (best.shanten < 1 || best.shanten > 2) continue;
    const correct = res.filter(r => r.shanten === best.shanten && r.ukeire === best.ukeire);
    const next = res.find(r => !correct.includes(r));
    if (!next || correct.length > 2) continue;
    const gap = next.shanten > best.shanten ? 99 : best.ukeire - next.ukeire;
    if (gap < 3) continue;
    const difficulty = Math.round(1000 + (best.shanten - 1) * 120 + Math.max(0, 10 - Math.min(gap, 10)) * 22 + (correct.length === 1 ? 40 : 0));
    return { tiles: tiles.slice().sort((a, b) => a - b), analysis: res, correct: correct.map(r => r.tile), difficulty };
  }
  return null;
}

if (false) module.exports = { shanten, analyze, generatePuzzle, countsOf, tileName, tileShort, stdShanten, sevenPairsShanten, orphansShanten };

/* JagoMahjong game engine: Hong Kong mahjong for 4 players, with bots. Made by TheFrst.
   Tiles 0-33 like the puzzle engine. Bonus tiles: 34-37 flowers 梅蘭菊竹 (seats E,S,W,N), 38-41 seasons 春夏秋冬.
   The host runs this; every client only ever gets viewFor(seat). */
const G_ = (() => {
const isBonus = t => t >= 34;
const isHonor = t => t >= 27 && t < 34;
const isTermOrHonor = t => t >= 27 || t % 9 === 0 || t % 9 === 8;
const suitOf = t => t < 27 ? Math.floor(t / 9) : 3;
const PTS = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128];
const CAP = 10;

function rngOf(seed) { let a = 0; for (const ch of String(seed)) a = Math.imul(a ^ ch.charCodeAt(0), 2654435761); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const counts = tiles => { const c = new Array(34).fill(0); for (const t of tiles) if (t < 34) c[t]++; return c; };
const sortT = a => a.sort((x, y) => x - y);
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- shanten with k exposed melds ---------- */
const memo = new Map();
function search(c, i, m, t, need) {
  while (i < 34 && c[i] === 0) i++;
  if (i >= 34) return 2 * m + Math.min(t, need - m);
  let best = 0; const suited = i < 27, pos = i % 9;
  if (m < need) {
    if (c[i] >= 3) { c[i] -= 3; best = Math.max(best, search(c, i, m + 1, t, need)); c[i] += 3; }
    if (suited && pos <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; best = Math.max(best, search(c, i, m + 1, t, need)); c[i]++; c[i + 1]++; c[i + 2]++; }
  }
  if (m + t < need) {
    if (c[i] >= 2) { c[i] -= 2; best = Math.max(best, search(c, i, m, t + 1, need)); c[i] += 2; }
    if (suited && pos <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; best = Math.max(best, search(c, i, m, t + 1, need)); c[i]++; c[i + 1]++; }
    if (suited && pos <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; best = Math.max(best, search(c, i, m, t + 1, need)); c[i]++; c[i + 2]++; }
  }
  c[i]--; best = Math.max(best, search(c, i, m, t, need)); c[i]++;
  return best;
}
function shantenK(c, k) {
  const key = c.join(",") + "|" + k;
  if (memo.has(key)) return memo.get(key);
  const need = 4 - k;
  let s = 2 * need - search(c, 0, 0, 0, need);
  for (let i = 0; i < 34; i++) if (c[i] >= 2) { c[i] -= 2; s = Math.min(s, 2 * need - 1 - search(c, 0, 0, 0, need)); c[i] += 2; }
  if (k === 0) {
    let p = 0, u = 0, ou = 0, op = 0;
    for (let i = 0; i < 34; i++) { if (c[i]) u++; if (c[i] >= 2) p++; }
    s = Math.min(s, 6 - p + Math.max(0, 7 - u));
    for (const t of [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33]) { if (c[t]) ou++; if (c[t] >= 2) op = 1; }
    s = Math.min(s, 13 - ou - op);
  }
  if (memo.size > 300000) memo.clear();
  memo.set(key, s);
  return s;
}

/* ---------- winning hands ---------- */
function decompose(c) { // c: counts of a concealed part that should be n sets + 1 pair
  const out = [];
  function sets(c, i, acc) {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { out.push(acc.slice()); return; }
    if (c[i] >= 3) { c[i] -= 3; acc.push({ type: "pung", t: i }); sets(c, i, acc); acc.pop(); c[i] += 3; }
    if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; acc.push({ type: "chow", t: i }); sets(c, i, acc); acc.pop(); c[i]++; c[i + 1]++; c[i + 2]++; }
  }
  const res = [];
  for (let p = 0; p < 34; p++) if (c[p] >= 2) {
    c[p] -= 2; out.length = 0; sets(c, 0, []);
    for (const s of out) res.push({ pair: p, sets: s });
    c[p] += 2;
  }
  return res;
}
/* decomposition with j wild jokers. Sets/pair made of jokers get t = null. */
function decomposeW(c, j) {
  if (!j) return decompose(c.slice());
  const res = [], seen = new Set();
  function sets(c, i, w, acc, pair) {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { if (w % 3) return; const a = acc.slice(); for (let k = 0; k < w / 3; k++) a.push({ type: "pung", t: null });
      const key = pair + "|" + a.map(x => x.type[0] + x.t).sort().join(","); if (!seen.has(key)) { seen.add(key); res.push({ pair, sets: a }); } return; }
    for (let real = Math.min(3, c[i]); real >= 1; real--) { const need = 3 - real; if (need <= w) { c[i] -= real; acc.push({ type: "pung", t: i }); sets(c, i, w - need, acc, pair); acc.pop(); c[i] += real; } }
    if (i < 27) for (const st of [i - 2, i - 1, i]) {
      if (st < 0 || Math.floor(st / 9) !== Math.floor(i / 9) || st % 9 > 6) continue;
      const pos = [st, st + 1, st + 2]; let need = 0; const used = [];
      for (const x of pos) { if (x >= i && c[x] > 0) used.push(x); else need++; }
      if (!used.includes(i) || need > w) continue;
      used.forEach(x => c[x]--); acc.push({ type: "chow", t: st }); sets(c, i, w - need, acc, pair); acc.pop(); used.forEach(x => c[x]++);
    }
  }
  for (let p = 0; p < 34; p++) {
    if (c[p] >= 2) { c[p] -= 2; sets(c, 0, j, [], p); c[p] += 2; }
    if (c[p] >= 1 && j >= 1) { c[p] -= 1; sets(c, 0, j - 1, [], p); c[p] += 1; }
  }
  if (j >= 2) sets(c, 0, j - 2, [], null);
  return res;
}
function specialFormW(c, j) {
  if (!j) return specialForm(c);
  const forms = []; let pairs = 0, singles = 0;
  for (let i = 0; i < 34; i++) { pairs += Math.floor(c[i] / 2); singles += c[i] % 2; }
  if (j >= singles && (j - singles) % 2 === 0 && pairs + singles + (j - singles) / 2 === 7) forms.push({ special: "sevenpairs" });
  const O = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const offO = c.reduce((a, x, i) => a + (O.includes(i) ? 0 : x), 0), missing = O.filter(t => !c[t]).length, extra = O.reduce((a, t) => a + Math.max(0, c[t] - 1), 0);
  if (!offO && extra <= 1 && missing + (1 - extra) <= j && missing + 1 - extra === j) forms.push({ special: "orphans" });
  return forms;
}
function specialForm(c) {
  let pairs = 0; for (let i = 0; i < 34; i++) if (c[i] === 2) pairs++; else if (c[i] === 4) pairs += 2;
  const forms = [];
  if (pairs === 7) forms.push({ special: "sevenpairs" });
  const O = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  if (O.every(t => c[t] >= 1) && O.reduce((a, t) => a + c[t], 0) === 14) forms.push({ special: "orphans" });
  return forms;
}

/* Fan for one decomposition. ctx: {melds, flowers, seatWind, prevWind, tsumo, kongDraw, robKong, lastTile, heavenly, all (all 14 tiles)} */
function fanOf(form, ctx) {
  const items = []; let limit = null;
  const add = (key, fan) => items.push({ key, fan });
  let allTiles = ctx.all;
  if (!form.special) {
    allTiles = [];
    for (const x of form.sets) if (x.t != null) { if (x.type === "chow") allTiles.push(x.t, x.t + 1, x.t + 2); else allTiles.push(x.t, x.t, x.t); }
    if (form.pair != null) allTiles.push(form.pair, form.pair);
    for (const m of ctx.melds) allTiles.push(...m.tiles.slice(0, 3));
    if (!allTiles.length) allTiles = [0];
  }
  const suits = new Set(allTiles.map(suitOf));
  const numberSuits = [...suits].filter(s => s < 3);
  const hasHonor = suits.has(3);
  const concealedHand = ctx.melds.every(m => m.concealed);
  if (form.special === "orphans") limit = "orphans";
  if (ctx.heavenly) limit = limit || "heavenly";
  // flowers
  const fl = ctx.flowers;
  const flowerSetComplete = [34, 35, 36, 37].every(f => fl.includes(f));
  const seasonSetComplete = [38, 39, 40, 41].every(f => fl.includes(f));
  if (fl.length === 8) limit = limit || "eightflowers";
  let sets = [], pair = null;
  if (!form.special) {
    sets = form.sets.map(s => ({ ...s, concealed: true })).concat(ctx.melds.map(m => ({ type: m.type === "chow" ? "chow" : "pung", t: m.tiles[0], kong: m.type === "kong", concealed: m.concealed })));
    pair = form.pair;
  }
  if (!limit) {
    const pungs = sets.filter(s => s.type === "pung"), chows = sets.filter(s => s.type === "chow");
    if (!form.special && numberSuits.length === 0) limit = "allhonors";
    else if (!form.special && chows.length === 0 && allTiles.every(isTermOrHonor) && !hasHonor) limit = "allterminals";
    const dp = pungs.filter(s => s.t != null && s.t >= 31).length, wp = pungs.filter(s => s.t != null && s.t >= 27 && s.t <= 30).length;
    if (!limit && wp === 4) limit = "bigwinds";
    if (!limit && ctx.melds.filter(m => m.type === "kong").length === 4) limit = "fourkongs";
    if (!limit && !form.special && pungs.length === 4 && ctx.tsumo && pungs.every(s => s.concealed)) limit = "fourconcealed";
    if (!limit) {
      if (form.special === "sevenpairs") add("sevenpairs", 4);
      if (!form.special && chows.length === 0) add("allpungs", 3);
      if (!form.special && pungs.length === 0) add("allchows", 1);
      if (numberSuits.length === 1 && !hasHonor) add("pureone", 7);
      else if (numberSuits.length === 1 && hasHonor) add("mixedone", 3);
      if (!form.special && chows.length === 0 && allTiles.every(isTermOrHonor) && hasHonor) add("mixedterminals", 1);
      if (dp === 3) add("bigdragons", 8);
      else if (dp === 2 && pair != null && pair >= 31) add("smalldragons", 5);
      else for (let i = 0; i < dp; i++) add("dragon", 1);
      if (wp === 3 && pair != null && pair >= 27 && pair <= 30) add("smallwinds", 6);
      else {
        if (pungs.some(s => s.t === 27 + ctx.seatWind)) add("seatwind", 1);
        if (pungs.some(s => s.t === 27 + ctx.prevWind)) add("prevwind", 1);
      }
      if (concealedHand) add("concealed", 1);
      if (ctx.tsumo) add("selfdrawn", 1);
      if (ctx.tsumo && ctx.kongDraw) add("kongbloom", 1);
      if (ctx.robKong) add("robkong", 1);
      if (ctx.lastTile) add(ctx.tsumo ? "lastdraw" : "lastdiscard", 1);
      if (ctx.jokerMode && !ctx.jokersHeld) add("nojoker", 1);
      if (!fl.length) add("noflowers", 1);
      else {
        if (flowerSetComplete) add("flowerset", 2); else if (fl.includes(34 + ctx.seatWind)) add("seatflower", 1);
        if (seasonSetComplete) add("seasonset", 2); else if (fl.includes(38 + ctx.seatWind)) add("seatseason", 1);
      }
    }
  }
  if (limit) return { fan: CAP, limit, items: [{ key: limit, fan: CAP }] };
  const fan = items.reduce((a, b) => a + b.fan, 0);
  if (fan === 0) items.push({ key: "chicken", fan: 0 });
  return { fan, items };
}
function bestWin(concealed14, ctx) {
  const c = counts(concealed14), jk = ctx.joker;
  let j = 0; if (jk != null) { j = c[jk]; c[jk] = 0; }
  const forms = decomposeW(c.slice(), j);
  if (!ctx.melds.length) forms.push(...specialFormW(c, j));
  if (!forms.length) return null;
  ctx.all = concealed14.filter(x => x !== jk).concat(...ctx.melds.map(m => m.tiles.slice(0, 3)));
  if (!ctx.all.length) ctx.all = [jk];
  ctx.jokerMode = jk != null; ctx.jokersHeld = j;
  let best = null;
  for (const f of forms) { const r = fanOf(f, ctx); if (!best || r.fan > best.fan) best = { ...r, form: f }; }
  return best;
}

/* ---------- match + hand state ---------- */
function newMatch({ seats, minFan = 0, hands = 4, joker = false, pao = false, seed = Date.now() + ":" + Math.random() }) {
  return { minFan, joker, pao, handsTotal: hands, handNo: 0, scores: [0, 0, 0, 0], seats, seed: String(seed), results: [], G: null, over: false };
}
function seatWind(G, p) { return (p - G.dealer + 4) % 4; }
function remaining(G) { return G.back - G.front + 1; }
function startHand(M) {
  const rng = rngOf(M.seed + "#" + M.handNo);
  const wall = [];
  for (let t = 0; t < 34; t++) for (let k = 0; k < 4; k++) wall.push(t);
  for (let t = 34; t < 42; t++) wall.push(t);
  for (let i = wall.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [wall[i], wall[j]] = [wall[j], wall[i]]; }
  const G = { wall, front: 0, back: wall.length - 1, dealer: M.handNo % 4, prevWind: 0, minFan: M.minFan, pao: !!M.pao, joker: null, indicator: null, dice: null,
    players: [0, 1, 2, 3].map(() => ({ hand: [], melds: [], flowers: [], discards: [] })),
    turn: M.handNo % 4, phase: "turn", last: null, claims: null, drawn: null, kongDraw: false, justClaimed: false, firstGo: true, result: null, seq: 0, log: [] };
  if (M.joker) { // roll the dice, flip a tile from the end of the wall: the NEXT tile is the joker
    const d1 = 1 + Math.floor(rng() * 6), d2 = 1 + Math.floor(rng() * 6); G.dice = [d1, d2];
    let pos = G.back - (d1 + d2) * 2 + 1;
    while (isBonus(G.wall[pos])) pos--;
    const ind = G.wall.splice(pos, 1)[0]; G.back--; G.indicator = ind; G.joker = nextTile(ind);
  }
  for (let r = 0; r < 13; r++) for (let p = 0; p < 4; p++) G.players[(G.dealer + p) % 4].hand.push(wall[G.front++]);
  for (let k = 0; k < 4; k++) { const p = (G.dealer + k) % 4, P = G.players[p];
    let b; while ((b = P.hand.findIndex(isBonus)) >= 0) { P.flowers.push(P.hand.splice(b, 1)[0]); P.hand.push(wall[G.back--]); }
    sortT(P.hand); }
  M.G = G;
  draw(G, G.dealer, false);
  return G;
}
function nextTile(t) { if (t < 27) return t % 9 === 8 ? t - 8 : t + 1; if (t <= 30) return t === 30 ? 27 : t + 1; return t === 33 ? 31 : t + 1; }
function draw(G, p, fromBack) {
  const P = G.players[p];
  if (remaining(G) <= 0) return exhaust(G);
  let t = fromBack ? G.wall[G.back--] : G.wall[G.front++];
  while (isBonus(t)) { P.flowers.push(t); G.log.push({ p, a: "flower", t }); if (remaining(G) <= 0) return exhaust(G); t = G.wall[G.back--]; }
  P.hand.push(t); sortT(P.hand);
  G.drawn = t; G.kongDraw = !!fromBack; G.turn = p; G.phase = "turn"; G.justClaimed = false;
  return true;
}
function toDraw(G, p, back) { // next player must take a tile from the wall (or a replacement from the end after a kong)
  G.turn = p; G.drawn = null; G.kongDraw = false; G.justClaimed = false;
  if (remaining(G) <= 0) return exhaust(G);
  G.phase = "draw"; G.drawBack = !!back; return true;
}
function exhaust(G) { G.phase = "end"; G.result = { draw: true }; return false; }
function winCtx(G, p, extra) {
  const P = G.players[p];
  return { melds: P.melds, flowers: P.flowers, seatWind: seatWind(G, p), prevWind: G.prevWind, joker: G.joker, ...extra };
}
function tsumoWin(G, p) {
  if (G.phase !== "turn" || G.turn !== p || G.justClaimed) return null;
  const P = G.players[p];
  const r = bestWin(P.hand, winCtx(G, p, { tsumo: true, kongDraw: G.kongDraw, lastTile: remaining(G) === 0, heavenly: G.firstGo && p === G.dealer }));
  return r && r.fan >= G.minFan ? r : null;
}
function ronWin(G, q, t, robKong) {
  const P = G.players[q];
  const r = bestWin(P.hand.concat(t), winCtx(G, q, { tsumo: false, robKong: !!robKong, lastTile: remaining(G) === 0 }));
  return r && r.fan >= G.minFan ? r : null;
}
/* Options for seat p right now. */
function options(G, p) {
  if (G.phase === "draw" && G.turn === p) return { draw: true, back: !!G.drawBack };
  if (G.phase === "turn" && G.turn === p) {
    const P = G.players[p], c = counts(P.hand), o = { discard: [...new Set(P.hand)] };
    if (tsumoWin(G, p)) o.tsumo = true;
    if (!G.justClaimed && remaining(G) > 0) {
      o.ckong = []; o.akong = [];
      for (let t = 0; t < 34; t++) if (c[t] === 4 && t !== G.joker) o.ckong.push(t);
      for (const m of P.melds) if (m.type === "pung" && c[m.tiles[0]]) o.akong.push(m.tiles[0]);
    }
    return o;
  }
  if (G.phase === "claim" && G.claims && G.claims.opts[p] && !(p in G.claims.choice)) return G.claims.opts[p];
  return null;
}
function claimOptions(G, from, t, robKong) {
  const opts = {};
  if (G.joker != null && t === G.joker) return opts;
  for (let k = 1; k <= 3; k++) {
    const q = (from + k) % 4, P = G.players[q], c = counts(P.hand), o = {};
    if (ronWin(G, q, t, robKong)) o.ron = true;
    if (!robKong) {
      if (c[t] >= 2) o.pung = true;
      if (c[t] === 3 && remaining(G) > 0) o.kong = true;
      if (k === 1 && t < 27) {
        const r = t % 9, ch = [];
        if (r >= 2 && c[t - 2] && c[t - 1]) ch.push([t - 2, t - 1]);
        if (r >= 1 && r <= 7 && c[t - 1] && c[t + 1]) ch.push([t - 1, t + 1]);
        if (r <= 6 && c[t + 1] && c[t + 2]) ch.push([t + 1, t + 2]);
        if (ch.length) o.chow = ch;
      }
    }
    if (Object.keys(o).length) opts[q] = o;
  }
  return opts;
}
function removeTiles(hand, tiles) { for (const t of tiles) { const i = hand.indexOf(t); if (i < 0) throw new Error("tile not in hand " + t); hand.splice(i, 1); } }

function settle(M, G, winner, from, r, wt) {
  const base = PTS[Math.min(r.fan, CAP)], d = [0, 0, 0, 0];
  const pb = G.players[winner].paoBy;
  const paoHit = pb && (r.limit === pb.kind || r.items.some(i => i.key === pb.kind)) && pb.by !== winner;
  const total = from == null ? 3 * base : 2 * base;
  if (paoHit) { d[pb.by] -= total; d[winner] += total; }
  else if (from == null) { for (let q = 0; q < 4; q++) if (q !== winner) { d[q] -= base; d[winner] += base; } }
  else { d[from] -= 2 * base; d[winner] += 2 * base; }
  G.phase = "end";
  const f = r.form || {};
  G.result = { winner, from, winTile: wt != null ? wt : (from == null ? G.drawn : null), shape: f.special || "standard", sets: f.sets || null, pair: f.pair == null ? null : f.pair, jokers: G.joker != null ? G.players[winner].hand.filter(x => x === G.joker).length : 0,
    pao: paoHit ? pb.by : null, fan: r.fan, items: r.items, limit: r.limit || null, deltas: d, base, hand: G.players[winner].hand.slice() };
}
/* Apply an action from seat p. Returns true if it was legal. */
function act(M, p, a) {
  const G = M.G; if (!G || G.phase === "end") return false;
  const o = options(G, p); if (!o) return false;
  G.seq++;
  const P = G.players[p];
  if (G.phase === "draw") {
    if (a.type !== "draw") { G.seq--; return false; }
    const back = !!G.drawBack; draw(G, p, back); G.log.push({ p, a: "draw", back });
    return true;
  }
  if (G.phase === "turn") {
    if (a.type === "tsumo" && o.tsumo) { G.log.push({ p, a: "tsumo" }); settle(M, G, p, null, tsumoWin(G, p)); return true; }
    if (a.type === "discard" && o.discard.includes(a.tile)) {
      removeTiles(P.hand, [a.tile]); P.discards.push(a.tile); G.firstGo = false;
      G.last = { tile: a.tile, from: p }; G.log.push({ p, a: "discard", t: a.tile });
      const opts = claimOptions(G, p, a.tile, false);
      if (Object.keys(opts).length) { G.phase = "claim"; G.claims = { tile: a.tile, from: p, opts, choice: {}, rob: false }; }
      else toDraw(G, (p + 1) % 4, false);
      return true;
    }
    if (a.type === "ckong" && o.ckong && o.ckong.includes(a.tile)) {
      removeTiles(P.hand, [a.tile, a.tile, a.tile, a.tile]); P.melds.push({ type: "kong", tiles: [a.tile, a.tile, a.tile, a.tile], concealed: true });
      G.log.push({ p, a: "ckong", t: a.tile }); G.firstGo = false; toDraw(G, p, true); return true;
    }
    if (a.type === "akong" && o.akong && o.akong.includes(a.tile)) {
      G.firstGo = false;
      const opts = claimOptions(G, p, a.tile, true);
      if (Object.keys(opts).length) { G.phase = "claim"; G.claims = { tile: a.tile, from: p, opts, choice: {}, rob: true }; G.log.push({ p, a: "akong-try", t: a.tile }); return true; }
      finishAddKong(G, p, a.tile); return true;
    }
    G.seq--; return false;
  }
  if (G.phase === "claim") {
    const ok = a.type === "pass" || (a.type === "ron" && o.ron) || (a.type === "pung" && o.pung) || (a.type === "kong" && o.kong) ||
      (a.type === "chow" && o.chow && o.chow.some(x => x[0] === a.tiles[0] && x[1] === a.tiles[1]));
    if (!ok) { G.seq--; return false; }
    G.claims.choice[p] = a;
    if (Object.keys(G.claims.choice).length === Object.keys(G.claims.opts).length) resolveClaims(M, G);
    return true;
  }
  G.seq--; return false;
}
function finishAddKong(G, p, t) {
  const P = G.players[p], m = P.melds.find(x => x.type === "pung" && x.tiles[0] === t);
  removeTiles(P.hand, [t]); m.type = "kong"; m.tiles.push(t);
  G.log.push({ p, a: "akong", t }); toDraw(G, p, true);
}
function resolveClaims(M, G) {
  const C = G.claims, from = C.from, t = C.tile; G.claims = null;
  const order = [1, 2, 3].map(k => (from + k) % 4);
  const ch = q => C.choice[q] || { type: "pass" };
  const ronQ = order.find(q => ch(q).type === "ron");
  if (ronQ != null) {
    const r = ronWin(G, ronQ, t, C.rob);
    if (!C.rob) G.players[from].discards.pop(); else removeTiles(G.players[from].hand, [t]);
    G.players[ronQ].hand.push(t); sortT(G.players[ronQ].hand);
    G.log.push({ p: ronQ, a: "ron", t, from }); settle(M, G, ronQ, from, r, t); return;
  }
  if (C.rob) { G.phase = "turn"; finishAddKong(G, from, t); return; }
  const pk = order.find(q => ch(q).type === "pung" || ch(q).type === "kong");
  const chq = order.find(q => ch(q).type === "chow");
  const q = pk != null ? pk : chq;
  if (q == null) { toDraw(G, (from + 1) % 4, false); return; }
  const a = ch(q), P = G.players[q];
  G.players[from].discards.pop();
  if (a.type === "chow") { removeTiles(P.hand, a.tiles); P.melds.push({ type: "chow", tiles: sortT([t, ...a.tiles]), concealed: false, from }); }
  else if (a.type === "pung") { removeTiles(P.hand, [t, t]); P.melds.push({ type: "pung", tiles: [t, t, t], concealed: false, from }); }
  else { removeTiles(P.hand, [t, t, t]); P.melds.push({ type: "kong", tiles: [t, t, t, t], concealed: false, from }); }
  G.log.push({ p: q, a: a.type, t, from });
  if (G.pao && a.type !== "chow" && t >= 27) {
    const open = P.melds.filter(m => m.type !== "chow").map(m => m.tiles[0]);
    if (t >= 31 && [31, 32, 33].every(x => open.includes(x))) P.paoBy = { by: from, kind: "bigdragons" };
    if (t <= 30 && [27, 28, 29, 30].every(x => open.includes(x))) P.paoBy = { by: from, kind: "bigwinds" };
  }
  G.turn = q; G.phase = "turn"; G.drawn = null; G.firstGo = false;
  if (a.type === "kong") toDraw(G, q, true); else G.justClaimed = true;
}
/* After a hand ends: add scores, move on. */
function finishHand(M) {
  const G = M.G; if (!G || G.phase !== "end") return;
  if (G.result.deltas) G.result.deltas.forEach((d, i) => M.scores[i] += d);
  M.results.push({ handNo: M.handNo, ...G.result });
  M.handNo++;
  if (M.handNo >= M.handsTotal) { M.over = true; M.G = null; return; }
  startHand(M);
}
function placements(scores) { // 0 = first; ties share
  return scores.map(s => scores.filter(x => x > s).length);
}

/* ---------- what each seat may see ---------- */
function viewFor(M, s) {
  const G = M.G;
  const v = { me: s, seats: M.seats.map(x => ({ name: x.name, bot: !!x.bot, level: x.level || null, online: x.online !== false })), minFan: M.minFan, jokerMode: !!M.joker, paoMode: !!M.pao,
    handsTotal: M.handsTotal, handNo: M.handNo, scores: M.scores.slice(), over: M.over, results: M.results.length ? M.results[M.results.length - 1] : null };
  if (!G) return v;
  v.joker = G.joker; v.indicator = G.indicator; v.dice = G.dice; v.pao = G.pao;
  v.dealer = G.dealer; v.remaining = remaining(G); v.turn = G.turn; v.phase = G.phase; v.last = G.last; v.seq = G.seq; v.drawn = G.turn === s ? G.drawn : null;
  v.players = G.players.map((P, i) => ({ melds: P.melds, flowers: P.flowers, discards: P.discards, count: P.hand.length,
    hand: (i === s || G.phase === "end") ? P.hand : null, wind: seatWind(G, i) }));
  v.options = options(G, s);
  v.claimTile = G.claims ? { tile: G.claims.tile, from: G.claims.from, rob: G.claims.rob } : null;
  v.result = G.result;
  v.lastLog = G.log.slice(-1)[0] || null;
  v.log = G.log.slice(-8); v.logN = G.log.length;
  v.wallFront = G.front; v.wallBack = G.back; v.wallLen = G.wall.length; v.drawBack = !!G.drawBack;
  return v;
}

/* ---------- bots ---------- */
function visibleCounts(G, p) {
  const seen = counts(G.players[p].hand);
  for (const P of G.players) { for (const t of P.discards) seen[t]++; for (const m of P.melds) if (P !== G.players[p] || true) for (const t of m.tiles) seen[t]++; }
  return seen;
}
function shJ(c, k, jk) { if (jk == null || !c[jk]) return shantenK(c, k); const j = c[jk], c2 = c.slice(); c2[jk] = 0; return Math.max(-1, shantenK(c2, k) - j); }
function ukeire(c, k, seen, jk) {
  const s0 = shJ(c, k, jk); let u = 0;
  for (let t = 0; t < 34; t++) { const left = 4 - seen[t]; if (left <= 0) continue; c[t]++; if (shJ(c, k, jk) < s0) u += left; c[t]--; }
  return { s: s0, u };
}
function plan(G, p) { // what fan the bot is aiming for
  const P = G.players[p], all = P.hand.concat(...P.melds.map(m => m.tiles));
  const bySuit = [0, 0, 0, 0]; for (const t of all) bySuit[suitOf(t)]++;
  let dom = 0; for (let s = 1; s < 3; s++) if (bySuit[s] > bySuit[dom]) dom = s;
  const meldsOk = P.melds.every(m => m.tiles[0] >= 27 || suitOf(m.tiles[0]) === dom);
  return { dom, flush: meldsOk && bySuit[dom] + bySuit[3] >= 9, bySuit };
}
const valuableHonor = (G, p, t) => t >= 31 || t === 27 + seatWind(G, p) || t === 27 + G.prevWind;
function chooseDiscard(G, p, level, rng) {
  const P = G.players[p], k = P.melds.length, c = counts(P.hand), seen = visibleCounts(G, p);
  const pl = plan(G, p), danger = G.players.some((Q, i) => i !== p && Q.melds.length >= 3) || remaining(G) < 16;
  const safe = new Set(); G.players.forEach((Q, i) => { if (i !== p) Q.discards.forEach(t => safe.add(t)); });
  const cand = [];
  for (const t of new Set(P.hand)) {
    c[t]--; const { s, u } = ukeire(c, k, seen, G.joker); c[t]++;
    let score = -s * 1000 + u;
    if (t === G.joker) score -= 5000;
    if (level !== "easy") {
      if (isHonor(t) && c[t] === 1 && !valuableHonor(G, p, t)) score += 6;
      if (G.minFan > 0 || level === "hard") {
        if (valuableHonor(G, p, t) && c[t] >= 2) score -= G.minFan > 0 ? 80 : 25;
        if (pl.flush && t < 27 && suitOf(t) !== pl.dom) score += G.minFan >= 3 ? 260 : (level === "hard" ? 40 : 0);
        if (pl.flush && (suitOf(t) === pl.dom || t >= 27)) score -= G.minFan >= 3 ? 60 : 0;
      }
      if (level === "hard" && danger && s >= 2 && safe.has(t)) score += 400;
    }
    cand.push({ t, score });
  }
  cand.sort((a, b) => b.score - a.score);
  if (level === "easy" && rng() < 0.45) return cand[Math.floor(rng() * Math.min(5, cand.length))].t;
  if (level === "medium" && rng() < 0.08) return cand[Math.min(1, cand.length - 1)].t;
  return cand[0].t;
}
function bestShantenAfterDiscard(hand, k, jk) {
  const c = counts(hand); let best = 99;
  for (const t of new Set(hand)) { c[t]--; best = Math.min(best, shJ(c, k, jk)); c[t]++; }
  return best;
}
function botAct(M, p, level, rng = Math.random) {
  const G = M.G, o = options(G, p); if (!o) return null;
  const P = G.players[p], k = P.melds.length;
  if (G.phase === "draw") return { type: "draw" };
  if (G.phase === "turn") {
    if (o.tsumo) return { type: "tsumo" };
    if (level !== "easy") {
      for (const t of o.ckong || []) { const h = P.hand.filter(x => x !== t); if (bestShantenAfterDiscard(h, k + 1, G.joker) <= bestShantenAfterDiscard(P.hand, k, G.joker)) return { type: "ckong", tile: t }; }
      for (const t of o.akong || []) return { type: "akong", tile: t };
    }
    return { type: "discard", tile: chooseDiscard(G, p, level, rng) };
  }
  const t = G.claims.tile;
  if (o.ron) return { type: "ron" };
  const cur = shJ(counts(P.hand), k, G.joker);
  const pl = plan(G, p);
  if (o.pung || o.kong) {
    const h = P.hand.slice(); removeTiles(h, [t, t]);
    const after = bestShantenAfterDiscard(h, k + 1, G.joker);
    const want = after < cur || (after === cur && valuableHonor(G, p, t));
    const fits = !(G.minFan >= 3 && pl.flush && t < 27 && suitOf(t) !== pl.dom);
    if (want && fits && (level !== "easy" || rng() < 0.5)) return { type: o.kong && level === "hard" ? "kong" : "pung" };
  }
  if (o.chow && level !== "easy") {
    for (const pair of o.chow) {
      const h = P.hand.slice(); removeTiles(h, pair);
      const after = bestShantenAfterDiscard(h, k + 1, G.joker);
      const fits = G.minFan === 0 ? true : (pl.flush && suitOf(t) === pl.dom && cur <= 3);
      if (after < cur && fits && (level === "hard" || rng() < 0.7)) return { type: "chow", tiles: pair };
    }
  }
  return { type: "pass" };
}

return { nextTile, newMatch, startHand, act, options, viewFor, botAct, finishHand, placements, bestWin, shantenK, counts, PTS, CAP, isBonus, remaining };
})();


/* Fan names (used in results and the rules page) and beginner rules per version. */
const FAN = {
  chicken:        { cn: "雞胡", id: "Tangan ayam (tanpa fan)", en: "Chicken hand (no fan)", fan: 0, d: { id: "Menang tanpa kombinasi apa pun.", en: "A win with no scoring patterns.", zh: "没有任何番种的和牌。" } },
  allchows:       { cn: "平胡", id: "Semua urutan", en: "All chows", fan: 1, d: { id: "Keempat set adalah urutan.", en: "All four sets are runs.", zh: "四组面子都是顺子。" } },
  concealed:      { cn: "門前清", id: "Tangan tertutup", en: "Concealed hand", fan: 1, d: { id: "Menang tanpa pernah ambil buangan orang (chow/pung/kong terbuka).", en: "Win without claiming any discard.", zh: "没有吃、碰、明杠就和牌。" } },
  selfdrawn:      { cn: "自摸", id: "Tsumo (ambil sendiri)", en: "Self-drawn", fan: 1, d: { id: "Ubin kemenangan kamu ambil sendiri dari tembok.", en: "You draw the winning tile yourself.", zh: "自己摸到和牌的那张。" } },
  nojoker:        { cn: "無寶", id: "Menang tanpa joker", en: "No joker used", fan: 1, d: { id: "Mode joker aktif, tapi kamu menang tanpa memegang joker.", en: "Joker mode is on, but you win holding no joker.", zh: "开启百搭时，手上没有百搭牌而和牌。" } },
  noflowers:      { cn: "無花", id: "Tanpa bunga", en: "No flowers", fan: 1, d: { id: "Kamu tidak punya ubin bunga/musim sama sekali.", en: "You have no flower or season tiles.", zh: "没有任何花牌。" } },
  seatflower:     { cn: "正花", id: "Bunga kursimu", en: "Seat flower", fan: 1, d: { id: "Bunga dengan angka kursimu (Timur 1, Selatan 2, Barat 3, Utara 4).", en: "The flower numbered for your seat (East 1, South 2, West 3, North 4).", zh: "与你座位对应的花（东1、南2、西3、北4）。" } },
  seatseason:     { cn: "正季", id: "Musim kursimu", en: "Seat season", fan: 1, d: { id: "Ubin musim dengan angka kursimu.", en: "The season numbered for your seat.", zh: "与你座位对应的季节牌。" } },
  flowerset:      { cn: "一台花", id: "Satu set bunga", en: "Full set of flowers", fan: 2, d: { id: "Keempat bunga 梅蘭菊竹.", en: "All four flowers 梅蘭菊竹.", zh: "集齐梅兰菊竹。" } },
  seasonset:      { cn: "一台季", id: "Satu set musim", en: "Full set of seasons", fan: 2, d: { id: "Keempat musim 春夏秋冬.", en: "All four seasons 春夏秋冬.", zh: "集齐春夏秋冬。" } },
  dragon:         { cn: "箭刻", id: "Kembar tiga naga", en: "Dragon pung", fan: 1, d: { id: "Tiap pung naga merah, hijau, atau putih.", en: "Each pung of red, green or white dragons.", zh: "每一组中、发、白的刻子。" } },
  seatwind:       { cn: "門風", id: "Angin kursimu", en: "Seat wind", fan: 1, d: { id: "Pung angin yang sama dengan kursimu.", en: "A pung of your own seat's wind.", zh: "自己门风的刻子。" } },
  prevwind:       { cn: "圈風", id: "Angin putaran", en: "Round wind", fan: 1, d: { id: "Pung angin putaran (di sini selalu Timur).", en: "A pung of the round wind (always East here).", zh: "圈风的刻子（本站固定为东风）。" } },
  kongbloom:      { cn: "槓上開花", id: "Menang setelah kong", en: "Win on kong tile", fan: 1, d: { id: "Tsumo dengan ubin pengganti setelah kong.", en: "Self-draw with the replacement tile after a kong.", zh: "杠后补牌自摸。" } },
  robkong:        { cn: "搶槓", id: "Rebut kong", en: "Robbing the kong", fan: 1, d: { id: "Menang dari ubin yang dipakai lawan untuk menambah kong.", en: "Win on the tile an opponent adds to a kong.", zh: "抢别人加杠的那张牌和牌。" } },
  lastdraw:       { cn: "海底撈月", id: "Ubin terakhir tembok", en: "Last tile of the wall", fan: 1, d: { id: "Tsumo dengan ubin paling terakhir.", en: "Self-draw on the very last tile.", zh: "摸最后一张牌自摸。" } },
  lastdiscard:    { cn: "河底撈魚", id: "Buangan terakhir", en: "Last discard", fan: 1, d: { id: "Menang dari buangan paling terakhir.", en: "Win on the very last discard.", zh: "和最后一张打出的牌。" } },
  mixedterminals: { cn: "混么九", id: "Campur ujung & kehormatan", en: "Mixed terminals", fan: 1, d: { id: "Semua set & pasang dari angka 1, 9, dan ubin kehormatan.", en: "Every set and the pair are 1s, 9s or honors.", zh: "全部由幺九牌和字牌组成。" } },
  allpungs:       { cn: "對對胡", id: "Semua kembar tiga", en: "All pungs", fan: 3, d: { id: "Keempat set adalah pung/kong.", en: "All four sets are pungs or kongs.", zh: "四组都是刻子或杠。" } },
  mixedone:       { cn: "混一色", id: "Satu jenis + kehormatan", en: "Half flush", fan: 3, d: { id: "Hanya satu jenis angka, ditambah angin/naga.", en: "One number suit plus winds/dragons.", zh: "一种数牌加字牌。" } },
  sevenpairs:     { cn: "七對子", id: "Tujuh pasang", en: "Seven pairs", fan: 4, d: { id: "Tujuh pasangan, tanpa set.", en: "Seven pairs instead of sets.", zh: "七个对子。" } },
  smalldragons:   { cn: "小三元", id: "Tiga naga kecil", en: "Little three dragons", fan: 5, d: { id: "Dua pung naga + pasangan naga ketiga.", en: "Two dragon pungs plus a pair of the third.", zh: "两组箭刻加第三种箭牌作将。" } },
  smallwinds:     { cn: "小四喜", id: "Empat angin kecil", en: "Little four winds", fan: 6, d: { id: "Tiga pung angin + pasangan angin keempat.", en: "Three wind pungs plus a pair of the fourth.", zh: "三组风刻加第四种风作将。" } },
  pureone:        { cn: "清一色", id: "Satu jenis murni", en: "Full flush", fan: 7, d: { id: "Semua ubin dari satu jenis angka saja.", en: "Every tile from one number suit.", zh: "全部是同一种数牌。" } },
  bigdragons:     { cn: "大三元", id: "Tiga naga besar", en: "Big three dragons", fan: 8, d: { id: "Pung ketiga naga.", en: "Pungs of all three dragons.", zh: "中发白三组刻子。" } },
  orphans:        { cn: "十三么", id: "Tiga belas yatim", en: "Thirteen orphans", fan: 10, limit: true, d: { id: "Satu dari tiap 1, 9, angin, naga + satu pasangannya.", en: "One of each 1, 9, wind and dragon, plus one pair.", zh: "幺九牌和字牌各一张，再加其中一对。" } },
  bigwinds:       { cn: "大四喜", id: "Empat angin besar", en: "Big four winds", fan: 10, limit: true, d: { id: "Pung keempat angin.", en: "Pungs of all four winds.", zh: "东南西北四组刻子。" } },
  allhonors:      { cn: "字一色", id: "Semua kehormatan", en: "All honors", fan: 10, limit: true, d: { id: "Hanya angin dan naga.", en: "Only winds and dragons.", zh: "全部是字牌。" } },
  allterminals:   { cn: "清么九", id: "Semua ujung", en: "All terminals", fan: 10, limit: true, d: { id: "Hanya angka 1 dan 9.", en: "Only 1s and 9s.", zh: "全部是一和九。" } },
  fourconcealed:  { cn: "坎坎胡", id: "Empat pung tertutup", en: "Four concealed pungs", fan: 10, limit: true, d: { id: "Empat pung tanpa ambil buangan, menang tsumo.", en: "Four pungs, none claimed, won by self-draw.", zh: "四组暗刻并自摸。" } },
  fourkongs:      { cn: "十八羅漢", id: "Empat kong", en: "Four kongs", fan: 10, limit: true, d: { id: "Empat kong.", en: "Four kongs.", zh: "四组杠。" } },
  eightflowers:   { cn: "八仙過海", id: "Delapan bunga", en: "All eight flowers", fan: 10, limit: true, d: { id: "Kumpulkan kedelapan bunga & musim.", en: "Collect all eight flowers and seasons.", zh: "集齐八张花牌。" } },
  heavenly:       { cn: "天胡", id: "Menang dari langit", en: "Heavenly hand", fan: 10, limit: true, d: { id: "Dealer langsung menang dengan ubin awal.", en: "The dealer wins with the starting tiles.", zh: "庄家起手即和。" } },
};
function fanName(key){ const f = FAN[key]; if (!f) return key; return LANG === "zh" ? f.cn : `${f.cn} · ${f[LANG] || f.id}`; }

const RULES = {
  hk: {
    steps: {
      id: ["Pakai 144 ubin: 136 ubin biasa + 8 bunga/musim. Tiap pemain mulai dengan 13 ubin, dealer (Timur) 14.",
        "Giliran berputar: ambil 1 ubin, lalu buang 1. Dapat ubin bunga? Taruh di samping dan ambil pengganti.",
        "Ambil buangan orang lain: <b>Pung</b> (punya 2 yang sama), <b>Kong</b> (punya 3), atau <b>Chow</b> (urutan, hanya dari pemain sebelum kamu).",
        "Menang (<b>Hu / 食糊</b>) saat punya 4 set + 1 pasang. Bisa dari buangan orang atau tsumo (ambil sendiri).",
        "Setiap kombinasi bernilai <b>fan</b>. Di mode 3 fan atau 5 fan, kamu baru boleh menang kalau fan-mu cukup.",
        "Tsumo: ketiga lawan bayar. Menang dari buangan: yang membuang bayar 2x. Poin di sini hanya skor permainan, bukan uang."],
      en: ["144 tiles: 136 regular tiles plus 8 flowers/seasons. Everyone starts with 13 tiles, the dealer (East) with 14.",
        "Take turns: draw 1 tile, then discard 1. Draw a flower? Set it aside and draw a replacement.",
        "Claim someone's discard: <b>Pung</b> (you hold 2 of it), <b>Kong</b> (you hold 3) or <b>Chow</b> (a run, only from the player before you).",
        "Win (<b>Hu / 食糊</b>) with 4 sets plus 1 pair, either from a discard or by self-draw.",
        "Every pattern is worth <b>fan</b>. In 3-fan or 5-fan mode you can only win once you have enough fan.",
        "Self-draw: all three opponents pay. Win on a discard: the discarder pays double. Points are game score only, never money."],
      zh: ["共 144 张：136 张普通牌加 8 张花牌。每人起手 13 张，庄家（东）14 张。",
        "轮流摸一张、打一张。摸到花牌就放在一旁并补一张。",
        "可以要别人打出的牌：<b>碰</b>（手上有两张）、<b>杠</b>（有三张）或<b>吃</b>（顺子，只能吃上家）。",
        "凑成 4 组面子 + 1 对将就能<b>食糊</b>，可以和别人打的牌，也可以自摸。",
        "每种牌型都有<b>番</b>。三番起和或五番起和模式下，番数够了才能和。",
        "自摸：三家都付；点炮：打出那张的人付两倍。分数只是游戏积分，不是钱。"] },
    modes: {
      id: [["雞胡 · Mode ayam", "Boleh menang tanpa fan sama sekali. Paling santai, cocok untuk pemula."], ["三番起糊 · 3 fan", "Butuh minimal 3 fan. Mode paling umum di Hong Kong."], ["五番起糊 · 5 fan", "Butuh minimal 5 fan. Lebih sulit, harus sengaja mengejar kombinasi."]],
      en: [["雞胡 · Chicken mode", "You may win with zero fan. The most relaxed mode, great for beginners."], ["三番起糊 · 3 fan", "You need at least 3 fan. The most common Hong Kong table rule."], ["五番起糊 · 5 fan", "You need at least 5 fan. Harder: you have to chase patterns on purpose."]],
      zh: [["雞胡 · 鸡糊模式", "零番也可以和，最轻松，适合新手。"], ["三番起糊", "至少三番才能和，是香港最常见的规则。"], ["五番起糊", "至少五番才能和，更难，要刻意做牌。"]] },
    fans: Object.keys(FAN),
  },
  mcr: {
    steps: {
      id: ["Versi resmi turnamen (国标麻将). 136 ubin; ubin bunga opsional dan tidak dihitung untuk syarat menang.",
        "Cara main sama: ambil, buang, chow/pung/kong, menang dengan 4 set + 1 pasang.",
        "Bedanya: kamu wajib punya minimal <b>8 poin</b> dari daftar 81 kombinasi.",
        "Kombinasi dijumlahkan, tapi beberapa sudah termasuk yang lain (tidak dihitung dobel).",
        "Tips pemula: kejar 混一色 (6), 碰碰和 (6) atau 五门齐 (6), lalu tambah kombinasi kecil sampai 8."],
      en: ["The official tournament version (国标麻将). 136 tiles; flowers are optional and never count toward the minimum.",
        "Same flow: draw, discard, chow/pung/kong, win with 4 sets plus 1 pair.",
        "The difference: you need at least <b>8 points</b> from a list of 81 patterns.",
        "Patterns add up, but some already include others (no double counting).",
        "Beginner tip: aim for Half Flush (6), All Pungs (6) or All Types (6), then add small patterns to reach 8."],
      zh: ["正式比赛使用的国标麻将，共 136 张；花牌可选，且不计入起和番。",
        "流程相同：摸牌、打牌、吃碰杠，凑 4 组面子 + 1 对将和牌。",
        "区别在于：必须从 81 种番种里凑够<b>8 番</b>才能和。",
        "番种可以相加，但有些番种已包含其他番种，不能重复计算。",
        "新手建议：先做混一色（6）、碰碰和（6）或五门齐（6），再补小番凑满 8 番。"] },
    table: [["大四喜", "Big Four Winds", "Empat angin besar", 88], ["大三元", "Big Three Dragons", "Tiga naga besar", 88], ["十三幺", "Thirteen Orphans", "Tiga belas yatim", 88], ["九莲宝灯", "Nine Gates", "Sembilan gerbang", 88], ["绿一色", "All Green", "Semua hijau", 88],
      ["字一色", "All Honors", "Semua kehormatan", 64], ["四暗刻", "Four Concealed Pungs", "Empat pung tertutup", 64], ["小四喜", "Little Four Winds", "Empat angin kecil", 64], ["小三元", "Little Three Dragons", "Tiga naga kecil", 64], ["清幺九", "All Terminals", "Semua ujung", 64],
      ["七对", "Seven Pairs", "Tujuh pasang", 24], ["清一色", "Full Flush", "Satu jenis murni", 24], ["碰碰和", "All Pungs", "Semua kembar tiga", 6], ["混一色", "Half Flush", "Satu jenis + kehormatan", 6], ["五门齐", "All Types", "Semua jenis", 6],
      ["不求人", "Fully Concealed (self-drawn)", "Tertutup + tsumo", 4], ["门前清", "Concealed Hand", "Tangan tertutup", 2], ["平和", "All Chows", "Semua urutan", 2], ["箭刻", "Dragon Pung", "Pung naga", 2], ["断幺", "All Simples", "Tanpa 1, 9 & kehormatan", 2],
      ["自摸", "Self-drawn", "Tsumo", 1], ["无字", "No Honors", "Tanpa kehormatan", 1], ["单钓将", "Single Wait", "Tunggu satu ubin", 1], ["花牌", "Flower (each)", "Bunga (tiap ubin)", 1]],
  },
  riichi: {
    steps: {
      id: ["Versi Jepang. 136 ubin, tanpa bunga. Tiap pemain mulai dengan 25.000 poin.",
        "Untuk menang kamu butuh 4 set + 1 pasang <b>dan minimal 1 yaku</b> (kombinasi). Tanpa yaku, tidak boleh menang.",
        "Yaku paling gampang: <b>Riichi</b>. Kalau tanganmu tertutup dan tinggal 1 ubin lagi (tenpai), deklarasi riichi dengan taruh 1.000 poin.",
        "<b>Furiten</b>: kalau ubin yang kamu tunggu sudah pernah kamu buang sendiri, kamu tidak boleh menang dari buangan orang.",
        "<b>Dora</b> adalah ubin bonus (ditunjuk di tembok). Tiap dora = +1 han, tapi dora bukan yaku.",
        "Chow/pung terbuka membuat banyak yaku hilang atau turun nilainya. Pemula: main tertutup dulu dan cari riichi."],
      en: ["The Japanese version. 136 tiles, no flowers. Everyone starts with 25,000 points.",
        "To win you need 4 sets plus 1 pair <b>and at least 1 yaku</b> (scoring pattern). No yaku, no win.",
        "The easiest yaku is <b>Riichi</b>: with a closed hand one tile from winning (tenpai), declare riichi and put down 1,000 points.",
        "<b>Furiten</b>: if you already discarded a tile you're waiting on, you can't win on someone else's discard.",
        "<b>Dora</b> are bonus tiles shown on the wall. Each dora is +1 han, but dora is not a yaku.",
        "Open calls (chow/pung) remove or lower many yaku. Beginners: keep your hand closed and go for riichi."],
      zh: ["日本立直麻将，136 张，没有花牌。每人起始 25,000 点。",
        "和牌需要 4 组面子 + 1 对将，<b>而且至少要有 1 个役</b>。没有役就不能和。",
        "最简单的役是<b>立直</b>：门清且只差一张（听牌）时宣告立直，并放出 1,000 点。",
        "<b>振听</b>：如果你听的牌自己已经打过，就不能荣和别人打出的牌。",
        "<b>宝牌（dora）</b>是奖励牌，每张 +1 翻，但宝牌本身不算役。",
        "吃、碰会让很多役消失或降低翻数。新手建议门清，以立直为目标。"] },
    table: [["立直", "Riichi", "Riichi", "1"], ["一発", "Ippatsu (win within 1 turn of riichi)", "Ippatsu (menang 1 putaran setelah riichi)", "1"], ["門前清自摸和", "Closed self-draw", "Tsumo tertutup", "1"], ["平和", "Pinfu (all chows, open wait)", "Pinfu (semua urutan)", "1"], ["断幺九", "All simples", "Tanpa 1, 9 & kehormatan", "1"],
      ["一盃口", "Two identical chows", "Dua urutan kembar", "1"], ["役牌", "Dragon / seat / round wind pung", "Pung naga / angin kursi / angin putaran", "1"], ["三色同順", "Same run in all 3 suits", "Urutan sama di 3 jenis", "2 (1)"], ["一気通貫", "Straight 1–9 in one suit", "Urutan 1–9 satu jenis", "2 (1)"],
      ["七対子", "Seven pairs", "Tujuh pasang", "2"], ["対々和", "All pungs", "Semua kembar tiga", "2"], ["三暗刻", "Three concealed pungs", "Tiga pung tertutup", "2"], ["混一色", "Half flush", "Satu jenis + kehormatan", "3 (2)"], ["純全帯么九", "Terminals in every set", "Ujung di setiap set", "3 (2)"],
      ["清一色", "Full flush", "Satu jenis murni", "6 (5)"], ["役満", "Yakuman: 国士無双, 四暗刻, 大三元…", "Yakuman: 国士無双, 四暗刻, 大三元…", "13"]],
  },
  indo: {
    steps: {
      id: ["Di Indonesia, mahjong biasanya dimainkan dengan dasar aturan <b>Hong Kong</b> (144 ubin, bunga, chow/pung/kong, 4 set + 1 pasang).",
        "Banyak keluarga menambah <b>joker (pao)</b>: dadu dilempar, satu ubin dibuka dari tembok, dan ubin <b>berikutnya</b> jadi joker (buka 6 Bambu → joker 7 Bambu).",
        "Joker bisa menggantikan ubin apa saja di tanganmu untuk melengkapi set atau pasangan. Joker yang dibuang tidak bisa diambil orang.",
        "Banyak meja juga memakai <b>tanggung jawab (包)</b>: yang menyuapi kombinasi besar (Tiga Naga Besar, Empat Angin Besar) membayar semuanya.",
        "Syarat fan berbeda-beda: ada yang main <b>ayam</b> (0 fan), ada yang <b>3 fan</b> atau <b>5 fan</b>. Sepakati dulu sebelum main.",
        "Tidak ada buku aturan resmi untuk versi Indonesia, jadi tiap keluarga bisa beda. Di JagoMahjong, preset <b>Indonesia</b> = Hong Kong + joker + tanggung jawab, dengan mode ayam."],
      en: ["In Indonesia, mahjong is usually played on <b>Hong Kong</b> rules (144 tiles, flowers, chow/pung/kong, 4 sets + 1 pair).",
        "Many families add a <b>joker (pao)</b>: roll the dice, flip one tile from the wall, and the <b>next</b> tile is the joker (flip 6 Bamboo → joker 7 Bamboo).",
        "A joker can stand in for any tile in your hand to finish a set or pair. A discarded joker can't be claimed.",
        "Many tables also use <b>responsibility (包)</b>: whoever feeds a big hand (Big Three Dragons, Big Four Winds) pays everything.",
        "The fan minimum varies: some play <b>chicken</b> (0 fan), others <b>3 fan</b> or <b>5 fan</b>. Agree before you start.",
        "There's no official rulebook for an Indonesian version, so every family differs a bit. On JagoMahjong the <b>Indonesia</b> preset = Hong Kong + joker + responsibility, in chicken mode."],
      zh: ["在印尼，麻将通常以<b>港式</b>规则为基础（144 张、花牌、吃碰杠、4 组面子 + 1 对将）。",
        "很多家庭会加上<b>百搭（pao）</b>：掷骰后从牌墙翻开一张，它的<b>下一张</b>就是百搭（翻六条 → 七条）。",
        "百搭可以代替手中任何牌来凑成面子或将。打出的百搭别人不能要。",
        "很多牌桌也用<b>包牌</b>：喂了大牌（大三元、大四喜）的人要全部支付。",
        "起和番数各不相同：有人打<b>鸡糊</b>（0 番），也有<b>三番</b>或<b>五番</b>起和，开打前先说好。",
        "印尼玩法没有官方规则书，每个家庭都略有不同。JagoMahjong 的<b>印尼</b>预设 = 港式 + 百搭 + 包牌，鸡糊模式。"] },
  },
  american: {
    steps: {
      id: ["Versi Amerika memakai 152 ubin, termasuk 8 <b>joker</b>.",
        "Sebelum main ada <b>Charleston</b>: oper 3 ubin ke kiri, ke depan, lalu ke kanan.",
        "Tangan menang harus cocok dengan salah satu pola di <b>kartu NMJL</b> yang berganti setiap tahun.",
        "Joker bisa menggantikan ubin di pung, kong, atau quint, tapi tidak di pasangan atau ubin tunggal.",
        "Karena kartunya berhak cipta dan berubah tiap tahun, mode main American di JagoMahjong masih <b>segera hadir</b>."],
      en: ["American mahjong uses 152 tiles, including 8 <b>jokers</b>.",
        "Before play there's the <b>Charleston</b>: pass 3 tiles left, across, then right.",
        "A winning hand must match one of the patterns on the <b>NMJL card</b>, which changes every year.",
        "Jokers can stand in for tiles in pungs, kongs or quints, but not in pairs or single tiles.",
        "Because the card is copyrighted and changes yearly, American play on JagoMahjong is still <b>coming soon</b>."],
      zh: ["美式麻将共 152 张，包括 8 张<b>百搭牌</b>。",
        "开局前要进行<b>换牌（Charleston）</b>：依次向左、对面、右边各传 3 张。",
        "和牌必须符合每年更新的 <b>NMJL 牌卡</b>上的某个牌型。",
        "百搭牌可以代替刻子、杠或五张组中的牌，但不能用在对子或单张。",
        "由于牌卡受版权保护且每年更换，JagoMahjong 的美式对局<b>即将推出</b>。"] },
  },
};


/* ===================== languages ===================== */
const STR = {
id: {
  play_now:"Main sekarang",
  th_games:"Main", guest_name:"Nama kamu (kalau belum masuk akun)", back_to_game:"← Kembali ke meja",
  set_eyebrow:"Pengaturan", set_h:"Atur JagoMahjong", set_theme:"Tema", set_theme_p:"Mode gelap lebih nyaman di malam hari.", th_auto:"Otomatis", th_light:"Terang", th_dark:"Gelap",
  set_lang:"Bahasa", set_lang_p:"Bahasa untuk seluruh situs.", set_variant:"Versi mahjong", set_variant_p:"Dipakai untuk tips skor dan pelajaran.",
  set_onetap:"Buang sekali ketuk", set_onetap_p:"Langsung buang saat ubin diketuk, tanpa tombol konfirmasi.",
  set_acct:"Akun", set_acct_guest:"Belum masuk. Progres hanya tersimpan di perangkat ini.", set_reset:"Reset progres", set_reset_p:"Hapus rating, streak, dan statistik. Tidak bisa dibatalkan.",
  reset_btn:"Reset", reset_sure:"Yakin? Ketuk lagi", reset_done:"Progres direset.",
  nav_daily:"Puzzle Harian", nav_practice:"Latihan", nav_learn:"Belajar", nav_rank:"Peringkat", rating:"Rating",
  tab_home:"Beranda", tab_daily:"Harian", tab_practice:"Latihan", tab_learn:"Belajar", tab_rank:"Peringkat",
  hero_eyebrow:"Mahjong online untuk Indonesia", hero_h1:"Main mahjong bareng teman, tanpa judi.",
  hero_lead:"Main mahjong Hong Kong dengan 3 orang lain: teman lewat kode party, lawan online, atau bot. Asah skill lewat puzzle harian dan naik peringkat.",
  hero_cta1:"Main puzzle hari ini", hero_cta2:"Belajar dari nol", trust1:"100% gratis untuk mulai", trust2:"Tanpa taruhan &amp; tanpa koin", trust3:"Main dengan teman atau bot",
  home_label:"Puzzle hari ini · #{n}", home_table_h:"Buang satu ubin. Mana yang terbaik?", home_answer:"Jawab sekarang", home_hint:"Rata-rata 30 detik.", home_done_ok:"Kamu sudah benar hari ini ✅", home_done_bad:"Sudah dijawab. Coba latihan!",
  how_h:"Cara kerjanya", how1_h:"Main di meja", how1_p:"Duduk di meja bersama 3 pemain: teman, orang lain online, atau bot. Pilih mode ayam, 3 fan, atau 5 fan, pakai joker atau tidak.",
  how2_h:"Puzzle harian", how2_p:"Satu tangan baru tiap hari: ubin mana yang harus dibuang? Lihat penjelasannya dan jaga streak 🔥.",
  how3_h:"Naik peringkat", how3_p:"Rating main mulai dari 100 dan naik tiap kamu menang. Lihat siapa yang paling jago di Indonesia.",
  var_h:"Main versi apa?", var_p:"Puzzle efisiensi ubin berlaku untuk semua versi di bawah. Pilih versimu supaya pelajaran dan tips skor sesuai dengan cara kamu main.",
  vg_hk_h:"Hong Kong (Kanton)", vg_hk_p:"Ada ubin bunga, skornya pakai <b>fan / tai</b>. Paling umum dimainkan keluarga Tionghoa di Indonesia.",
  vg_mcr_h:"Chinese Official (MCR)", vg_mcr_p:"Butuh minimal <b>8 poin</b> untuk menang, banyak pola bernama. Dipakai di turnamen resmi.",
  vg_ri_h:"Riichi (Jepang)", vg_ri_p:"Ada deklarasi <b>“riichi”</b> dan ubin bonus <b>dora</b>. Populer di game online.",
  vg_am_h:"American <span class='tier'>segera</span>", vg_am_p:"Pakai kartu tahunan, <b>joker</b>, dan oper ubin di awal (Charleston). Aturannya beda, jadi menyusul.",
  soon:"segera", v_hk:"Hong Kong", v_mcr:"MCR", v_riichi:"Riichi", v_american:"American",
  board_h:"Papan peringkat", board_all:"Lihat semua peringkat",
  daily_eyebrow:"Puzzle harian #{n} · tingkat {d}", daily_h:"Ubin mana yang kamu buang?", daily_tlabel:"Tanganmu · 14 ubin · klik satu ubin untuk dibuang",
  daily_prompt:"Cari buangan yang paling cepat membawa tanganmu ke siap menang.", discard_btn:"Buang ubin ini", next_btn:"Puzzle berikutnya →",
  sel_none:"Belum ada ubin dipilih.", sel:"Dipilih: {t}", answered:"Sudah dijawab.",
  prac_eyebrow:"Latihan bebas", prac_h:"Latihan tanpa henti", prac_left:"{n} tersisa hari ini (gratis)", prac_label:"Puzzle latihan · tingkat {d}",
  prac_prompt:"Pilih ubin yang paling buruk untuk tanganmu, lalu buang.",
  prac_out_h:"Jatah latihan gratis hari ini habis", prac_out_p:"Kamu sudah main {n} puzzle latihan. Datang lagi besok, atau buka latihan tanpa batas dengan Pro.", see_pro:"Lihat Pro", daily_btn:"Puzzle harian",
  good:"Tepat!", bad:"Belum tepat.", rating_delta:"rating {d}", or:"atau",
  ex_good:"Buang {t} memberi {u} ubin yang bisa memperbaiki tanganmu. Itu jumlah terbanyak dari semua pilihan.",
  ex_back:"Buang {t} membuat tanganmu mundur satu langkah. Ubin itu sedang dipakai di set yang hampir jadi. Yang terbaik: buang {best} ({u} ubin membantu).",
  ex_less:"Buang {t} menyisakan {m} ubin yang membantu, sedangkan {best} menyisakan {u}. Simpan ubin yang saling nyambung, buang yang paling sendirian.",
  row_tenpai:"langsung siap menang (tenpai)", row_sh:"{n} langkah lagi ke siap menang", row_help:"Ubin yang membantu:", row_discard:"Buang {t}", row_mine:"pilihanmu", row_tiles:"{n} ubin", row_kinds:"{n} jenis",
  share_btn:"Salin hasil untuk dibagikan", more_practice:"Latihan lagi", new_tomorrow:"Puzzle baru besok.", copied:"Tersalin! Tempel di WhatsApp atau IG story.", copy_below:"Salin teks di bawah:",
  share:"JagoMahjong #{n} {mark} {s} dtk\n🔥 streak {st} · rating {r}\nAsah mahjong-mu (gratis, tanpa judi)",
  st_rating:"Rating · {tier}", st_streak:"Streak sekarang", st_best:"Streak terbaik", st_acc:"Akurasi · {n} puzzle",
  tiers:["Pemula","Perunggu","Perak","Emas","Giok","Master"],
  tip_hk:"Tips Hong Kong: tangan bersih satu jenis (semua karakter, misalnya) bernilai banyak fan. Kalau tanganmu sudah condong ke satu jenis, pertimbangkan buang jenis lain.",
  tip_mcr:"Tips MCR: kamu butuh 8 poin untuk menang, jadi cepat siap menang saja tidak cukup. Simpan ubin yang membuka pola bernilai.",
  tip_riichi:"Tips Riichi: tangan tertutup bisa deklarasi riichi untuk tambahan skor. Efisiensi ubin seperti puzzle ini adalah skill nomor satu di Riichi.",
  learn_eyebrow:"Belajar", learn_h:"Dari nol sampai jago", learn_p:"Tiga pelajaran dasar gratis. Pelajaran lanjutan dan skor per versi ada di Pro.",
  lv_basic:"Dasar", lv_mid:"Menengah", lv_score:"Skor", min:"{n} menit", free_tag:"gratis", pro_tag:"khusus Pro",
  all_lessons:"← Semua pelajaran", lesson_n:"Pelajaran {n}", try_daily:"Coba di puzzle harian", next_lesson:"Lanjut: {t}",
  rank_eyebrow:"Peringkat", rank_h:"Siapa yang paling jago?", tab_rating:"Rating", tab_today:"Tercepat hari ini", tiers_h:"Tingkatan",
  th_player:"Pemain", th_rating:"Rating", th_streak:"Streak", th_time:"Waktu", you:"Kamu", player:"Pemain", secs:"{s} dtk",
  b_live:"Langsung diperbarui. Skormu masuk setiap kali kamu menjawab puzzle.", b_live_guest:"Masuk akun supaya skormu muncul di peringkat ini.", b_readonly:"Kamu bisa melihat peringkat, tapi skormu belum bisa disimpan di akun ini.",
  b_loading:"Memuat peringkat…", b_slow:"Peringkat online belum bisa dijangkau. Yang tampil sekarang hanya skormu.", b_off:"Peringkat online aktif saat kamu masuk akun. Untuk sekarang hanya skormu yang tampil.",
  b_empty:"Belum ada pemain. Jawab puzzle hari ini untuk jadi yang pertama.", b_empty_today:"Belum ada yang menjawab benar hari ini. Jadilah yang tercepat!",
  pro_h:"Latihan lebih banyak, naik rank lebih cepat", free:"Gratis", per_month:"/ bulan", start_play:"Mulai main", pay_soon:"Bayar pakai QRIS · segera hadir",
  free_list:"<li>Puzzle harian + streak</li><li>5 puzzle latihan per hari</li><li>3 pelajaran dasar</li><li>Rating &amp; papan peringkat</li><li class='soon'>Ada iklan (tidak pernah iklan judi)</li>",
  pro_list:"<li><b>Tanpa iklan</b></li><li>Latihan tanpa batas</li><li>Semua pelajaran + skor HK, MCR &amp; Riichi</li><li>Lencana Pro di peringkat</li><li class='soon'>Analisis permainanmu (segera)</li><li class='soon'>Main online berperingkat (segera)</li>",
  nogamble:"<b>Kami melawan judi online.</b> JagoMahjong tidak punya taruhan, koin, chip, atau hadiah uang, dan tidak akan pernah. Pro hanya membuka fitur belajar dan menghapus iklan. Iklan judi diblokir.",
  footer:"<b>JagoMahjong</b> · latihan mahjong untuk Indonesia · tanpa judi",
  ad:"Iklan", ad_space:"Ruang iklan", ad_house:"<b>Main tanpa iklan.</b> <span class='muted'>Pro: latihan tanpa batas, semua pelajaran, tanpa iklan.</span>",
  login:"Masuk", signup:"Daftar", logout:"Keluar", f_name:"Nama tampilan", f_name_hint:"Muncul di papan peringkat. 2–24 karakter.", f_email:"Email", f_pw:"Password", f_pw_hint:"Minimal 8 karakter",
  forgot:"Lupa password?", send_reset:"Kirim link reset", reset_h:"Reset password", reset_sent:"Cek email kamu. Kami kirim link untuk ganti password.",
  signup_sent:"Akun dibuat! Cek email kamu dan klik link konfirmasi, lalu masuk.", new_pw_h:"Buat password baru", new_pw:"Password baru", save_pw:"Simpan password", pw_saved:"Password diganti. Kamu sudah masuk.",
  auth_why:"Masuk supaya progresmu tersimpan di semua perangkat dan namamu muncul di peringkat.", have_acct:"Sudah punya akun? Masuk", no_acct:"Belum punya akun? Daftar gratis", back_login:"← Kembali ke masuk",
  e_name:"Nama harus 2–24 karakter.", e_pw:"Password minimal 8 karakter.", e_email:"Email belum benar.", e_fail:"Gagal: {m}", e_creds:"Email atau password salah.", e_unconfirmed:"Email belum dikonfirmasi. Cek kotak masukmu.",
  not_setup:"Fitur akun belum aktif di versi ini. Pemilik situs perlu menyambungkan Supabase (lihat SETTINGS di file).", logged_as:"Masuk sebagai {e}", working:"Sebentar…", close:"Tutup",
},
en: {
  play_now:"Play now",
  th_games:"Games", guest_name:"Your name (if not logged in)", back_to_game:"← Back to the table",
  set_eyebrow:"Settings", set_h:"Set up JagoMahjong", set_theme:"Theme", set_theme_p:"Dark mode is easier on the eyes at night.", th_auto:"Auto", th_light:"Light", th_dark:"Dark",
  set_lang:"Language", set_lang_p:"Language for the whole site.", set_variant:"Mahjong version", set_variant_p:"Used for scoring tips and lessons.",
  set_onetap:"One-tap discard", set_onetap_p:"Discard as soon as you tap a tile, with no confirm button.",
  set_acct:"Account", set_acct_guest:"Not logged in. Progress is only saved on this device.", set_reset:"Reset progress", set_reset_p:"Clears your rating, streak and stats. This can't be undone.",
  reset_btn:"Reset", reset_sure:"Sure? Tap again", reset_done:"Progress reset.",
  nav_daily:"Daily Puzzle", nav_practice:"Practice", nav_learn:"Learn", nav_rank:"Leaderboard", rating:"Rating",
  tab_home:"Home", tab_daily:"Daily", tab_practice:"Practice", tab_learn:"Learn", tab_rank:"Ranks",
  hero_eyebrow:"Online mahjong for Indonesia", hero_h1:"Play mahjong with friends, no gambling.",
  hero_lead:"Play Hong Kong mahjong with 3 others: friends with a party code, people online, or bots. Sharpen your skills with the daily puzzle and climb the ranks.",
  hero_cta1:"Play today's puzzle", hero_cta2:"Learn from scratch", trust1:"100% free to start", trust2:"No betting &amp; no coins", trust3:"Main dengan teman atau bot",
  home_label:"Today's puzzle · #{n}", home_table_h:"Discard one tile. Which is best?", home_answer:"Answer now", home_hint:"Takes about 30 seconds.", home_done_ok:"You got it right today ✅", home_done_bad:"Answered. Try some practice!",
  how_h:"How it works", how1_h:"Sit at the table", how1_p:"Play with 3 others: friends, people online, or bots. Choose chicken, 3-fan or 5-fan, with or without jokers.",
  how2_h:"Daily puzzle", how2_p:"A new hand every day: which tile do you discard? Read the explanation and keep your 🔥 streak.",
  how3_h:"Climb the ranks", how3_p:"Your game rating starts at 100 and rises every time you win. See who's best in Indonesia.",
  var_h:"Which version do you play?", var_p:"Tile-efficiency puzzles work for every version below. Pick yours so lessons and scoring tips match how you play.",
  vg_hk_h:"Hong Kong (Cantonese)", vg_hk_p:"Has flower tiles and scores in <b>fan / tai</b>. The most common version among Chinese-Indonesian families.",
  vg_mcr_h:"Chinese Official (MCR)", vg_mcr_p:"Needs at least <b>8 points</b> to win, with many named patterns. Used in official tournaments.",
  vg_ri_h:"Riichi (Japanese)", vg_ri_p:"Has the <b>“riichi”</b> declaration and <b>dora</b> bonus tiles. Popular in online games.",
  vg_am_h:"American <span class='tier'>soon</span>", vg_am_p:"Uses a yearly card, <b>jokers</b> and a tile pass at the start (the Charleston). The rules differ, so it comes later.",
  soon:"soon", v_hk:"Hong Kong", v_mcr:"MCR", v_riichi:"Riichi", v_american:"American",
  board_h:"Leaderboard", board_all:"See full leaderboard",
  daily_eyebrow:"Daily puzzle #{n} · level {d}", daily_h:"Which tile do you discard?", daily_tlabel:"Your hand · 14 tiles · tap a tile to discard",
  daily_prompt:"Find the discard that gets your hand ready to win fastest.", discard_btn:"Discard this tile", next_btn:"Next puzzle →",
  sel_none:"No tile selected yet.", sel:"Selected: {t}", answered:"Already answered.",
  prac_eyebrow:"Free practice", prac_h:"Endless practice", prac_left:"{n} left today (free)", prac_label:"Practice puzzle · level {d}",
  prac_prompt:"Pick the least useful tile in your hand, then discard it.",
  prac_out_h:"Today's free practice is used up", prac_out_p:"You've played {n} practice puzzles. Come back tomorrow, or unlock unlimited practice with Pro.", see_pro:"See Pro", daily_btn:"Daily puzzle",
  good:"Correct!", bad:"Not quite.", rating_delta:"rating {d}", or:"or",
  ex_good:"Discarding {t} leaves {u} tiles that improve your hand. That's the most of any choice.",
  ex_back:"Discarding {t} sets your hand back a step. That tile is part of an almost-finished set. Best: discard {best} ({u} useful tiles).",
  ex_less:"Discarding {t} leaves {m} useful tiles, while {best} leaves {u}. Keep tiles that connect, throw away the loneliest one.",
  row_tenpai:"ready to win right away (tenpai)", row_sh:"{n} step(s) from ready", row_help:"Useful tiles:", row_discard:"Discard {t}", row_mine:"your pick", row_tiles:"{n} tiles", row_kinds:"{n} kinds",
  share_btn:"Copy result to share", more_practice:"Practice more", new_tomorrow:"New puzzle tomorrow.", copied:"Copied! Paste it in WhatsApp or your IG story.", copy_below:"Copy the text below:",
  share:"JagoMahjong #{n} {mark} {s}s\n🔥 streak {st} · rating {r}\nTrain your mahjong (free, no gambling)",
  st_rating:"Rating · {tier}", st_streak:"Current streak", st_best:"Best streak", st_acc:"Accuracy · {n} puzzles",
  tiers:["Beginner","Bronze","Silver","Gold","Jade","Master"],
  tip_hk:"Hong Kong tip: a clean one-suit hand (all characters, say) is worth a lot of fan. If your hand already leans to one suit, consider dropping the others.",
  tip_mcr:"MCR tip: you need 8 points to win, so just getting ready fast isn't enough. Keep tiles that open valuable patterns.",
  tip_riichi:"Riichi tip: a closed hand can declare riichi for extra score. Tile efficiency like this puzzle is the number one skill in Riichi.",
  learn_eyebrow:"Learn", learn_h:"From zero to pro", learn_p:"Three free basic lessons. Advanced lessons and scoring for each version are in Pro.",
  lv_basic:"Basics", lv_mid:"Intermediate", lv_score:"Scoring", min:"{n} min", free_tag:"free", pro_tag:"Pro only",
  all_lessons:"← All lessons", lesson_n:"Lesson {n}", try_daily:"Try it on the daily puzzle", next_lesson:"Next: {t}",
  rank_eyebrow:"Leaderboard", rank_h:"Who's the best?", tab_rating:"Rating", tab_today:"Fastest today", tiers_h:"Tiers",
  th_player:"Player", th_rating:"Rating", th_streak:"Streak", th_time:"Time", you:"You", player:"Player", secs:"{s}s",
  b_live:"Updates live. Your score goes in every time you answer a puzzle.", b_live_guest:"Log in so your score shows on this leaderboard.", b_readonly:"You can see the leaderboard, but your score can't be saved from this account yet.",
  b_loading:"Loading leaderboard…", b_slow:"Can't reach the online leaderboard. Only your score is shown.", b_off:"The online leaderboard turns on when you log in. For now only your score is shown.",
  b_empty:"No players yet. Answer today's puzzle to be the first.", b_empty_today:"Nobody has a correct answer today yet. Be the fastest!",
  pro_h:"Practice more, rank up faster", free:"Free", per_month:"/ month", start_play:"Start playing", pay_soon:"Pay with QRIS · coming soon",
  free_list:"<li>Daily puzzle + streak</li><li>5 practice puzzles a day</li><li>3 basic lessons</li><li>Rating &amp; leaderboard</li><li class='soon'>Shows ads (never gambling ads)</li>",
  pro_list:"<li><b>No ads</b></li><li>Unlimited practice</li><li>All lessons + HK, MCR &amp; Riichi scoring</li><li>Pro badge on the leaderboard</li><li class='soon'>Game analysis (soon)</li><li class='soon'>Ranked online play (soon)</li>",
  nogamble:"<b>We fight online gambling.</b> JagoMahjong has no bets, coins, chips or cash prizes, and never will. Pro only unlocks learning features and removes ads. Gambling ads are blocked.",
  footer:"<b>JagoMahjong</b> · mahjong training for Indonesia · no gambling",
  ad:"Ad", ad_space:"Ad space", ad_house:"<b>Play without ads.</b> <span class='muted'>Pro: unlimited practice, every lesson, no ads.</span>",
  login:"Log in", signup:"Sign up", logout:"Log out", f_name:"Display name", f_name_hint:"Shown on the leaderboard. 2–24 characters.", f_email:"Email", f_pw:"Password", f_pw_hint:"At least 8 characters",
  forgot:"Forgot password?", send_reset:"Send reset link", reset_h:"Reset password", reset_sent:"Check your email. We sent a link to change your password.",
  signup_sent:"Account created! Check your email and click the confirmation link, then log in.", new_pw_h:"Set a new password", new_pw:"New password", save_pw:"Save password", pw_saved:"Password changed. You're logged in.",
  auth_why:"Log in to keep your progress on every device and get your name on the leaderboard.", have_acct:"Have an account? Log in", no_acct:"No account? Sign up free", back_login:"← Back to log in",
  e_name:"Name must be 2–24 characters.", e_pw:"Password must be at least 8 characters.", e_email:"That email doesn't look right.", e_fail:"Failed: {m}", e_creds:"Wrong email or password.", e_unconfirmed:"Email not confirmed yet. Check your inbox.",
  not_setup:"Accounts aren't switched on in this version yet. The site owner needs to connect Supabase (see SETTINGS in the file).", logged_as:"Logged in as {e}", working:"One moment…", close:"Close",
},
zh: {
  play_now:"现在开打",
  th_games:"局数", guest_name:"你的昵称（未登录时）", back_to_game:"← 回到牌桌",
  set_eyebrow:"设置", set_h:"设置 JagoMahjong", set_theme:"主题", set_theme_p:"夜间使用深色模式更护眼。", th_auto:"自动", th_light:"浅色", th_dark:"深色",
  set_lang:"语言", set_lang_p:"整个网站使用的语言。", set_variant:"麻将玩法", set_variant_p:"用于计分提示和课程。",
  set_onetap:"一键打牌", set_onetap_p:"点一下牌就直接打出，不用再按确认。",
  set_acct:"账号", set_acct_guest:"未登录。进度只保存在这台设备上。", set_reset:"重置进度", set_reset_p:"清除等级分、连胜和统计数据，无法撤销。",
  reset_btn:"重置", reset_sure:"确定吗？再点一次", reset_done:"进度已重置。",
  nav_daily:"每日题目", nav_practice:"练习", nav_learn:"学习", nav_rank:"排行榜", rating:"等级分",
  tab_home:"首页", tab_daily:"每日", tab_practice:"练习", tab_learn:"学习", tab_rank:"排行",
  hero_eyebrow:"为印尼打造的在线麻将", hero_h1:"和朋友打麻将，不涉赌博。",
  hero_lead:"和另外 3 人打港式麻将：用房间码约朋友、在线匹配，或对战机器人。每日题目练技术，赢了就升段。",
  hero_cta1:"做今日题目", hero_cta2:"从零开始学", trust1:"免费开始", trust2:"无下注、无金币", trust3:"和朋友或机器人对局",
  home_label:"今日题目 · #{n}", home_table_h:"打出一张牌。哪张最好？", home_answer:"立即作答", home_hint:"大约 30 秒。", home_done_ok:"今天你答对了 ✅", home_done_bad:"已作答。去练习吧！",
  how_h:"玩法", how1_h:"上桌对局", how1_p:"和 3 位玩家同桌：朋友、在线玩家或机器人。可选鸡糊、三番、五番，开不开百搭都行。",
  how2_h:"每日题目", how2_p:"每天一手新牌：该打哪张？看解析，保持 🔥 连胜。",
  how3_h:"冲排行榜", how3_p:"对局等级分从 100 开始，每赢一场就上涨。看看谁是印尼最强。",
  var_h:"你玩哪种麻将？", var_p:"牌效题目适用于以下所有玩法。选择你的玩法，课程和计分提示会随之调整。",
  vg_hk_h:"港式（广东）", vg_hk_p:"有花牌，用<b>番</b>计分。印尼华人家庭最常玩的玩法。",
  vg_mcr_h:"国标麻将（MCR）", vg_mcr_p:"至少 <b>8 番</b>才能和牌，有很多有名称的番种。正式比赛使用。",
  vg_ri_h:"日本立直麻将", vg_ri_p:"有<b>“立直”</b>宣言和<b>宝牌（dora）</b>。在网络游戏中很流行。",
  vg_am_h:"美式麻将 <span class='tier'>即将推出</span>", vg_am_p:"使用每年更新的牌卡、<b>百搭牌</b>，开局要换牌（Charleston）。规则不同，稍后推出。",
  soon:"即将推出", v_hk:"港式", v_mcr:"国标", v_riichi:"立直", v_american:"美式",
  board_h:"排行榜", board_all:"查看完整排行榜",
  daily_eyebrow:"每日题目 #{n} · 难度 {d}", daily_h:"你要打哪张牌？", daily_tlabel:"你的手牌 · 14 张 · 点一张牌打出",
  daily_prompt:"找出最快让你听牌的那一张。", discard_btn:"打出这张", next_btn:"下一题 →",
  sel_none:"还没选牌。", sel:"已选：{t}", answered:"已作答。",
  prac_eyebrow:"自由练习", prac_h:"无限练习", prac_left:"今天还剩 {n} 题（免费）", prac_label:"练习题 · 难度 {d}",
  prac_prompt:"选出你手牌里最没用的一张，然后打出。",
  prac_out_h:"今天的免费练习已用完", prac_out_p:"你已经做了 {n} 道练习题。明天再来，或者用 Pro 解锁无限练习。", see_pro:"查看 Pro", daily_btn:"每日题目",
  good:"正确！", bad:"还不对。", rating_delta:"等级分 {d}", or:"或",
  ex_good:"打 {t} 留下 {u} 张有效牌，是所有选择里最多的。",
  ex_back:"打 {t} 会让你的手牌退后一步，这张牌正在组成快完成的面子。最佳选择：打 {best}（{u} 张有效牌）。",
  ex_less:"打 {t} 只留下 {m} 张有效牌，而打 {best} 留下 {u} 张。保留相连的牌，打掉最孤立的那张。",
  row_tenpai:"直接听牌", row_sh:"离听牌还差 {n} 步", row_help:"有效牌：", row_discard:"打 {t}", row_mine:"你的选择", row_tiles:"{n} 张", row_kinds:"{n} 种",
  share_btn:"复制成绩去分享", more_practice:"再练一会", new_tomorrow:"明天有新题。", copied:"已复制！可以贴到 WhatsApp 或 IG 快拍。", copy_below:"复制下面的文字：",
  share:"JagoMahjong #{n} {mark} {s} 秒\n🔥 连胜 {st} · 等级分 {r}\n免费练麻将，无赌博",
  st_rating:"等级分 · {tier}", st_streak:"当前连胜", st_best:"最佳连胜", st_acc:"准确率 · {n} 题",
  tiers:["新手","铜","银","金","玉","大师"],
  tip_hk:"港式提示：清一色（全部同一花色）番数很高。如果手牌已经偏向一种花色，可以考虑打掉其他花色。",
  tip_mcr:"国标提示：要 8 番才能和，光是快听牌还不够。保留能做出有价值番种的牌。",
  tip_riichi:"立直提示：门清可以宣告立直加分。像这道题一样的牌效，是立直麻将最重要的技能。",
  learn_eyebrow:"学习", learn_h:"从零到高手", learn_p:"三节免费基础课。进阶课程和各玩法计分在 Pro 里。",
  lv_basic:"基础", lv_mid:"进阶", lv_score:"计分", min:"{n} 分钟", free_tag:"免费", pro_tag:"Pro 专享",
  all_lessons:"← 所有课程", lesson_n:"第 {n} 课", try_daily:"去每日题目试试", next_lesson:"下一课：{t}",
  rank_eyebrow:"排行榜", rank_h:"谁最强？", tab_rating:"等级分", tab_today:"今日最快", tiers_h:"段位",
  th_player:"玩家", th_rating:"等级分", th_streak:"连胜", th_time:"用时", you:"你", player:"玩家", secs:"{s} 秒",
  b_live:"实时更新。每次作答，你的成绩都会记入。", b_live_guest:"登录后，你的成绩才会出现在排行榜上。", b_readonly:"你可以查看排行榜，但这个账号暂时无法保存成绩。",
  b_loading:"正在加载排行榜…", b_slow:"暂时连不上在线排行榜，目前只显示你的成绩。", b_off:"登录后开启在线排行榜。目前只显示你的成绩。",
  b_empty:"还没有玩家。完成今日题目，成为第一人。", b_empty_today:"今天还没有人答对。来当最快的那个！",
  pro_h:"练得更多，升段更快", free:"免费", per_month:"/ 月", start_play:"开始玩", pay_soon:"QRIS 付款 · 即将推出",
  free_list:"<li>每日题目 + 连胜</li><li>每天 5 道练习题</li><li>3 节基础课</li><li>等级分与排行榜</li><li class='soon'>有广告（绝无赌博广告）</li>",
  pro_list:"<li><b>无广告</b></li><li>无限练习</li><li>全部课程 + 港式、国标、立直计分</li><li>排行榜 Pro 徽章</li><li class='soon'>对局分析（即将推出）</li><li class='soon'>在线排位对战（即将推出）</li>",
  nogamble:"<b>我们反对网络赌博。</b>JagoMahjong 没有下注、金币、筹码或现金奖励，以后也不会有。Pro 只解锁学习功能并去除广告。赌博广告已屏蔽。",
  footer:"<b>JagoMahjong</b> · 为印尼打造的麻将练习 · 无赌博",
  ad:"广告", ad_space:"广告位", ad_house:"<b>免广告畅玩。</b> <span class='muted'>Pro：无限练习、全部课程、无广告。</span>",
  login:"登录", signup:"注册", logout:"退出", f_name:"昵称", f_name_hint:"显示在排行榜上，2–24 个字符。", f_email:"邮箱", f_pw:"密码", f_pw_hint:"至少 8 个字符",
  forgot:"忘记密码？", send_reset:"发送重置链接", reset_h:"重置密码", reset_sent:"请查收邮件，我们发送了修改密码的链接。",
  signup_sent:"账号已创建！请查收邮件并点击确认链接，然后登录。", new_pw_h:"设置新密码", new_pw:"新密码", save_pw:"保存密码", pw_saved:"密码已修改，你已登录。",
  auth_why:"登录后，你的进度会在所有设备上同步，名字也会出现在排行榜上。", have_acct:"已有账号？登录", no_acct:"还没有账号？免费注册", back_login:"← 返回登录",
  e_name:"昵称需为 2–24 个字符。", e_pw:"密码至少 8 个字符。", e_email:"邮箱格式不正确。", e_fail:"失败：{m}", e_creds:"邮箱或密码错误。", e_unconfirmed:"邮箱尚未确认，请查收邮件。",
  not_setup:"此版本尚未开启账号功能。网站管理员需要连接 Supabase（见文件中的 SETTINGS）。", logged_as:"已登录：{e}", working:"请稍候…", close:"关闭",
}};
let LANG = "id";
function t(k, p = {}){ let s = (STR[LANG] && STR[LANG][k] != null) ? STR[LANG][k] : STR.id[k]; if (typeof s !== "string") return s; return s.replace(/\{(\w+)\}/g, (_, x) => p[x] != null ? p[x] : ""); }
const ZH_NUM = "一二三四五六七八九";
function tName(i){
  if (LANG === "zh") return i < 27 ? ZH_NUM[i % 9] + "万筒条"[Math.floor(i / 9)] : ["东风","南风","西风","北风","白板","发财","红中"][i - 27];
  if (LANG === "en") return i < 27 ? `${i % 9 + 1} ${["Character","Dot","Bamboo"][Math.floor(i / 9)]}` : ["East Wind","South Wind","West Wind","North Wind","White Dragon","Green Dragon","Red Dragon"][i - 27];
  return tileName(i);
}
function applyLang(){
  document.documentElement.lang = LANG === "zh" ? "zh-CN" : LANG;
  document.querySelectorAll("[data-t]").forEach(el => { el.innerHTML = t(el.dataset.t); });
  document.getElementById("langSel").value = LANG;
  document.getElementById("tierChips").innerHTML = [0,1000,1150,1300,1450,1600].map((m, i) => `<span class="chip">${t("tiers")[i]} ${i ? m + "+" : "&lt; 1000"}</span>`).join("");
  document.querySelectorAll(".adslot").forEach(el => delete el.dataset.filled);
  renderAcctBtn();
}

/* ===================== tiles (drawn like real ones) ===================== */
const CN = "一二三四五六七八九";
const PIN_POS = {1:[[30,40]],2:[[30,22],[30,58]],3:[[17,20],[30,40],[43,60]],4:[[19,24],[41,24],[19,56],[41,56]],5:[[18,20],[42,20],[30,40],[18,60],[42,60]],
  6:[[20,18],[40,18],[20,40],[40,40],[20,62],[40,62]],7:[[15,13],[30,22],[45,31],[20,50],[40,50],[20,67],[40,67]],8:[[20,13],[40,13],[20,31],[40,31],[20,49],[40,49],[20,67],[40,67]],
  9:[[16,18],[30,18],[44,18],[16,40],[30,40],[44,40],[16,62],[30,62],[44,62]]};
const SOU_POS = {2:[[30,22],[30,58]],3:[[30,22],[19,58],[41,58]],4:[[20,22],[40,22],[20,58],[40,58]],5:[[18,22],[42,22],[30,40],[18,58],[42,58]],
  6:[[16,22],[30,22],[44,22],[16,58],[30,58],[44,58]],7:[[30,14],[16,40],[30,40],[44,40],[16,66],[30,66],[44,66]],8:[[15,22],[25,22],[35,22],[45,22],[15,58],[25,58],[35,58],[45,58]],
  9:[[16,15],[30,15],[44,15],[16,40],[30,40],[44,40],[16,65],[30,65],[44,65]]};
const BLUE = "#1f3f8a", GREEN = "#17785c", RED = "#c8312a";
function face(i){
  if (i < 9) return `<text x="30" y="35" text-anchor="middle" font-family="Noto Serif SC,serif" font-weight="700" font-size="25" fill="${BLUE}">${CN[i]}</text><text x="30" y="68" text-anchor="middle" font-family="Noto Serif SC,serif" font-weight="700" font-size="27" fill="${RED}">萬</text>`;
  if (i < 18) { const n = i - 8;
    if (n === 1) return `<circle cx="30" cy="40" r="17" fill="none" stroke="${GREEN}" stroke-width="3"/><circle cx="30" cy="40" r="11" fill="none" stroke="${RED}" stroke-width="3"/><circle cx="30" cy="40" r="5" fill="${BLUE}"/>`;
    const cols = [BLUE, GREEN, RED];
    return PIN_POS[n].map(([x,y],k)=>{ const col = n===5&&k===2?RED : n===9?cols[Math.floor(k/3)] : n===7&&k<3?GREEN : cols[k%3===2?2:(k%2)]; return `<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="${col}" stroke-width="2.6"/><circle cx="${x}" cy="${y}" r="2.6" fill="${col}"/>`; }).join(""); }
  if (i < 27) { const n = i - 17;
    if (n === 1) return `<ellipse cx="31" cy="46" rx="12" ry="15" fill="${GREEN}"/><circle cx="31" cy="24" r="8" fill="${RED}"/><path d="M19 52 L8 66 L22 60 Z" fill="${BLUE}"/><circle cx="33" cy="22" r="1.8" fill="#fff"/>`;
    const h = n >= 7 ? 14 : 18;
    return SOU_POS[n].map(([x,y],k)=>{ const red = (n===5&&k===2)||(n===7&&k===0)||(n===9&&k%3===1); const col = red?RED:GREEN;
      return `<rect x="${x-2.8}" y="${y-h/2}" width="5.6" height="${h}" rx="2.8" fill="${col}"/><rect x="${x-3.6}" y="${y-1}" width="7.2" height="2" rx="1" fill="${col}" opacity=".75"/>`; }).join(""); }
  if (i < 31) return `<text x="30" y="54" text-anchor="middle" font-family="Noto Serif SC,serif" font-weight="700" font-size="36" fill="${BLUE}">${"東南西北"[i-27]}</text>`;
  if (i === 31) return `<rect x="13" y="15" width="34" height="50" rx="4" fill="none" stroke="${BLUE}" stroke-width="3"/><rect x="18" y="20" width="24" height="40" rx="2" fill="none" stroke="${BLUE}" stroke-width="1.4"/>`;
  return `<text x="30" y="54" text-anchor="middle" font-family="Noto Serif SC,serif" font-weight="700" font-size="36" fill="${i===32?GREEN:RED}">${i===32?"發":"中"}</text>`;
}
function tileSVG(i){ return `<svg viewBox="0 0 60 80" aria-hidden="true">${face(i)}</svg>`; }
function tileEl(i, opts = {}){
  const el = document.createElement(opts.button ? "button" : "span");
  el.className = "tile" + (opts.cls ? " " + opts.cls : "");
  el.innerHTML = tileSVG(i);
  el.setAttribute("aria-label", tName(i)); el.title = tName(i);
  if (opts.button) el.type = "button"; else el.setAttribute("role", "img");
  return el;
}

/* ===================== saved progress ===================== */
/* One calendar for every player: the puzzle day changes at midnight WIB (UTC+7), wherever the device is,
   so everyone really gets the same daily puzzle and the "fastest today" board compares the same hand. */
const DAY_TZ_MS = 7 * 3600000;
const LAUNCH_UTC = Date.UTC(2026, 10, 7);
const dayKey = (d = new Date()) => { const w = new Date(d.getTime() + DAY_TZ_MS); return `${w.getUTCFullYear()}-${String(w.getUTCMonth()+1).padStart(2,"0")}-${String(w.getUTCDate()).padStart(2,"0")}`; };
const yesterdayKey = () => dayKey(new Date(Date.now() - 86400000));
const dayNo = () => Math.max(1, Math.round((Date.parse(dayKey() + "T00:00:00Z") - LAUNCH_UTC) / 86400000) + 1);
const VARIANTS = ["hk","mcr","riichi","american"];
let ST = { rating: 1000, streak: 0, best: 0, solved: 0, correct: 0, lastDailyDay: null, daily: {}, practiceDay: null, practiceCount: 0, variant: "hk", lang: null };
try { Object.assign(ST, JSON.parse(localStorage.getItem("jm_state") || "{}")); } catch (e) {}
/* Saved data is checked on the way back in: wrong types or ranges fall back to the defaults, so a broken or hand-edited
   save can never put markup on the page or crash the app. */
(function sanitizeState(){
  const int = (v, lo, hi, d) => (typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
  const pick = (v, list, d) => (list.includes(v) ? v : d);
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  ST.rating = int(ST.rating, 400, 3000, 1000); ST.streak = int(ST.streak, 0, 100000, 0); ST.best = int(ST.best, 0, 100000, 0);
  ST.solved = int(ST.solved, 0, 1e6, 0); ST.correct = int(ST.correct, 0, ST.solved, 0);
  ST.lastDailyDay = typeof ST.lastDailyDay === "string" && DAY.test(ST.lastDailyDay) ? ST.lastDailyDay : null;
  ST.practiceDay = typeof ST.practiceDay === "string" && DAY.test(ST.practiceDay) ? ST.practiceDay : null;
  ST.practiceCount = int(ST.practiceCount, 0, 100000, 0);
  ST.variant = pick(ST.variant, ["hk", "mcr", "riichi", "american"], "hk");
  ST.lang = pick(ST.lang, ["id", "en", "zh"], null); ST.theme = pick(ST.theme, ["auto", "light", "dark"], "auto");
  ST.botSpeed = pick(ST.botSpeed, ["slow", "normal", "fast"], "normal");
  ST.tableView = pick(ST.tableView, ["seat", "top"], "seat");
  ST.autoDraw = ST.autoDraw === true; ST.oneTap = ST.oneTap === true;
  ST.gameRating = int(ST.gameRating, 100, 100000, 100); ST.games = int(ST.games, 0, 1e6, 0); ST.gameWins = int(ST.gameWins, 0, ST.games, 0);
  ST.guestName = typeof ST.guestName === "string" ? ST.guestName.slice(0, 24) : "";
  const d = {};
  if (ST.daily && typeof ST.daily === "object" && !Array.isArray(ST.daily)) for (const k of Object.keys(ST.daily)) {
    const e = ST.daily[k];
    if (DAY.test(k) && e && typeof e === "object") d[k] = { pick: int(e.pick, 0, 40, 0), correct: e.correct === true, ms: int(e.ms, 0, 86400000, 0), delta: int(e.delta, -100, 100, 0), st: int(e.st, 0, 100000, 0), r: int(e.r, 0, 100000, 1000) };
  }
  ST.daily = d;
})();
delete ST.pro;   // Pro is only ever read from the server (see isPro); an old or hand-edited local flag is ignored
{ const cut = dayKey(new Date(Date.now() - 60 * 86400000)); for (const k of Object.keys(ST.daily || {})) if (k < cut) delete ST.daily[k]; }
LANG = ST.lang || ((navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : (navigator.language || "").toLowerCase().startsWith("en") ? "en" : "id");
function save(){ try { localStorage.setItem("jm_state", JSON.stringify(ST)); } catch (e) {} }
const TIER_MIN = [1600,1450,1300,1150,1000,0];
const gameTier = r => t("tiers")[r >= 400 ? 5 : r >= 300 ? 4 : r >= 220 ? 3 : r >= 160 ? 2 : r >= 120 ? 1 : 0];
const tierOf = r => { const idx = TIER_MIN.findIndex(m => r >= m); return t("tiers")[5 - idx]; };
function updateRating(puzzleRating, won){
  const exp = 1 / (1 + Math.pow(10, (puzzleRating - ST.rating) / 400));
  const delta = Math.round(28 * ((won ? 1 : 0) - exp));
  ST.rating = Math.max(400, ST.rating + delta);
  return delta;
}
const liveStreak = () => (ST.lastDailyDay === dayKey() || ST.lastDailyDay === yesterdayKey()) ? ST.streak : 0;
function refreshNav(){ document.getElementById("navRating").textContent = ST.rating; document.getElementById("navStreak").textContent = liveStreak(); }

function renderVariantChips(id){
  const box = document.getElementById(id); box.innerHTML = "";
  for (const k of VARIANTS) {
    const b = document.createElement("button");
    b.className = "chip" + (ST.variant === k ? " on" : "");
    b.textContent = t("v_" + k) + (k === "american" ? " · " + t("soon") : "");
    b.disabled = k === "american";
    b.onclick = () => { ST.variant = k; save(); ["variantChipsHome","variantChipsDaily","variantChipsSet"].forEach(renderVariantChips); };
    box.append(b);
  }
}

/* ===================== puzzles ===================== */
function puzzleRow(r, isBest, chosen){
  const row = document.createElement("div");
  row.className = "row" + (isBest ? " is-best" : "");
  const left = document.createElement("div"); left.append(tileEl(r.tile, { cls: (isBest ? "best" : chosen ? "wrong" : "") + " small" }));
  const mid = document.createElement("div");
  const label = r.shanten === 0 ? t("row_tenpai") : t("row_sh", { n: r.shanten });
  mid.innerHTML = `<div><b>${t("row_discard", { t: tName(r.tile) })}</b>${chosen ? " · <span class='muted'>" + t("row_mine") + "</span>" : ""}</div><div class="muted" style="font-size:14px">${label}. ${t("row_help")}</div>`;
  const w = document.createElement("div"); w.className = "waits";
  r.waits.slice(0, 12).forEach(x => w.append(tileEl(x, { cls: "small" })));
  if (r.waits.length > 12) { const more = document.createElement("span"); more.className = "muted"; more.textContent = ` +${r.waits.length - 12}`; w.append(more); }
  mid.append(w);
  const stat = document.createElement("div"); stat.className = "stat";
  stat.innerHTML = `${t("row_tiles", { n: r.ukeire })}<small>${t("row_kinds", { n: r.waits.length })}</small>`;
  row.append(left, mid, stat);
  return row;
}
function explain(p, pick){
  const best = p.analysis[0], mine = p.analysis.find(r => r.tile === pick);
  const bestNames = p.correct.map(tName).join(" " + t("or") + " ");
  if (p.correct.includes(pick)) return t("ex_good", { t: tName(pick), u: best.ukeire });
  if (mine.shanten > best.shanten) return t("ex_back", { t: tName(pick), best: bestNames, u: best.ukeire });
  return t("ex_less", { t: tName(pick), m: mine.ukeire, best: bestNames, u: best.ukeire });
}
function buildPuzzleUI({ handId, goId, selId, puzzle, onAnswer, answered }){
  const hand = document.getElementById(handId), go = document.getElementById(goId), sel = document.getElementById(selId);
  let picked = null; hand.innerHTML = "";
  puzzle.tiles.forEach(x => {
    const b = tileEl(x, { button: true, cls: "lg" });
    if (answered) { b.disabled = true; if (puzzle.correct.includes(x)) b.classList.add("best"); if (x === answered.pick && !puzzle.correct.includes(x)) b.classList.add("wrong"); }
    else b.onclick = () => { if (ST.oneTap) return onAnswer(x); hand.querySelectorAll(".tile").forEach(y => y.classList.remove("sel")); b.classList.add("sel"); picked = x; go.disabled = false; sel.textContent = t("sel", { t: tName(x) }); };
    hand.append(b);
  });
  go.disabled = true; go.hidden = !!answered || !!ST.oneTap;
  sel.textContent = answered ? t("answered") : t("sel_none");
  go.onclick = () => { if (picked != null) onAnswer(picked); };
}
function renderResult(resultId, p, pick, extraHTML, delta){
  const ok = p.correct.includes(pick), box = document.getElementById(resultId);
  box.innerHTML = "";
  const card = document.createElement("div"); card.className = "result " + (ok ? "good" : "bad");
  const dStr = delta == null ? "" : " · " + t("rating_delta", { d: (delta >= 0 ? "+" : "") + delta });
  card.innerHTML = `<h3 class="${ok ? "verdict-good" : "verdict-bad"}">${ok ? t("good") : t("bad")} <span class="muted" style="font-weight:600;font-size:16px">${dStr}</span></h3><p>${explain(p, pick)}</p>`;
  const tip = STR[LANG]["tip_" + ST.variant];
  if (tip) { const el = document.createElement("p"); el.className = "muted"; el.style.fontSize = "14px"; el.textContent = tip; card.append(el); }
  const rows = document.createElement("div"); rows.className = "rows";
  const shown = p.analysis.slice(0, 4);
  if (!shown.some(r => r.tile === pick)) shown.push(p.analysis.find(r => r.tile === pick));
  shown.forEach(r => rows.append(puzzleRow(r, p.correct.includes(r.tile), r.tile === pick)));
  card.append(rows);
  if (extraHTML) { const ex = document.createElement("div"); ex.innerHTML = extraHTML; card.append(ex); }
  box.append(card);
}

let DAILY = null, dailyStart = 0;
function puzzleFrom(seed){ for (let i = 0; i < 50; i++) { const p = generatePuzzle(i ? seed + "#" + i : seed); if (p) return p; } throw new Error("no puzzle for " + seed); }
function getDaily(){ const k = dayKey(); if (!DAILY || DAILY.key !== k) DAILY = { key: k, ...puzzleFrom("jago-daily-" + k) }; return DAILY; }
function renderDaily(){
  const p = getDaily(), done = ST.daily[p.key];
  document.getElementById("dailyEyebrow").textContent = t("daily_eyebrow", { n: dayNo(), d: p.difficulty });
  buildPuzzleUI({ handId: "dailyHand", goId: "dailyGo", selId: "dailySel", puzzle: p, answered: done,
    onAnswer: (pick) => {
      const ms = Date.now() - dailyStart, ok = p.correct.includes(pick);
      ST.streak = (ST.lastDailyDay === yesterdayKey() ? ST.streak : 0) + 1;
      ST.best = Math.max(ST.best, ST.streak); ST.lastDailyDay = p.key;
      ST.solved++; if (ok) ST.correct++;
      const delta = updateRating(p.difficulty, ok);
      ST.daily[p.key] = { pick, correct: ok, ms, delta, st: ST.streak, r: ST.rating };
      save(); refreshNav(); renderDaily(); publishMyScore();
    } });
  if (done) {
    const txt = t("share", { n: dayNo(), mark: done.correct ? "✅" : "❌", s: (done.ms / 1000).toFixed(1), st: done.st != null ? done.st : ST.streak, r: done.r != null ? done.r : ST.rating });
    renderResult("dailyResult", p, done.pick, `<div class="sharebox"><button class="btn primary" id="imgBtn">${t("img_btn")}</button><button class="btn" id="shareBtn">${t("share_btn")}</button><a class="btn" href="#latihan">${t("more_practice")}</a><span class="muted" id="shareMsg">${t("new_tomorrow")}</span></div><div class="sharetext" id="shareText" hidden></div><div class="shareimg" id="shareImg" hidden></div>`, done.delta);
    document.getElementById("shareBtn").onclick = async () => {
      try { await navigator.clipboard.writeText(txt); document.getElementById("shareMsg").textContent = t("copied"); }
      catch (e) { const el = document.getElementById("shareText"); el.hidden = false; el.textContent = txt; document.getElementById("shareMsg").textContent = t("copy_below"); }
    };
    document.getElementById("imgBtn").onclick = () => shareDailyImage(p, done, txt);
  } else { document.getElementById("dailyResult").innerHTML = ""; dailyStart = Date.now(); }
  const acc = ST.solved ? Math.round(ST.correct / ST.solved * 100) : 0;
  document.getElementById("myStats").innerHTML =
    `<div class="stat-tile"><b>${ST.rating}</b><span>${t("st_rating", { tier: tierOf(ST.rating) })}</span></div>
     <div class="stat-tile"><b>${liveStreak()}</b><span>${t("st_streak")}</span></div>
     <div class="stat-tile"><b>${ST.best}</b><span>${t("st_best")}</span></div>
     <div class="stat-tile"><b>${acc}%</b><span>${t("st_acc", { n: ST.solved })}</span></div>`;
}

/* ===================== share image (daily result) =====================
   A 1080x1920 story card in the brand's table look: felt, bone tiles on rosewood racks, brass, cinnabar.
   It shows today's hand but never the answer, so friends who see it can still solve the puzzle. */
Object.assign(STR.id, { img_btn:"Bagikan gambar", img_save:"Simpan gambar", img_hint:"Jawabannya tidak ditampilkan, jadi temanmu tetap bisa mencoba. Kalau tombol tidak jalan, tahan atau klik kanan gambar untuk menyimpan, lalu unggah ke IG story atau TikTok.",
  img_day:"PUZZLE HARIAN #{n}", img_q1:"Tile mana yang kamu", img_q2:"BUANG?", img_ok:"BENAR", img_no:"BELUM TEPAT",
  img_time:"WAKTU", img_streak:"STREAK", img_rating:"RATING", img_cta:"Coba puzzle hari ini, gratis", img_follow:"Ikuti @jago_mahjong", img_fail:"Gambar gagal dibuat. Coba lagi." });
Object.assign(STR.en, { img_btn:"Share image", img_save:"Save image", img_hint:"The answer isn't shown, so your friends can still try it. If the button doesn't work, press and hold (or right-click) the image to save it, then post it to your IG story or TikTok.",
  img_day:"DAILY PUZZLE #{n}", img_q1:"Which tile would you", img_q2:"DISCARD?", img_ok:"SOLVED", img_no:"MISSED",
  img_time:"TIME", img_streak:"STREAK", img_rating:"RATING", img_cta:"Try today's puzzle, free", img_follow:"Follow @jago_mahjong", img_fail:"Couldn't make the image. Try again." });
Object.assign(STR.zh, { img_btn:"分享图片", img_save:"保存图片", img_hint:"图片不显示答案，朋友也能来挑战。如果按钮没反应，长按或右键图片保存，再发到 IG 快拍或 TikTok。",
  img_day:"每日题目 #{n}", img_q1:"你会打出", img_q2:"哪张牌？", img_ok:"答对了", img_no:"没答对",
  img_time:"用时", img_streak:"连胜", img_rating:"等级分", img_cta:"免费挑战今日题目", img_follow:"关注 @jago_mahjong", img_fail:"图片生成失败，请再试一次。" });

const loadImg = (src) => new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = bad; im.src = src; });
const faceImg = (inner) => loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 80" width="240" height="320">${inner}</svg>`));
function rrect(ctx, x, y, w, h, r){ ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
/* a standing tile: soft shadow, jade back, bone edge, bone face with a light sheen, then the face art */
function drawTile(ctx, x, y, w, h, img, depth = 1){
  const r = w * 0.12;
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 30 * depth; ctx.shadowOffsetY = 22 * depth;
  rrect(ctx, x, y + 15 * depth, w, h, r); ctx.fillStyle = "#0b5444"; ctx.fill(); ctx.restore();
  rrect(ctx, x, y + 11 * depth, w, h, r); ctx.fillStyle = "#127a61"; ctx.fill();
  rrect(ctx, x, y + 3 * depth, w, h, r); ctx.fillStyle = "#d9ceb3"; ctx.fill();
  const g = ctx.createLinearGradient(x, y, x + w * 0.6, y + h); g.addColorStop(0, "#fffdf6"); g.addColorStop(0.48, "#f6f1e2"); g.addColorStop(1, "#e7ddc6");
  rrect(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
  const sh = ctx.createLinearGradient(x, y, x + w, y + h * 0.7); sh.addColorStop(0, "rgba(255,255,255,.55)"); sh.addColorStop(0.38, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(80,60,30,.08)");
  ctx.fillStyle = sh; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.stroke();
  if (img) ctx.drawImage(img, x + w * 0.03, y + h * 0.04, w * 0.94, h * 0.93);
}
function spaced(ctx, text, x, y, sp){ // centered text with letter spacing
  const chars = [...text], widths = chars.map(c => ctx.measureText(c).width), total = widths.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
  let cx = x - total / 2; ctx.textAlign = "left"; chars.forEach((c, i) => { ctx.fillText(c, cx, y); cx += widths[i] + sp; }); ctx.textAlign = "center";
}
async function makeShareImage(p, done){
  const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  const DISP = 'Archivo, "Arial Narrow", system-ui, sans-serif', BODY = '"Hanken Grotesk", "Segoe UI", system-ui, sans-serif';
  try { await Promise.all(["900 100px Archivo", "800 40px Archivo", "700 40px \"Hanken Grotesk\"", "600 40px \"Hanken Grotesk\""].map(f => document.fonts.load(f))); } catch (e) {}
  const [faces, brandFace] = await Promise.all([Promise.all(p.tiles.map(i => faceImg(face(i)))),
    faceImg('<text x="30" y="57" text-anchor="middle" font-family="Noto Serif SC,Songti SC,SimSun,serif" font-weight="700" font-size="48" fill="#c8312a">中</text>')]);

  // felt, a little grain, vignette
  const felt = ctx.createRadialGradient(540, 690, 0, 540, 690, 1350); felt.addColorStop(0, "#178066"); felt.addColorStop(0.42, "#0f6150"); felt.addColorStop(1, "#083a2f");
  ctx.fillStyle = felt; ctx.fillRect(0, 0, W, H);
  const nz = document.createElement("canvas"); nz.width = nz.height = 192; const nctx = nz.getContext("2d"), id = nctx.createImageData(192, 192);
  const rnd = rngFrom("grain"); for (let i = 0; i < id.data.length; i += 4) { const v = rnd() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 18; }
  nctx.putImageData(id, 0, 0); ctx.fillStyle = ctx.createPattern(nz, "repeat"); ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(540, 845, 500, 540, 845, 1250); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.5)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  // brand
  ctx.font = `800 40px ${DISP}`; const bw = ctx.measureText("JagoMahjong").width, bx = 540 - (bw + 56) / 2;
  drawTile(ctx, bx, 196, 40, 54, brandFace, 0.25);
  ctx.fillStyle = "#eaf5f0"; ctx.textAlign = "left"; ctx.fillText("JagoMahjong", bx + 56, 238); ctx.textAlign = "center";
  ctx.font = `700 28px ${BODY}`; ctx.fillStyle = "#b9ddd0"; spaced(ctx, t("img_day", { n: dayNo() }), 540, 330, 8);
  // the question
  ctx.font = `700 62px ${BODY}`; ctx.fillStyle = "#eaf5f0"; ctx.fillText(t("img_q1"), 540, 440);
  const q2 = t("img_q2"); let size = 168; ctx.font = `900 ${size}px ${DISP}`;
  while (ctx.measureText(q2).width > 900 && size > 90) { size -= 6; ctx.font = `900 ${size}px ${DISP}`; }
  ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.fillText(q2, 540, 608); ctx.fillStyle = "#d8ae4f"; ctx.fillText(q2, 540, 600);

  // the hand: two rows of seven on rosewood racks (no answer marked)
  const TW = 104, TH = 139, GAP = 12, X0 = (W - (7 * TW + 6 * GAP)) / 2, ROWS = [690, 900];
  ROWS.forEach(y => {
    const rx = X0 - 22, rw = 7 * TW + 6 * GAP + 44, ry = y + TH + 6;
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 26; ctx.shadowOffsetY = 14;
    const wg = ctx.createLinearGradient(0, ry, 0, ry + 30); wg.addColorStop(0, "#8a4a31"); wg.addColorStop(0.45, "#5a2e1f"); wg.addColorStop(1, "#3a1b11");
    rrect(ctx, rx, ry, rw, 30, 10); ctx.fillStyle = wg; ctx.fill(); ctx.restore();
  });
  p.tiles.forEach((tile, k) => drawTile(ctx, X0 + (k % 7) * (TW + GAP), ROWS[Math.floor(k / 7)], TW, TH, faces[k]));

  // result pill
  const ok = !!done.correct, label = ok ? t("img_ok") : t("img_no");
  ctx.font = `800 48px ${BODY}`; const pw = ctx.measureText(label).width + 100, ph = 100, py = 1150;
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
  rrect(ctx, 540 - pw / 2, py, pw, ph, ph / 2); ctx.fillStyle = ok ? "#3fcf9c" : "#c8372d"; ctx.fill(); ctx.restore();
  ctx.fillStyle = ok ? "#05140f" : "#ffffff"; ctx.fillText(label, 540, py + 67);

  // stats: time, streak, rating (as they were when the daily was answered)
  const stats = [[t("secs", { s: (done.ms / 1000).toFixed(1) }), t("img_time")], [String(done.st != null ? done.st : ST.streak), t("img_streak")], [String(done.r != null ? done.r : ST.rating), t("img_rating")]];
  stats.forEach(([v, l], i) => {
    const cx = 220 + i * 320;
    let vs = 84; ctx.font = `900 ${vs}px ${DISP}`; while (ctx.measureText(v).width > 290 && vs > 40) { vs -= 4; ctx.font = `900 ${vs}px ${DISP}`; }
    ctx.fillStyle = "#ffffff"; ctx.fillText(v, cx, 1390);
    ctx.font = `700 26px ${BODY}`; ctx.fillStyle = "#b9ddd0"; spaced(ctx, l, cx, 1440, 6);
  });
  ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.fillRect(380, 1320, 2, 130); ctx.fillRect(700, 1320, 2, 130);

  // call to action (no web address: TikTok removes videos that show one; the link lives in the IG bio)
  ctx.font = `600 44px ${BODY}`; ctx.fillStyle = "#cfe6dd"; ctx.fillText(t("img_cta"), 540, 1560);
  ctx.font = `700 40px ${BODY}`; ctx.fillStyle = "#d8ae4f"; ctx.fillText(t("img_follow"), 540, 1625);

  // JPEG: the felt grain makes a PNG about 4 MB; Instagram and TikTok recompress anyway
  return await new Promise((ok2, bad) => cv.toBlob(b => b ? ok2({ blob: b, url: cv.toDataURL("image/jpeg", 0.92) }) : bad(new Error("toBlob")), "image/jpeg", 0.92));
}
let SHARE_BUSY = false;
/* Inside a Claude artifact a page can't download files directly; the viewer's "downloads" capability saves
   them (after a confirmation). Outside an artifact (own website) a plain download link does the job. */
let DOWNLOADS = null;
async function shareDailyImage(p, done, txt){
  if (SHARE_BUSY) return; SHARE_BUSY = true;
  const box = document.getElementById("shareImg"), btn = document.getElementById("imgBtn");
  if (btn) btn.disabled = true;
  try {
    const { blob, url } = await makeShareImage(p, done), name = `jagomahjong-${dayNo()}.jpg`;
    box.hidden = false;
    box.innerHTML = `<img alt="JagoMahjong #${dayNo()}" src="${url}"><div class="sharebox"><a class="btn" id="imgSave" download="${name}" href="${url}">${t("img_save")}</a></div><p>${t("img_hint")}</p>`;
    document.getElementById("imgSave").onclick = async (ev) => {
      if (!DOWNLOADS) return;                // no artifact viewer: the link downloads by itself
      ev.preventDefault();
      try { await DOWNLOADS.save({ filename: name, data: blob }); } catch (e) { /* declined or unavailable: the hint below still explains press-and-hold */ }
    };
    const file = typeof File === "function" ? new File([blob], name, { type: "image/jpeg" }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: txt }); } catch (e) { /* closed the share sheet, or not allowed here: the preview stays */ }
    }
  } catch (e) { box.hidden = false; box.innerHTML = `<p>${t("img_fail")}</p>`; console.warn("JagoMahjong share image:", e); }
  if (btn) btn.disabled = false;
  SHARE_BUSY = false;
}

const FREE_PRACTICE = 5;
let PRACTICE = null;
function practiceLeft(){ if (ST.practiceDay !== dayKey()) { ST.practiceDay = dayKey(); ST.practiceCount = 0; save(); } return (OFFLINE || isPro()) ? 99 : Math.max(0, FREE_PRACTICE - ST.practiceCount); }
function newPractice(){ PRACTICE = puzzleFrom("jago-practice-" + Date.now() + "-" + Math.random()); }
function renderPractice(){
  const left = practiceLeft();
  document.getElementById("practiceLeft").textContent = t("prac_left", { n: left });
  if (left <= 0 && !(PRACTICE && PRACTICE.answered)) {
    document.getElementById("practiceTable").hidden = true;
    document.getElementById("practiceResult").innerHTML = `<div class="result"><h3>${t("prac_out_h")}</h3><p class="muted">${t("prac_out_p", { n: FREE_PRACTICE })}</p><div class="sharebox"><a class="btn primary" href="#pro">${t("see_pro")}</a><a class="btn" href="#harian">${t("daily_btn")}</a></div></div>`;
    return;
  }
  document.getElementById("practiceTable").hidden = false;
  if (!PRACTICE) newPractice();
  document.getElementById("practiceLabel").textContent = t("prac_label", { d: PRACTICE.difficulty });
  buildPuzzleUI({ handId: "practiceHand", goId: "practiceGo", selId: "practiceSel", puzzle: PRACTICE, answered: PRACTICE.answered,
    onAnswer: (pick) => {
      const ok = PRACTICE.correct.includes(pick);
      ST.practiceCount++; ST.solved++; if (ok) ST.correct++;
      const delta = updateRating(PRACTICE.difficulty, ok);
      PRACTICE.answered = { pick, delta }; save(); refreshNav(); renderPractice(); publishMyScore();
    } });
  const next = document.getElementById("practiceNext");
  next.hidden = !PRACTICE.answered;
  next.onclick = () => { newPractice(); renderPractice(); };
  if (PRACTICE.answered) renderResult("practiceResult", PRACTICE, PRACTICE.answered.pick, null, PRACTICE.answered.delta);
  else document.getElementById("practiceResult").innerHTML = "";
}

/* ===================== lessons ===================== */
const T = (s) => { const o = []; let n = []; for (const ch of s) { if (/\d/.test(ch)) n.push(+ch); else { const b = { k: 0, b: 9, m: 18, z: 27 }[ch]; n.forEach(x => o.push(b + x - 1)); n = []; } } return o; };
function tilesHTML(list) { return `<div class="hand mini">${list.map(i => `<span class="tile" role="img" aria-label="${tName(i)}">${tileSVG(i)}</span>`).join("")}</div>`; }
function group(label, list){ return `<div class="group">${tilesHTML(list)}<small>${label}</small></div>`; }
const LESSONS = [
  { id: 1, lvl: "basic", min: 3, free: true, title: { id: "Kenalan dengan ubin", en: "Meet the tiles", zh: "认识麻将牌" } },
  { id: 2, lvl: "basic", min: 4, free: true, title: { id: "Tangan menang: 4 set + 1 pasang", en: "A winning hand: 4 sets + 1 pair", zh: "和牌：4 组面子 + 1 对将" } },
  { id: 3, lvl: "basic", min: 5, free: true, title: { id: "Efisiensi ubin: buang yang paling sendirian", en: "Tile efficiency: discard the loneliest tile", zh: "牌效：打掉最孤立的牌" } },
  { id: 4, lvl: "mid", min: 6, title: { id: "Membaca tunggu: satu sisi vs dua sisi", en: "Reading waits: one-sided vs two-sided", zh: "读听牌：边张与两面" } },
  { id: 5, lvl: "mid", min: 7, title: { id: "Bertahan: kapan berhenti mengejar menang", en: "Defense: when to stop chasing the win", zh: "防守：何时放弃和牌" } },
  { id: 6, lvl: "score", min: 8, title: { id: "Skor Hong Kong: menghitung fan", en: "Hong Kong scoring: counting fan", zh: "港式计分：算番" } },
  { id: 7, lvl: "score", min: 10, title: { id: "Skor MCR: 81 pola dan syarat 8 poin", en: "MCR scoring: 81 patterns and the 8-point minimum", zh: "国标计分：81 种番与 8 番起和" } },
  { id: 8, lvl: "score", min: 10, title: { id: "Skor Riichi: yaku, dora, dan han", en: "Riichi scoring: yaku, dora and han", zh: "立直计分：役、宝牌与翻" } },
];
const LV = { basic: "lv_basic", mid: "lv_mid", score: "lv_score" };
function lessonBody(id){
  const L = LANG;
  if (id === 1) {
    const x = {
      id: ["Satu set mahjong punya 136 ubin: 34 jenis, masing-masing ada 4 buah. Ada tiga jenis angka, plus ubin kehormatan.", "Tiga jenis angka (1 sampai 9)", "Karakter (萬): angka Tionghoa di atas, huruf 萬 merah di bawah.", "Bulat (lingkaran): hitung jumlah lingkarannya.", "Bambu: hitung batang bambunya. Angka 1 biasanya bergambar burung.", "Ubin kehormatan", "Empat angin (Timur, Selatan, Barat, Utara) dan tiga naga (Putih, Hijau, Merah). Ubin ini tidak bisa jadi urutan.", "Di versi Hong Kong ada juga ubin bunga dan musim. Ubin itu hanya bonus, jadi tidak dipakai di puzzle."],
      en: ["A mahjong set has 136 tiles: 34 kinds, 4 copies of each. There are three number suits, plus honor tiles.", "Three number suits (1 to 9)", "Characters (萬): a Chinese numeral on top, a red 萬 below.", "Dots (circles): count the circles.", "Bamboo: count the sticks. The 1 is usually a bird.", "Honor tiles", "Four winds (East, South, West, North) and three dragons (White, Green, Red). These can't form runs.", "Hong Kong sets also have flower and season tiles. They're just bonuses, so the puzzles leave them out."],
      zh: ["一副麻将有 136 张牌：34 种，每种 4 张。有三种数牌，加上字牌。", "三种数牌（1 到 9）", "万子：上面是中文数字，下面是红色的“萬”。", "筒子（饼）：数圆圈的个数。", "条子（索）：数竹条的根数。一条通常画着一只鸟。", "字牌", "四种风牌（东、南、西、北）和三种箭牌（白板、发财、红中）。字牌不能组成顺子。", "港式麻将还有花牌和季节牌。它们只是奖励牌，所以题目里不使用。"] }[L];
    return `<p>${x[0]}</p><h2>${x[1]}</h2><div class="example"><div class="cap">${x[2]}</div>${tilesHTML(T("123456789k"))}</div><div class="example"><div class="cap">${x[3]}</div>${tilesHTML(T("123456789b"))}</div><div class="example"><div class="cap">${x[4]}</div>${tilesHTML(T("123456789m"))}</div><h2>${x[5]}</h2><div class="example"><div class="cap">${x[6]}</div>${tilesHTML(T("1234567z"))}</div><p>${x[7]}</p>`;
  }
  if (id === 2) {
    const x = {
      id: ["Kamu menang kalau 14 ubinmu bisa dibagi jadi <b>4 set</b> dan <b>1 pasang</b>. Set itu ada dua macam:", "Urutan (chow): 3 angka berurutan, jenis sama", "Kembar tiga (pung): 3 ubin sama", "Pasang: 2 ubin sama", "Contoh tangan menang", "Urutan", "Kembar tiga", "Pasang", "4 set + 1 pasang = 14 ubin. Menang!", "Siap menang (tenpai)", "Kalau tanganmu tinggal butuh <b>satu</b> ubin lagi untuk menang, kamu sedang <b>tenpai</b>. Tujuan setiap buangan adalah mendekatkanmu ke tenpai secepat mungkin. Itulah yang dilatih di puzzle harian."],
      en: ["You win when your 14 tiles split into <b>4 sets</b> and <b>1 pair</b>. There are two kinds of set:", "Run (chow): 3 numbers in a row, same suit", "Triplet (pung): 3 identical tiles", "Pair: 2 identical tiles", "A winning hand", "Run", "Triplet", "Pair", "4 sets + 1 pair = 14 tiles. You win!", "Ready to win (tenpai)", "When your hand needs just <b>one</b> more tile to win, you are <b>tenpai</b>. Every discard should get you to tenpai as fast as possible. That's exactly what the daily puzzle trains."],
      zh: ["当你的 14 张牌能分成 <b>4 组面子</b>和 <b>1 对将</b>时，你就和牌了。面子有两种：", "顺子（吃）：同花色的 3 张连续数字", "刻子（碰）：3 张相同的牌", "将（对子）：2 张相同的牌", "和牌示例", "顺子", "刻子", "将", "4 组面子 + 1 对将 = 14 张。和了！", "听牌", "当你的手牌只差 <b>一</b>张就能和，你就是<b>听牌</b>状态。每次打牌的目标，都是尽快进入听牌。这正是每日题目训练的内容。"] }[L];
    return `<p>${x[0]}</p><div class="example"><div class="groups">${group(x[1], T("345b"))}${group(x[2], T("777k"))}${group(x[3], T("55z"))}</div></div><h2>${x[4]}</h2><div class="example"><div class="groups">${group(x[5], T("123k"))}${group(x[5], T("678b"))}${group(x[6], T("444m"))}${group(x[6], T("111z"))}${group(x[7], T("99b"))}</div><div class="cap">${x[8]}</div></div><h2>${x[9]}</h2><p>${x[10]}</p>`;
  }
  const ex = T("239k3456b789m11z67z"), a = analyze(ex), best = a[0], worst = a[a.length - 1];
  const x = {
    id: ["Setiap giliran kamu ambil satu ubin dan buang satu. Pertanyaannya selalu sama: <b>ubin mana yang paling tidak berguna?</b>", "Aturan praktis", "1. Ubin kehormatan yang sendirian (tidak ada pasangannya) biasanya dibuang duluan, karena tidak bisa jadi urutan.<br>2. Lalu angka 1 dan 9 yang sendirian, karena cuma bisa nyambung ke satu arah.<br>3. Simpan pasangan berdekatan seperti <b>2-3</b> atau <b>4-6</b>. Itu calon urutan.", "Contoh",
      `Mesin JagoMahjong menghitung semua kemungkinan. Buangan terbaik: <b>${tName(best.tile)}</b>, menyisakan <b>${best.ukeire} ubin</b> yang membantu. Buangan terburuk: ${tName(worst.tile)} (${worst.ukeire} ubin, ${worst.shanten} langkah dari siap menang).`,
      "Angka “ubin yang membantu” ini disebut <b>ukeire</b>. Pemain jago selalu memilih buangan dengan ukeire terbanyak. Latih instingnya di <a href='#harian'>puzzle harian</a>."],
    en: ["Every turn you draw a tile and discard one. The question is always the same: <b>which tile is least useful?</b>", "Rules of thumb", "1. Lone honor tiles (no pair) usually go first, because they can't form runs.<br>2. Then lone 1s and 9s, because they only connect in one direction.<br>3. Keep close pairs like <b>2-3</b> or <b>4-6</b>. Those are future runs.", "Example",
      `The JagoMahjong engine checks every option. Best discard: <b>${tName(best.tile)}</b>, leaving <b>${best.ukeire} useful tiles</b>. Worst discard: ${tName(worst.tile)} (${worst.ukeire} tiles, ${worst.shanten} steps from ready).`,
      "That count of useful tiles is called <b>ukeire</b>. Strong players always pick the discard with the most ukeire. Train the instinct on the <a href='#harian'>daily puzzle</a>."],
    zh: ["每一轮你摸一张、打一张。问题永远是：<b>哪张牌最没用？</b>", "实用规则", "1. 孤立的字牌（没有对子）通常先打，因为它们不能组成顺子。<br>2. 然后是孤立的 1 和 9，因为它们只能往一个方向连。<br>3. 保留相近的搭子，比如 <b>2-3</b> 或 <b>4-6</b>，它们是未来的顺子。", "示例",
      `JagoMahjong 引擎会计算所有可能。最佳打法：<b>${tName(best.tile)}</b>，留下 <b>${best.ukeire} 张有效牌</b>。最差打法：${tName(worst.tile)}（${worst.ukeire} 张，离听牌 ${worst.shanten} 步）。`,
      "这个“有效牌”的数量叫做<b>进张数</b>。高手总是选择进张最多的打法。去<a href='#harian'>每日题目</a>练练你的直觉吧。"] }[L];
  return `<p>${x[0]}</p><h2>${x[1]}</h2><p>${x[2]}</p><h2>${x[3]}</h2><div class="example">${tilesHTML(ex.slice().sort((p, q) => p - q))}<div class="cap">${x[4]}</div></div><p>${x[5]}</p>`;
}
function renderLessons(){
  const box = document.getElementById("lessonList"); box.innerHTML = "";
  for (const l of LESSONS) {
    const a = document.createElement(l.free || !OFFLINE ? "a" : "div"); a.className = "card lesson" + (l.free ? "" : " locked");
    if (l.free) a.href = `#belajar-${l.id}`; else if (!OFFLINE) a.href = "#pro";
    a.innerHTML = `<span class="lvl">${l.free ? t(LV[l.lvl]) : (OFFLINE ? "" : "Pro · ") + t(LV[l.lvl])}</span><h3>${l.id}. ${l.title[LANG]}</h3><span class="muted">${t("min", { n: l.min })} · ${l.free ? t("free_tag") : OFFLINE ? t("soon_tag") : t("pro_tag")}</span>`;
    box.append(a);
  }
}
function renderLesson(id){
  const l = LESSONS.find(x => x.id === id && x.free);
  if (!l) { location.hash = "#belajar"; return; }
  const next = LESSONS.find(x => x.id === id + 1);
  document.getElementById("lessonBody").innerHTML = `<a href="#belajar">${t("all_lessons")}</a><div class="eyebrow">${t("lesson_n", { n: l.id })} · ${t(LV[l.lvl])} · ${t("min", { n: l.min })}</div><h1>${l.title[LANG]}</h1>${lessonBody(id)}
    <div class="sharebox" style="margin-top:8px"><a class="btn primary" href="#harian">${t("try_daily")}</a>${next && (next.free || !OFFLINE) ? `<a class="btn" href="${next.free ? "#belajar-" + next.id : "#pro"}">${t("next_lesson", { t: next.title[LANG] })}</a>` : ""}</div>`;
}

/* ===================== accounts (Supabase email + password) ===================== */
let SB = null, SESSION = null, PROFILE_NAME = "", RECOVERY = false;
const authOn = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY);
function loadScript(src){ return new Promise((ok, bad) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = bad; document.head.append(s); }); }
async function initAuth(){
  if (!authOn()) return;
  try {
    await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2");
    SB = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    SB.auth.onAuthStateChange((event, session) => {
      SESSION = session;
      if (event === "PASSWORD_RECOVERY") { RECOVERY = true; openAuth("newpw"); }
      if (session) setTimeout(syncOnLogin, 0); else { PROFILE_NAME = ""; renderAcctBtn(); loadEntitlement(); }
      if (location.hash === "#pengaturan") renderSettings();
    });
    const { data } = await SB.auth.getSession(); SESSION = data.session;
    if (SESSION) await syncOnLogin();
    renderAcctBtn(); loadSbBoard();
  } catch (e) { SB = null; renderAcctBtn(); }
}
async function syncOnLogin(){
  if (!SB || !SESSION) return;
  const uid = SESSION.user.id;
  PROFILE_NAME = (SESSION.user.user_metadata && SESSION.user.user_metadata.name) || SESSION.user.email.split("@")[0];
  try {
    const { data } = await SB.from("players").select("*").eq("id", uid).maybeSingle();
    if (data) {
      PROFILE_NAME = data.name || PROFILE_NAME;
      if ((data.solved || 0) > ST.solved) {   // the account has more progress than this device: load it
        Object.assign(ST, { rating: data.rating, streak: data.streak, best: data.best, solved: data.solved, correct: data.correct });
        if (data.games != null && data.games > (ST.games || 0)) { ST.gameRating = data.game_rating; ST.games = data.games; }
        if (data.today) ST.lastDailyDay = data.last_daily || ST.lastDailyDay;
        save(); refreshNav();
      }
    }
  } catch (e) {}
  await loadEntitlement();
  renderAcctBtn(); await publishMyScore(); route(true);
  if (window.afterLogin) setTimeout(window.afterLogin, 300);
}
function renderAcctBtn(){
  const b = document.getElementById("acctBtn");
  if (SESSION) { b.textContent = PROFILE_NAME || t("you"); b.className = "btn acct"; b.style.cssText = "padding:7px 12px;font-size:14px"; }
  else { b.textContent = t("login"); b.className = "btn primary"; b.style.cssText = "padding:7px 14px;font-size:14px"; }
}
const modal = document.getElementById("authModal");
document.getElementById("authClose").onclick = () => modal.close();
document.getElementById("acctBtn").onclick = () => openAuth(SESSION ? "account" : "login");
function field(id, label, type, hint, auto){ return `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}" autocomplete="${auto}" ${type === "email" ? 'inputmode="email"' : ""}>${hint ? `<small>${hint}</small>` : ""}</div>`; }
function openAuth(mode, msg, msgCls){
  const box = document.getElementById("authInner");
  const note = msg ? `<div class="msg ${msgCls || ""}">${msg}</div>` : "";
  if (!authOn() || (!SB && mode !== "account")) { box.innerHTML = `<h2>${t("login")}</h2><div class="msg">${t("not_setup")}</div><button class="btn" id="mOk">${t("close")}</button>`; document.getElementById("mOk").onclick = () => modal.close(); }
  else if (mode === "account") {
    box.innerHTML = `<h2>${PROFILE_NAME}</h2><p class="muted">${t("logged_as", { e: SESSION.user.email })}</p><div class="stats" style="grid-template-columns:1fr 1fr"><div class="stat-tile"><b>${ST.rating}</b><span>${tierOf(ST.rating)}</span></div><div class="stat-tile"><b>${ST.solved}</b><span>${t("st_acc", { n: ST.solved })}</span></div></div><button class="btn" id="mOut">${t("logout")}</button>`;
    document.getElementById("mOut").onclick = async () => { await SB.auth.signOut(); SESSION = null; renderAcctBtn(); modal.close(); route(true); };
  } else if (mode === "login" || mode === "signup") {
    const su = mode === "signup";
    box.innerHTML = `<h2>${su ? t("signup") : t("login")}</h2><p class="muted" style="font-size:14px">${t("auth_why")}</p>${note}
      <form id="aForm" style="display:grid;gap:12px" novalidate>
        ${su ? field("aName", t("f_name"), "text", t("f_name_hint"), "nickname") : ""}
        ${field("aEmail", t("f_email"), "email", "", "email")}
        ${field("aPw", t("f_pw"), "password", su ? t("f_pw_hint") : "", su ? "new-password" : "current-password")}
        <button class="btn primary" type="submit" id="aGo">${su ? t("signup") : t("login")}</button>
      </form>
      ${su ? "" : `<button class="linkbtn" id="aForgot">${t("forgot")}</button>`}
      <button class="linkbtn" id="aSwitch">${su ? t("have_acct") : t("no_acct")}</button>`;
    document.getElementById("aSwitch").onclick = () => openAuth(su ? "login" : "signup");
    if (!su) document.getElementById("aForgot").onclick = () => openAuth("reset");
    document.getElementById("aForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const email = document.getElementById("aEmail").value.trim(), pw = document.getElementById("aPw").value;
      const name = su ? document.getElementById("aName").value.trim() : "";
      if (su && (name.length < 2 || name.length > 24)) return openAuthErr(mode, t("e_name"));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return openAuthErr(mode, t("e_email"));
      if (pw.length < 8 && su) return openAuthErr(mode, t("e_pw"));
      const go = document.getElementById("aGo"); go.disabled = true; go.textContent = t("working");
      if (su) {
        const { data, error } = await SB.auth.signUp({ email, password: pw, options: { data: { name }, emailRedirectTo: location.origin + location.pathname } });
        if (error) return openAuthErr(mode, t("e_fail", { m: error.message }));
        if (data.session) { modal.close(); } else openAuth("login", t("signup_sent"), "ok");
      } else {
        const { error } = await SB.auth.signInWithPassword({ email, password: pw });
        if (error) return openAuthErr(mode, /confirm/i.test(error.message) ? t("e_unconfirmed") : /invalid/i.test(error.message) ? t("e_creds") : t("e_fail", { m: error.message }));
        modal.close();
      }
    };
  } else if (mode === "reset") {
    box.innerHTML = `<h2>${t("reset_h")}</h2>${note}<form id="rForm" style="display:grid;gap:12px" novalidate>${field("rEmail", t("f_email"), "email", "", "email")}<button class="btn primary" type="submit" id="rGo">${t("send_reset")}</button></form><button class="linkbtn" id="rBack">${t("back_login")}</button>`;
    document.getElementById("rBack").onclick = () => openAuth("login");
    document.getElementById("rForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const email = document.getElementById("rEmail").value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return openAuth("reset", t("e_email"), "err");
      document.getElementById("rGo").disabled = true;
      const { error } = await SB.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      openAuth("reset", error ? t("e_fail", { m: error.message }) : t("reset_sent"), error ? "err" : "ok");
    };
  } else if (mode === "newpw") {
    box.innerHTML = `<h2>${t("new_pw_h")}</h2>${note}<form id="nForm" style="display:grid;gap:12px" novalidate>${field("nPw", t("new_pw"), "password", t("f_pw_hint"), "new-password")}<button class="btn primary" type="submit">${t("save_pw")}</button></form>`;
    document.getElementById("nForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const pw = document.getElementById("nPw").value;
      if (pw.length < 8) return openAuth("newpw", t("e_pw"), "err");
      const { error } = await SB.auth.updateUser({ password: pw });
      if (error) return openAuth("newpw", t("e_fail", { m: error.message }), "err");
      RECOVERY = false; openAuth("account", "", "");
      document.getElementById("authInner").insertAdjacentHTML("afterbegin", `<div class="msg ok">${t("pw_saved")}</div>`);
    };
  }
  if (!modal.open) modal.showModal();
  const first = modal.querySelector("input"); if (first) first.focus();
}
function openAuthErr(mode, m){ openAuth(mode, m, "err"); }

/* ===================== leaderboard ===================== */
let DB = null, USER = null, MY_ID = null, BOARD = [], BOARD_STATE = "loading", BOARD_TAB = "rating", CAN_WRITE = true, NAMES = {};
const myId = () => SESSION ? SESSION.user.id : MY_ID;
function myRow(){ const d = ST.daily[dayKey()]; return { id: myId() || "me", name: PROFILE_NAME, gameRating: ST.gameRating || 100, games: ST.games || 0, rating: ST.rating, streak: liveStreak(), solved: ST.solved, today: dayKey(), todayCorrect: !!(d && d.correct), todayMs: d ? d.ms : null }; }
function boardTable(rows, mode, limit){
  const wrap = document.createElement("div"); wrap.className = "board";
  const table = document.createElement("table");
  table.innerHTML = `<thead><tr><th>#</th><th>${t("th_player")}</th><th>${mode === "rating" || mode === "game" ? t("th_rating") : t("th_time")}</th><th>${mode === "rating" ? t("th_streak") : mode === "game" ? t("th_games") : t("th_rating")}</th></tr></thead>`;
  const tb = document.createElement("tbody");
  const me = myId() || "me";
  rows.slice(0, limit).forEach((r, i) => {
    const tr = document.createElement("tr"); if (r.id === me) tr.className = "me";
    const tdRank = document.createElement("td"); tdRank.innerHTML = `<span class="rank ${i === 0 ? "r1" : ""}">${i + 1}</span>`;
    const tdName = document.createElement("td"); tdName.textContent = r.id === me ? (PROFILE_NAME ? PROFILE_NAME + " (" + t("you") + ")" : t("you")) : (r.name || NAMES[r.id] || t("player"));
    const tier = document.createElement("span"); tier.className = "tier"; tier.textContent = (mode === "game" ? gameTier(r.gameRating || 100) : tierOf(r.rating)); tdName.append(tier);
    const a = document.createElement("td"), b = document.createElement("td");
    if (mode === "rating") { a.textContent = r.rating; b.textContent = "🔥 " + (r.streak || 0); }
    else if (mode === "game") { a.textContent = r.gameRating || 100; b.textContent = r.games || 0; }
    else { a.textContent = t("secs", { s: (r.todayMs / 1000).toFixed(1) }); b.textContent = r.rating; }
    tr.append(tdRank, tdName, a, b); tb.append(tr);
  });
  if (!rows.length) tb.innerHTML = `<tr><td colspan="4" class="muted">${mode === "rating" ? t("b_empty") : mode === "game" ? t("b_empty_game") : t("b_empty_today")}</td></tr>`;
  table.append(tb); wrap.append(table);
  const note = document.createElement("div"); note.className = "note";
  note.textContent = BOARD_STATE === "live" ? (SB && !SESSION ? t("b_live_guest") : CAN_WRITE ? t("b_live") : t("b_readonly")) : t("b_" + BOARD_STATE);
  wrap.append(note);
  return wrap;
}
/* A row has to be reachable by actually playing, or it is left off the board. Each answer moves the puzzle
   rating by under 28, each won game adds at most 15, a streak can't be longer than the game has existed,
   and nobody reads 14 tiles in under a second. The Supabase trigger enforces the same rules on write. */
function plausible(r){
  const num = x => typeof x === "number" && isFinite(x);
  if (!num(r.rating) || r.rating < 400 || r.rating > 3000) return false;
  const solved = num(r.solved) ? r.solved : 0;
  if (Math.abs(r.rating - 1000) > 28 * solved) return false;
  if (r.streak != null && (!num(r.streak) || r.streak < 0 || r.streak > dayNo() + 1 || r.streak > Math.max(solved, 1))) return false;
  if (r.todayMs != null && (!num(r.todayMs) || r.todayMs < 1000)) return false;
  const games = num(r.games) ? r.games : 0;
  if (r.gameRating != null && (!num(r.gameRating) || r.gameRating < 100 || r.gameRating > 100 + 15 * games)) return false;
  return true;
}
function boardRows(mode){
  const me = myRow(); let rows = BOARD.filter(r => r.id !== me.id && plausible(r));
  if (!SB || SESSION) rows.push(me);
  if (mode === "rating") rows.sort((a, b) => b.rating - a.rating);
  else if (mode === "game") rows = rows.filter(r => (r.games || 0) > 0).sort((a, b) => (b.gameRating || 100) - (a.gameRating || 100));
  else rows = rows.filter(r => r.today === dayKey() && r.todayCorrect && r.todayMs != null).sort((a, b) => a.todayMs - b.todayMs);
  return rows;
}
function renderBoards(){
  const home = document.getElementById("homeBoard"); home.innerHTML = ""; home.append(boardTable(boardRows("rating"), "rating", 5));
  const full = document.getElementById("fullBoard"); full.innerHTML = ""; full.append(boardTable(boardRows(BOARD_TAB), BOARD_TAB, 100));
}
function tabUI(){ for (const [id, k] of [["tabRating","rating"],["tabToday","today"],["tabGame","game"]]) { const b = document.getElementById(id); b.classList.toggle("on", BOARD_TAB === k); b.setAttribute("aria-selected", BOARD_TAB === k); } }
document.getElementById("tabRating").onclick = () => { BOARD_TAB = "rating"; tabUI(); renderBoards(); };
document.getElementById("tabToday").onclick = () => { BOARD_TAB = "today"; tabUI(); renderBoards(); };
document.getElementById("tabGame").onclick = () => { BOARD_TAB = "game"; tabUI(); renderBoards(); };

let sbLoading = false, NO_GAME_COLS = false;
async function loadSbBoard(){
  if (!SB || sbLoading) return; sbLoading = true;
  try {
    const cols = "id,name,rating,streak,solved,today,today_correct,today_ms" + (NO_GAME_COLS ? "" : ",game_rating,games");
    let gameQ = NO_GAME_COLS ? Promise.resolve({ data: [] }) : SB.from("players").select(cols).gt("games", 0).order("game_rating", { ascending: false }).limit(100);
    const [top, fast, gm] = await Promise.all([gameQ.then(x => x),
      SB.from("players").select(cols).order("rating", { ascending: false }).limit(100),
      SB.from("players").select(cols).eq("today", dayKey()).eq("today_correct", true).order("today_ms", { ascending: true }).limit(100)]).then(([g, a, c]) => [a, c, g]);
    if (top.error && /column/i.test(top.error.message || "") && !NO_GAME_COLS) { NO_GAME_COLS = true; sbLoading = false; return loadSbBoard(); }
    if (top.error) throw top.error;
    const map = new Map();
    for (const r of [...(top.data || []), ...(fast.data || []), ...((gm && gm.data) || [])]) map.set(r.id, { id: r.id, name: r.name, rating: r.rating, streak: r.streak, solved: r.solved, today: r.today, todayCorrect: r.today_correct, todayMs: r.today_ms, gameRating: r.game_rating, games: r.games });
    BOARD = [...map.values()]; BOARD_STATE = "live";
  } catch (e) { BOARD_STATE = "slow"; }
  sbLoading = false; renderBoards();
}
let writing = false, pendingWrite = false;
async function publishMyScore(){
  renderBoards();
  if (writing) { pendingWrite = true; return; }
  writing = true;
  const r = myRow();
  try {
    if (SB && SESSION) {
      const row = { id: SESSION.user.id, name: PROFILE_NAME.slice(0, 24) || "Pemain", rating: r.rating, streak: r.streak, best: ST.best, solved: ST.solved, correct: ST.correct, today: r.today, today_correct: r.todayCorrect, today_ms: r.todayMs, last_daily: ST.lastDailyDay, updated_at: new Date().toISOString() };
      if (!NO_GAME_COLS) { row.game_rating = ST.gameRating || 100; row.games = ST.games || 0; }
      let res = await SB.from("players").upsert(row);
      if (res.error && /column/i.test(res.error.message || "") && !NO_GAME_COLS) { NO_GAME_COLS = true; delete row.game_rating; delete row.games; res = await SB.from("players").upsert(row); }
      if (res.error) console.warn("JagoMahjong: score not saved:", res.error.message);
      await loadSbBoard();
    } else if (DB && MY_ID && CAN_WRITE) {
      await DB.doc("players/" + MY_ID).set({ gameRating: r.gameRating, games: r.games, rating: r.rating, streak: r.streak, solved: r.solved, today: r.today, todayCorrect: r.todayCorrect, todayMs: r.todayMs, updated: Date.now() });
    }
  } catch (e) { if (e && e.code === "invalid_argument") CAN_WRITE = false; renderBoards(); }
  writing = false;
  if (pendingWrite) { pendingWrite = false; publishMyScore(); }
}
/* ===================== ads (free players only) ===================== */
/* Pro comes only from the server: the "entitlements" table (see supabase/schema.sql). Players can read their
   own row but can never write it; only the payment webhook (service role) can. Nothing on this device counts. */
let PRO_UNTIL = 0;
const isPro = () => PRO_UNTIL > Date.now();
async function loadEntitlement(){
  const was = isPro(); PRO_UNTIL = 0;
  if (SB && SESSION) {
    try {
      const { data, error } = await SB.from("entitlements").select("pro_until").eq("user_id", SESSION.user.id).maybeSingle();
      if (!error && data && data.pro_until) PRO_UNTIL = Date.parse(data.pro_until) || 0;
    } catch (e) {}
  }
  if (was !== isPro()) { document.querySelectorAll(".adslot").forEach(el => { delete el.dataset.filled; }); renderAds(); if (location.hash === "#latihan") renderPractice(); }
}
let adsScript = false;
function renderAds(){
  if (OFFLINE) return;   // no ads in the offline build: the slots stay hidden and no ad script is loaded
  document.querySelectorAll(".adslot").forEach(el => {
    if (isPro()) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    if (el.dataset.filled) return;
    const id = ADS.slots[el.dataset.ad];
    if (ADS.adsenseClient && id) {
      if (!adsScript) { const sc = document.createElement("script"); sc.async = true; sc.crossOrigin = "anonymous";
        sc.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + ADS.adsenseClient; document.head.append(sc); adsScript = true; }
      if (!el.querySelector("ins")) {
        el.innerHTML = `<span class="adlabel">${t("ad")}</span><ins class="adsbygoogle" style="display:block" data-ad-client="${ADS.adsenseClient}" data-ad-slot="${id}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
      } else el.querySelector(".adlabel").textContent = t("ad");
    } else {
      el.innerHTML = `<span class="adlabel">${t("ad_space")}</span><div class="house"><span>${t("ad_house")}</span><a class="btn" href="#pro">${t("see_pro")}</a></div>`;
    }
    el.dataset.filled = "1";
  });
}


/* ===================== settings ===================== */
function applyTheme(){ const r = document.documentElement; if (ST.theme === "light" || ST.theme === "dark") r.dataset.theme = ST.theme; else delete r.dataset.theme; }
function seg(id, items, cur, onPick){
  const box = document.getElementById(id); box.innerHTML = "";
  for (const [k, label] of items) { const b = document.createElement("button"); b.className = "chip" + (cur === k ? " on" : ""); b.textContent = label; b.onclick = () => onPick(k); box.append(b); }
}
let resetArmed = false;
function renderSettings(){
  seg("segTheme", [["auto", t("th_auto")], ["light", t("th_light")], ["dark", t("th_dark")]], ST.theme || "auto", k => { ST.theme = k; save(); applyTheme(); renderSettings(); });
  seg("segLang", [["id", "Bahasa Indonesia"], ["en", "English"], ["zh", "中文"]], LANG, k => { LANG = k; ST.lang = k; save(); applyLang(); ["variantChipsHome","variantChipsDaily","variantChipsSet"].forEach(renderVariantChips); renderSettings(); });
  seg("segView", [["seat", t("view_seat")], ["top", t("view_top")]], ST.tableView || "seat", k => { ST.tableView = k; save(); renderSettings(); });
  seg("segSpeed", [["slow", t("sp_slow")], ["normal", t("sp_normal")], ["fast", t("sp_fast")]], ST.botSpeed || "normal", k => { ST.botSpeed = k; save(); renderSettings(); });
  const sa = document.getElementById("swAutoDraw"); sa.setAttribute("aria-checked", ST.autoDraw ? "true" : "false"); sa.onclick = () => { ST.autoDraw = !ST.autoDraw; save(); renderSettings(); };
  const sw = document.getElementById("swOneTap"); sw.setAttribute("aria-checked", ST.oneTap ? "true" : "false");
  sw.onclick = () => { ST.oneTap = !ST.oneTap; save(); renderSettings(); };
  document.getElementById("setAcctP").textContent = SESSION ? t("logged_as", { e: SESSION.user.email }) : t("set_acct_guest");
  const ab = document.getElementById("setAcctBtn"); ab.textContent = SESSION ? t("logout") : t("login");
  ab.onclick = async () => { if (SESSION) { await SB.auth.signOut(); SESSION = null; renderAcctBtn(); renderSettings(); } else openAuth("login"); };
  const rb = document.getElementById("resetBtn"); rb.textContent = resetArmed ? t("reset_sure") : t("reset_btn");
  rb.onclick = () => {
    if (!resetArmed) { resetArmed = true; renderSettings(); setTimeout(() => { resetArmed = false; if (location.hash === "#pengaturan") renderSettings(); }, 4000); return; }
    resetArmed = false;
    Object.assign(ST, { rating: 1000, streak: 0, best: 0, solved: 0, correct: 0, lastDailyDay: null, daily: {}, practiceCount: 0, gameRating: 100, games: 0, gameWins: 0 });
    save(); refreshNav(); publishMyScore(); rb.textContent = t("reset_done");
  };
}

/* ===================== PLAY: strings ===================== */
Object.assign(STR.id, {
  need_login:"Masuk akun dulu untuk main online. Lawan bot tetap bisa tanpa akun.",
  shape_std:"14 ubin = 4 set + 1 pasang", shape_7:"14 ubin = 7 pasang", shape_13:"14 ubin = 13 yatim + 1 pasang", win_tile:"ubin kemenangan", kong_note:"Kong dihitung 1 set (ubin ke-4 bonus). Bunga tidak dihitung.",
  act_draw:"Ambil ubin", act_draw_back:"Ambil ubin pengganti", your_draw:"Giliranmu: ambil 1 ubin dari tembok yang menyala.", your_draw_back:"Kong! Ambil ubin pengganti dari ujung tembok.", drawing_of:"{name} mengambil ubin", set_autodraw:"Ambil ubin otomatis", set_autodraw_p:"Ubin langsung masuk ke tanganmu tanpa mengetuk tembok.",
  tiles_left_short:"ubin", set_view:"Tampilan meja", set_view_p:"Duduk di kursimu dan lihat meja dari depan, atau lihat dari atas.", view_seat:"Dari kursi", view_top:"Dari atas", bot_speed:"Kecepatan bot", bot_speed_p:"Seberapa cepat bot bermain di meja.", sp_slow:"Santai", sp_normal:"Normal", sp_fast:"Cepat",
  preset_indo:"Preset Indonesia (joker + 包)",
  opt_joker:"Joker (pao)", opt_joker_p:"Dadu dilempar, 1 ubin dibuka dari tembok; ubin SETELAHNYA jadi joker (contoh: buka 6 Bambu → joker 7 Bambu).", opt_resp:"Bayar tanggung jawab (包)", on:"Pakai", off:"Tidak",
  joker_chip:"Joker: {t}", dice_chip:"Dadu {d}", pao_paid:"包 Pao: {name} menyuapi kombinasi besar, jadi dia yang bayar semua.",
  grating_note:"Rating main mulai dari 100 dan hanya naik saat kamu menang (juara 1): online +15, lawan bot Sulit +5, Sedang +3, Mudah +1. Kalah tidak mengurangi rating.", grating_gain:"Rating main +{d} → {r}", grating_none:"Rating main tetap {r}. Menang untuk naik!",
  joker_rule_h:"Joker (pao)", joker_rule:"Sebelum main, dadu dilempar dan dihitung dari ujung tembok; ubin di hitungan itu dibuka. Ubin <b>berikutnya</b> adalah joker: buka 6 Bambu → joker 7 Bambu, buka 9 → joker 1, Utara → Timur, Naga Merah → Naga Putih. Joker bisa menggantikan ubin apa saja untuk melengkapi chow, pung, atau pasangan di tanganmu. Joker yang dibuang tidak bisa diambil orang. Menang tanpa memegang joker: +1 fan.",
  resp_rule_h:"Tanggung jawab (包 pao)", resp_rule:"Kalau kamu membuang ubin yang melengkapi pung naga ketiga (Tiga Naga Besar) atau pung angin keempat (Empat Angin Besar) milik lawan, lalu lawan itu menang dengan kombinasi tersebut, kamu yang membayar seluruh poinnya.",
  nav_play:"Main", nav_rules:"Aturan", tab_play:"Main",
  play_eyebrow:"Main mahjong", play_h:"Main sekarang: lawan bot atau orang lain", play_p:"Mahjong Hong Kong untuk 4 pemain. Pilih mode, lalu main melawan bot, cari lawan online, atau buat party dengan temanmu.",
  vs_bot_h:"Lawan bot", vs_bot_p:"Main kapan saja melawan 3 bot. Tidak memengaruhi rating online.", opt_level:"Level bot", lv_easy:"Mudah", lv_medium:"Sedang", lv_hard:"Sulit",
  opt_mode:"Mode", mode0:"雞胡 Ayam (0 fan)", mode3:"3 fan", mode5:"5 fan", opt_len:"Panjang", len1:"1 tangan (cepat)", len4:"4 tangan (1 putaran)", start_game:"Mulai main",
  online_h:"Main online", online_p:"Cari lawan dari mana saja, atau buat party dan bagikan kodenya ke temanmu. Kursi kosong diisi bot.",
  quick_match:"Cari lawan", make_party:"Buat party", join_code:"Punya kode party?", join_btn:"Gabung",
  play_note:"Main online di sini 100% tanpa taruhan: poin hanya skor permainan. Main online untuk MCR & Riichi menyusul, tapi aturannya sudah ada di tab Aturan.",
  need_online:"Main online belum aktif di versi ini (butuh Supabase). Lawan bot tetap bisa dimainkan.",
  searching:"Mencari lawan… {n} pemain ditemukan. Bot mengisi kursi kosong dalam {s} dtk.", cancel:"Batal",
  bad_code:"Kode harus 6 huruf/angka.", joining:"Menyambung ke party…", room_not_found:"Party tidak ditemukan, atau host sudah pergi.", room_full:"Party sudah penuh atau sudah mulai.",
  room_eyebrow:"Party", room_title_host:"Party kamu", room_title_guest:"Party temanmu", room_code:"Kode party", copy_link:"Salin link undangan", link_copied:"Link tersalin! Kirim ke temanmu.", room_players:"Pemain",
  empty_seat:"Kursi kosong", add_bot:"+ Bot", remove:"Hapus", host_tag:"host", bot_tag:"bot", you_tag:"kamu",
  room_info_host:"Kursi kosong diisi bot saat kamu mulai. Level bot:", room_info_guest:"Menunggu host memulai permainan…", leave:"Keluar",
  hand_of:"Tangan {n}/{t}", wall_left:"Sisa {n} ubin", your_turn:"Giliranmu: buang 1 ubin.", your_turn_claimed:"Kamu ambil ubin itu. Sekarang buang 1 ubin.", turn_of:"Giliran {name}…",
  claim_q:"{name} membuang {tile}. Mau ambil?", rob_q:"{name} menambah kong dengan {tile}. Rebut untuk menang?", waiting_claims:"Menunggu pemain lain…",
  act_discard:"Buang", act_tsumo:"Tsumo! Menang", act_ron:"Hu! Menang", act_pung:"Pung", act_kong:"Kong", act_chow:"Chow", act_pass:"Lewat", act_ckong:"Kong tertutup", act_akong:"Tambah kong",
  pick_tile:"Ketuk ubin, lalu tekan Buang.", res_win:"{name} menang!", res_draw:"Seri: tembok habis, tidak ada yang menang.", res_by_tsumo:"tsumo (ambil sendiri)", res_by_ron:"dari buangan {name}",
  res_fan:"{n} fan", res_points:"Poin tangan ini", next_hand:"Tangan berikutnya", next_auto:"Lanjut otomatis dalam {s} dtk", see_results:"Lihat hasil akhir", final_h:"Hasil akhir", play_again:"Main lagi", back_lobby:"Kembali ke lobi",
  place:["Juara 1","Juara 2","Juara 3","Juara 4"], rated:"Rating online: {d}", unrated:"Main lawan bot tidak memengaruhi rating online.",
  host_left:"Host keluar, permainan berhenti.", leave_sure:"Yakin keluar? Ketuk lagi", dealer:"Dealer", pts:"poin",
  rules_eyebrow:"Aturan", rules_h:"Aturan untuk pemula", rules_p:"Pilih versimu. Tiap versi punya cara main dan kombinasi poinnya sendiri.",
  how_play:"Cara main", combos_h:"Kombinasi & poin", modes_h:"Mode permainan", th_combo:"Kombinasi", th_fan:"Fan", th_pts:"Poin", th_han:"Han (kalau terbuka)", th_desc:"Artinya",
  limit_note:"Batas maksimal = 10 fan. Poin: 0 fan = 1, 1 = 2, 2 = 4, 3 = 8, 4 = 16, 5 = 24, 6 = 32, 7 = 48, 8 = 64, 9 = 96, 10 = 128.",
  tab_online:"Main online", b_empty_game:"Belum ada yang main online. Jadilah yang pertama!", maks:"maks", play_hk_btn:"Main versi ini",
});
Object.assign(STR.en, {
  need_login:"Log in first to play online. You can still play bots without an account.",
  shape_std:"14 tiles = 4 sets + 1 pair", shape_7:"14 tiles = 7 pairs", shape_13:"14 tiles = 13 orphans + 1 pair", win_tile:"winning tile", kong_note:"A kong counts as 1 set (the 4th tile is a bonus). Flowers don't count.",
  act_draw:"Draw tile", act_draw_back:"Draw replacement", your_draw:"Your turn: take a tile from the glowing spot on the wall.", your_draw_back:"Kong! Take a replacement tile from the end of the wall.", drawing_of:"{name} is drawing", set_autodraw:"Auto-draw tiles", set_autodraw_p:"Tiles come straight to your hand without tapping the wall.",
  tiles_left_short:"tiles", set_view:"Table view", set_view_p:"Sit in your seat and look across the table, or see it from above.", view_seat:"From your seat", view_top:"From above", bot_speed:"Bot speed", bot_speed_p:"How fast bots play at the table.", sp_slow:"Relaxed", sp_normal:"Normal", sp_fast:"Fast",
  preset_indo:"Indonesia preset (joker + 包)",
  opt_joker:"Joker (pao)", opt_joker_p:"Dice are rolled and a tile is flipped from the wall; the NEXT tile becomes the joker (e.g. flip 6 Bamboo → joker 7 Bamboo).", opt_resp:"Responsibility payment (包)", on:"On", off:"Off",
  joker_chip:"Joker: {t}", dice_chip:"Dice {d}", pao_paid:"包 Pao: {name} fed the big hand, so they pay everything.",
  grating_note:"Game rating starts at 100 and only goes up when you win (1st place): online +15, Hard bots +5, Medium +3, Easy +1. Losing never lowers it.", grating_gain:"Game rating +{d} → {r}", grating_none:"Game rating stays {r}. Win to climb!",
  joker_rule_h:"Joker (pao)", joker_rule:"Before play the dice are rolled and counted from the end of the wall; that tile is flipped. The <b>next</b> tile is the joker: flip 6 Bamboo → joker 7 Bamboo, flip a 9 → joker 1, North → East, Red Dragon → White Dragon. A joker can replace any tile to finish a chow, pung or pair in your hand. A discarded joker can't be claimed. Win without holding a joker: +1 fan.",
  resp_rule_h:"Responsibility (包 pao)", resp_rule:"If you discard the tile that completes an opponent's third dragon pung (Big Three Dragons) or fourth wind pung (Big Four Winds), and they then win with it, you pay the whole bill.",
  nav_play:"Play", nav_rules:"Rules", tab_play:"Play",
  play_eyebrow:"Play mahjong", play_h:"Play now: against bots or real people", play_p:"4-player Hong Kong mahjong. Pick a mode, then play bots, find opponents online, or make a party with your friends.",
  vs_bot_h:"Play bots", vs_bot_p:"Play any time against 3 bots. Doesn't affect your online rating.", opt_level:"Bot level", lv_easy:"Easy", lv_medium:"Medium", lv_hard:"Hard",
  opt_mode:"Mode", mode0:"雞胡 Chicken (0 fan)", mode3:"3 fan", mode5:"5 fan", opt_len:"Length", len1:"1 hand (quick)", len4:"4 hands (one round)", start_game:"Start game",
  online_h:"Play online", online_p:"Find opponents from anywhere, or make a party and share the code with friends. Empty seats are filled by bots.",
  quick_match:"Find a match", make_party:"Make a party", join_code:"Have a party code?", join_btn:"Join",
  play_note:"Online play here is 100% bet-free: points are only game score. Online MCR & Riichi come later, but their rules are already in the Rules tab.",
  need_online:"Online play isn't switched on in this version yet (it needs Supabase). You can still play bots.",
  searching:"Finding opponents… {n} player(s) found. Bots fill empty seats in {s}s.", cancel:"Cancel",
  bad_code:"The code must be 6 letters/numbers.", joining:"Connecting to the party…", room_not_found:"Party not found, or the host has left.", room_full:"That party is full or already started.",
  room_eyebrow:"Party", room_title_host:"Your party", room_title_guest:"Your friend's party", room_code:"Party code", copy_link:"Copy invite link", link_copied:"Link copied! Send it to your friends.", room_players:"Players",
  empty_seat:"Empty seat", add_bot:"+ Bot", remove:"Remove", host_tag:"host", bot_tag:"bot", you_tag:"you",
  room_info_host:"Empty seats get bots when you start. Bot level:", room_info_guest:"Waiting for the host to start…", leave:"Leave",
  hand_of:"Hand {n}/{t}", wall_left:"{n} tiles left", your_turn:"Your turn: discard 1 tile.", your_turn_claimed:"You took that tile. Now discard 1 tile.", turn_of:"{name}'s turn…",
  claim_q:"{name} discarded {tile}. Take it?", rob_q:"{name} is adding {tile} to a kong. Rob it to win?", waiting_claims:"Waiting for the other players…",
  act_discard:"Discard", act_tsumo:"Tsumo! Win", act_ron:"Hu! Win", act_pung:"Pung", act_kong:"Kong", act_chow:"Chow", act_pass:"Pass", act_ckong:"Concealed kong", act_akong:"Add to kong",
  pick_tile:"Tap a tile, then press Discard.", res_win:"{name} wins!", res_draw:"Draw: the wall ran out and nobody won.", res_by_tsumo:"self-drawn", res_by_ron:"on {name}'s discard",
  res_fan:"{n} fan", res_points:"Points this hand", next_hand:"Next hand", next_auto:"Continuing in {s}s", see_results:"See final results", final_h:"Final results", play_again:"Play again", back_lobby:"Back to lobby",
  place:["1st","2nd","3rd","4th"], rated:"Online rating: {d}", unrated:"Games against bots don't affect your online rating.",
  host_left:"The host left, so the game stopped.", leave_sure:"Sure you want to leave? Tap again", dealer:"Dealer", pts:"pts",
  rules_eyebrow:"Rules", rules_h:"Rules for beginners", rules_p:"Pick your version. Each one has its own way to play and its own scoring patterns.",
  how_play:"How to play", combos_h:"Patterns & points", modes_h:"Game modes", th_combo:"Pattern", th_fan:"Fan", th_pts:"Points", th_han:"Han (if open)", th_desc:"Meaning",
  limit_note:"The limit is 10 fan. Points: 0 fan = 1, 1 = 2, 2 = 4, 3 = 8, 4 = 16, 5 = 24, 6 = 32, 7 = 48, 8 = 64, 9 = 96, 10 = 128.",
  tab_online:"Online play", b_empty_game:"Nobody has played online yet. Be the first!", maks:"max", play_hk_btn:"Play this version",
});
Object.assign(STR.zh, {
  need_login:"在线对局需要先登录。对战机器人不需要账号。",
  shape_std:"14 张 = 4 组面子 + 1 对将", shape_7:"14 张 = 7 个对子", shape_13:"14 张 = 十三幺 + 1 对", win_tile:"和牌张", kong_note:"杠算 1 组面子（第 4 张是额外的）。花牌不计。",
  act_draw:"摸牌", act_draw_back:"补牌", your_draw:"轮到你：从牌墙发光的位置摸一张牌。", your_draw_back:"杠！从牌墙尾端补一张牌。", drawing_of:"{name} 正在摸牌", set_autodraw:"自动摸牌", set_autodraw_p:"不用点牌墙，牌会直接进到手里。",
  tiles_left_short:"张", set_view:"牌桌视角", set_view_p:"坐在你的位置上看整张牌桌，或者从上方俯视。", view_seat:"座位视角", view_top:"俯视", bot_speed:"机器人速度", bot_speed_p:"机器人在牌桌上的出牌速度。", sp_slow:"悠闲", sp_normal:"正常", sp_fast:"快速",
  preset_indo:"印尼预设（百搭 + 包）",
  opt_joker:"百搭（宝牌 / pao）", opt_joker_p:"掷骰后从牌墙翻开一张牌，它的<b>下一张</b>就是百搭（例：翻到六条 → 七条是百搭）。", opt_resp:"包牌（包）", on:"开", off:"关",
  joker_chip:"百搭：{t}", dice_chip:"骰子 {d}", pao_paid:"包牌：{name} 喂了大牌，全部由他支付。",
  grating_note:"对局等级分从 100 开始，只有赢（第一名）才会上涨：在线 +15，困难机器人 +5，中等 +3，简单 +1。输了不扣分。", grating_gain:"对局等级分 +{d} → {r}", grating_none:"对局等级分仍为 {r}，赢一局就能上涨！",
  joker_rule_h:"百搭（宝牌）", joker_rule:"开局前掷骰，从牌墙尾端数到骰子点数并翻开那张牌。它的<b>下一张</b>就是百搭：翻六条 → 七条，翻九 → 一，北 → 东，红中 → 白板。百搭可以代替任何牌来组成吃、碰或将。打出的百搭别人不能要。手上没有百搭而和牌：+1 番。",
  resp_rule_h:"包牌（包）", resp_rule:"如果你打出的牌让对手凑成第三组箭刻（大三元）或第四组风刻（大四喜），而他随后以此和牌，所有分数由你一人支付。",
  nav_play:"对局", nav_rules:"规则", tab_play:"对局",
  play_eyebrow:"打麻将", play_h:"现在开打：对战机器人或真人", play_p:"四人港式麻将。选择模式，对战机器人、在线匹配，或者和朋友开房。",
  vs_bot_h:"对战机器人", vs_bot_p:"随时和 3 个机器人对局，不影响在线等级分。", opt_level:"机器人难度", lv_easy:"简单", lv_medium:"中等", lv_hard:"困难",
  opt_mode:"模式", mode0:"雞胡（0 番起和）", mode3:"三番起和", mode5:"五番起和", opt_len:"局数", len1:"1 局（快速）", len4:"4 局（一圈）", start_game:"开始对局",
  online_h:"在线对局", online_p:"和各地玩家匹配，或者开房把房间码发给朋友。空位由机器人补上。",
  quick_match:"快速匹配", make_party:"创建房间", join_code:"有房间码？", join_btn:"加入",
  play_note:"在线对局完全不涉及赌博，分数只是游戏积分。国标和立直的在线对局稍后推出，规则已经可以在“规则”页查看。",
  need_online:"此版本尚未开启在线对局（需要 Supabase）。仍然可以对战机器人。",
  searching:"正在匹配… 已找到 {n} 位玩家。{s} 秒后空位由机器人补上。", cancel:"取消",
  bad_code:"房间码必须是 6 位字母或数字。", joining:"正在加入房间…", room_not_found:"找不到房间，或房主已离开。", room_full:"房间已满或已经开始。",
  room_eyebrow:"房间", room_title_host:"你的房间", room_title_guest:"朋友的房间", room_code:"房间码", copy_link:"复制邀请链接", link_copied:"已复制！发给你的朋友吧。", room_players:"玩家",
  empty_seat:"空位", add_bot:"+ 机器人", remove:"移除", host_tag:"房主", bot_tag:"机器人", you_tag:"你",
  room_info_host:"开始时空位会补上机器人。机器人难度：", room_info_guest:"等待房主开始…", leave:"离开",
  hand_of:"第 {n}/{t} 局", wall_left:"剩 {n} 张", your_turn:"轮到你：打出一张牌。", your_turn_claimed:"你要了这张牌，现在打出一张。", turn_of:"轮到 {name}…",
  claim_q:"{name} 打出 {tile}，要吗？", rob_q:"{name} 用 {tile} 加杠，要抢杠和牌吗？", waiting_claims:"等待其他玩家…",
  act_discard:"打出", act_tsumo:"自摸！", act_ron:"食糊！", act_pung:"碰", act_kong:"杠", act_chow:"吃", act_pass:"过", act_ckong:"暗杠", act_akong:"加杠",
  pick_tile:"点一张牌，再按“打出”。", res_win:"{name} 和了！", res_draw:"流局：牌摸完了，没有人和。", res_by_tsumo:"自摸", res_by_ron:"{name} 点炮",
  res_fan:"{n} 番", res_points:"本局得分", next_hand:"下一局", next_auto:"{s} 秒后自动继续", see_results:"查看最终结果", final_h:"最终结果", play_again:"再来一场", back_lobby:"返回大厅",
  place:["第一名","第二名","第三名","第四名"], rated:"在线等级分：{d}", unrated:"对战机器人不影响在线等级分。",
  host_left:"房主离开了，对局结束。", leave_sure:"确定离开？再点一次", dealer:"庄家", pts:"分",
  rules_eyebrow:"规则", rules_h:"新手规则", rules_p:"选择你的玩法。每种玩法都有自己的打法和计分番种。",
  how_play:"怎么玩", combos_h:"番种与得分", modes_h:"游戏模式", th_combo:"番种", th_fan:"番", th_pts:"番数", th_han:"翻（副露时）", th_desc:"说明",
  limit_note:"最高 10 番（爆棚）。得分：0 番 = 1，1 = 2，2 = 4，3 = 8，4 = 16，5 = 24，6 = 32，7 = 48，8 = 64，9 = 96，10 = 128。",
  tab_online:"在线对局", b_empty_game:"还没有人在线对局，来当第一个吧！", maks:"满", play_hk_btn:"玩这个版本",
});

/* bonus tiles: flowers (red) and seasons (blue) */
const BONUS_CH = "梅蘭菊竹春夏秋冬";
const _faceBase = face;
face = function (i) {
  if (i < 34) return _faceBase(i);
  const col = i < 38 ? "#c8312a" : "#1f3f8a";
  return `<text x="30" y="52" text-anchor="middle" font-family="Noto Serif SC,serif" font-weight="700" font-size="32" fill="${col}">${BONUS_CH[i - 34]}</text><text x="49" y="18" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="13" fill="${col}">${(i - 34) % 4 + 1}</text>`;
};
const _tNameBase = tName;
tName = function (i) {
  if (i < 34) return _tNameBase(i);
  const n = (i - 34) % 4 + 1, k = i - 34;
  if (LANG === "zh") return BONUS_CH[k];
  if (LANG === "en") return ["Plum", "Orchid", "Chrysanthemum", "Bamboo flower", "Spring", "Summer", "Autumn", "Winter"][k] + ` (${n})`;
  return ["Bunga Plum", "Bunga Anggrek", "Bunga Krisan", "Bunga Bambu", "Musim Semi", "Musim Panas", "Musim Gugur", "Musim Dingin"][k] + ` (${n})`;
};
let JOKER_NOW = null;
const _tileElBase = tileEl;
tileEl = function (i, opts = {}) { const el = _tileElBase(i, opts); if (JOKER_NOW != null && i === JOKER_NOW && location.hash === "#meja") el.classList.add("joker"); return el; };
function backEl(cls = "xs"){ const s = document.createElement("span"); s.className = "tile back " + cls; return s; }
const WIND_CH = "東南西北";

/* ===================== offline build wording ===================== */
Object.assign(STR.id, { soon_tag:"segera hadir", b_local:"Peringkat bersama belum aktif. Yang tampil hanya skormu di perangkat ini.", visits:"Kami hanya menghitung kunjungan: tanpa cookie, tanpa data pribadi." });
Object.assign(STR.en, { soon_tag:"coming soon", b_local:"Shared leaderboards aren't on yet. Only your score on this device is shown.", visits:"We only count visits: no cookies, nothing personal." });
Object.assign(STR.zh, { soon_tag:"即将推出", b_local:"共享排行榜尚未开启，这里只显示你在本设备上的成绩。", visits:"我们只统计访问量：不使用 Cookie，不收集任何个人信息。" });
if (OFFLINE) {
  Object.assign(STR.id, {
    play_h:"Main sekarang: lawan bot",
    hero_h1:"Asah mahjong-mu, tanpa judi.",
    hero_lead:"Main mahjong Hong Kong melawan 3 bot, asah skill lewat puzzle harian dan pelajaran, lalu naik peringkat. Semuanya gratis dan tersimpan di perangkatmu.",
    trust3:"Main melawan bot",
    how1_p:"Duduk di meja bersama 3 bot. Pilih tingkat bot, mode ayam, 3 fan, atau 5 fan, pakai joker atau tidak.",
    learn_p:"Tiga pelajaran dasar sudah ada. Pelajaran lanjutan dan skor per versi menyusul.",
    play_p:"Mahjong Hong Kong untuk 4 pemain. Pilih mode, lalu main melawan 3 bot. Main online menyusul.",
    play_note:"Tanpa taruhan: poin hanya skor permainan. Main online dan MCR & Riichi menyusul, tapi aturannya sudah ada di tab Aturan.",
    grating_note:"Rating main mulai dari 100 dan hanya naik saat kamu menang (juara 1): lawan bot Sulit +5, Sedang +3, Mudah +1. Kalah tidak mengurangi rating.",
    vs_bot_p:"Main kapan saja melawan 3 bot.", rank_h:"Peringkatmu" });
  Object.assign(STR.en, {
    play_h:"Play now: against bots",
    hero_h1:"Sharpen your mahjong, no gambling.",
    hero_lead:"Play Hong Kong mahjong against 3 bots, train with the daily puzzle and lessons, and climb the ranks. Free, and saved on your device.",
    trust3:"Play against bots",
    how1_p:"Sit at a table with 3 bots. Choose the bot level, chicken, 3-fan or 5-fan, with or without jokers.",
    learn_p:"Three basic lessons are ready. Advanced lessons and scoring for each version are coming.",
    play_p:"4-player Hong Kong mahjong. Pick a mode, then play 3 bots. Online play is coming.",
    play_note:"No betting: points are only game score. Online play and MCR & Riichi come later, but their rules are already in the Rules tab.",
    grating_note:"Game rating starts at 100 and only goes up when you win (1st place): Hard bots +5, Medium +3, Easy +1. Losing never lowers it.",
    vs_bot_p:"Play any time against 3 bots.", rank_h:"Your rank" });
  Object.assign(STR.zh, {
    play_h:"现在开打：对战机器人",
    hero_h1:"练好麻将，不涉赌博。",
    hero_lead:"对战 3 个机器人打港式麻将，用每日题目和课程练技术，赢了就升段。完全免费，进度保存在你的设备上。",
    trust3:"对战机器人",
    how1_p:"和 3 个机器人同桌。可选机器人强度、鸡糊、三番、五番，开不开百搭都行。",
    learn_p:"三节基础课已上线，进阶课程和各玩法计分即将推出。",
    play_p:"四人港式麻将。选择模式，然后对战 3 个机器人。在线对局即将推出。",
    play_note:"不涉及赌博，分数只是游戏积分。在线对局以及国标、立直稍后推出，规则已经可以在“规则”页查看。",
    grating_note:"对局等级分从 100 开始，只有赢（第一名）才会上涨：困难机器人 +5，中等 +3，简单 +1。输了不扣分。",
    vs_bot_p:"随时和 3 个机器人对局。", rank_h:"你的排名" });
}

/* ===================== PLAY: options ===================== */
const PLAY = { level: "medium", modeBot: 0, lenBot: 4, modeOnline: 3, lenOnline: 4, roomBot: "medium", jokerBot: 0, respBot: 0, jokerOnline: 0, respOnline: 0 };
try {
  const saved = JSON.parse(localStorage.getItem("jm_play") || "{}");
  for (const k of Object.keys(PLAY)) if (saved && typeof saved[k] === typeof PLAY[k] && (typeof saved[k] !== "number" || (isFinite(saved[k]) && saved[k] >= 0 && saved[k] <= 99)) && (typeof saved[k] !== "string" || ["easy", "medium", "hard"].includes(saved[k]))) PLAY[k] = saved[k];
} catch (e) {}
const savePlay = () => { try { localStorage.setItem("jm_play", JSON.stringify(PLAY)); } catch (e) {} };
function segChips(id, items, key){
  seg(id, items, PLAY[key], k => { PLAY[key] = k; savePlay(); renderLobby(); });
}
const modeName = m => t("mode" + m);
function renderLobby(){
  segChips("optLevel", [["easy", t("lv_easy")], ["medium", t("lv_medium")], ["hard", t("lv_hard")]], "level");
  segChips("optModeBot", [[0, t("mode0")], [3, t("mode3")], [5, t("mode5")]], "modeBot");
  segChips("optLenBot", [[1, t("len1")], [4, t("len4")]], "lenBot");
  segChips("optModeOnline", [[0, t("mode0")], [3, t("mode3")], [5, t("mode5")]], "modeOnline");
  segChips("optLenOnline", [[1, t("len1")], [4, t("len4")]], "lenOnline");
  for (const k of ["jokerBot", "respBot", "jokerOnline", "respOnline"]) segChips("opt_" + k, [[1, t("on")], [0, t("off")]], k);
  document.querySelectorAll(".grating-note").forEach(el => el.textContent = t("grating_note") + " · " + (ST.gameRating || 100));
}
function myName(){ return (PROFILE_NAME || ST.guestName || "").trim() || (LANG === "zh" ? "玩家" : LANG === "en" ? "Player" : "Pemain"); }

/* ===================== PLAY: host (runs the match, offline or online) ===================== */
const BOT_NAMES = ["Budi", "Siti", "Agus", "Mei Ling", "Hendra", "Lina", "Rudi", "Wati", "Koko", "Ayu"];
function botName(seats){ const used = new Set((seats || []).filter(Boolean).map(s => s.name)); for (let n = 1; n <= 3; n++) if (!used.has("Bot " + n)) return "Bot " + n; return "Bot"; }
class Host {
  constructor({ seats, minFan, hands, joker, pao, online, deliver, onOver }) {
    this.seats = seats; this.online = online; this.deliver = deliver; this.onOver = onOver;
    this.M = G_.newMatch({ seats, minFan, hands, joker, pao }); this.timers = []; this.deadline = null; this.ready = new Set();
  }
  start(){ G_.startHand(this.M); this.push(); }
  humans(){ return this.seats.map((s, i) => (!s.bot ? i : -1)).filter(i => i >= 0); }
  handle(seat, a){
    if (!this.M.G) return;
    if (a.type === "next") { this.ready.add(seat); if (this.humans().every(h => this.ready.has(h) || this.seats[h].online === false)) this.next(); else this.push(); return; }
    if (G_.act(this.M, seat, a)) this.push(); else this.deliver(seat, this.view(seat));
  }
  view(s){ const v = G_.viewFor(this.M, s); v.timeLeft = this.deadline ? Math.max(0, this.deadline - Date.now()) : null; v.online = this.online; v.ready = [...this.ready]; return v; }
  push(){
    this.timers.forEach(clearTimeout); this.timers = []; this.deadline = null;
    const M = this.M, G = M.G;
    if (G && G.phase === "end") { if (this.online) { this.deadline = Date.now() + 12000; this.timers.push(setTimeout(() => this.next(), 12000)); } }
    else if (G) {
      let humanWaiting = false;
      for (let p = 0; p < 4; p++) {
        const o = G_.options(G, p); if (!o) continue;
        const s = this.seats[p];
        if (s.bot || s.online === false) {
          const mult = ({ slow: 1.6, normal: 1, fast: 0.5 })[ST.botSpeed || "normal"] || 1;
          if (this.handNoSeen !== M.handNo) { this.handNoSeen = M.handNo; this.handStartAt = Date.now(); }
          let delay = mult * (G.phase === "turn" ? 1100 + Math.random() * 800 : G.phase === "draw" ? 450 + Math.random() * 300 : 700 + Math.random() * 500);
          delay = Math.max(delay, this.handStartAt + 1900 - Date.now());
          this.timers.push(setTimeout(() => { if (G_.options(this.M.G, p)) { const a = G_.botAct(this.M, p, s.level || "medium"); if (a) G_.act(this.M, p, a); this.push(); } }, delay));
        } else humanWaiting = true;
        if (!s.bot && s.online !== false && this.online) {
          const ms = G.phase === "turn" ? 25000 : G.phase === "draw" ? 15000 : 10000;
          this.deadline = Date.now() + ms;
          this.timers.push(setTimeout(() => { if (G_.options(this.M.G, p)) { const ph = this.M.G.phase; const a = ph === "draw" ? { type: "draw" } : ph === "turn" ? { type: "discard", tile: this.M.G.drawn != null && this.M.G.players[p].hand.includes(this.M.G.drawn) ? this.M.G.drawn : G_.botAct(this.M, p, "medium").tile } : { type: "pass" }; if (!G_.act(this.M, p, a)) G_.act(this.M, p, G_.botAct(this.M, p, "medium")); this.push(); } }, ms));
        }
      }
    }
    for (const h of this.humans()) if (this.seats[h].online !== false) this.deliver(h, this.view(h));
    if (M.over && this.onOver && !this.overDone) { this.overDone = true; this.onOver(M); for (const h of this.humans()) if (this.seats[h].online !== false) this.deliver(h, this.view(h)); }
  }
  next(){ this.ready.clear(); G_.finishHand(this.M); this.push(); }
  dropSeat(seat){ const s = this.seats[seat]; if (!s || s.bot) return; s.online = false; s.level = "medium"; this.M.seats = this.seats; this.push(); }
  stop(){ this.timers.forEach(clearTimeout); this.timers = []; }
}

/* ===================== PLAY: client renderer ===================== */
let GAME = null; // { host?, seat, send(a), online, room?, view }
let SELECT = null, LEAVE_ARMED = false, OVERLAY_SEQ = null, tickTimer = null;
function startOffline(){
  const seats = [{ name: myName(), bot: false }];
  for (let i = 0; i < 3; i++) seats.push({ name: botName(seats), bot: true, level: PLAY.level });
  const host = new Host({ seats, minFan: Number(PLAY.modeBot), hands: Number(PLAY.lenBot), joker: !!Number(PLAY.jokerBot), pao: !!Number(PLAY.respBot), online: false, deliver: (s, v) => onView(v) });
  GAME = { host, seat: 0, online: false, send: a => host.handle(0, a), view: null };
  host.onOver = (M) => finishMatch(M.scores, 0, { online: false, level: PLAY.level });
  location.hash = "#meja"; host.start();
}
function onView(v){
  if (!GAME) return;
  GAME.view = v; GAME.viewAt = Date.now();
  if (!GAME.shown) { GAME.shown = true; if (location.hash !== "#meja") { location.hash = "#meja"; return; } }
  if (location.hash === "#meja") renderTable();
}
let PENDING_SRC = null, GHOSTS = [], DRAW_SENT = null, LOG_SEEN = { key: null, n: 0 };
const REDUCED = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
function sendDraw(v){ if (DRAW_SENT === v.seq + ":" + v.handNo) return; DRAW_SENT = v.seq + ":" + v.handNo; GAME.send({ type: "draw" }); }
function srcOf(el, rot){ if (!el) return null; const r = el.getBoundingClientRect(); if (!r.width) return null; return { r, rot, w: Math.abs(rot % 180) === 90 ? r.height : r.width }; }
function captureRects(){
  const f = document.querySelector("#pond .wall i.front"), b = document.querySelector("#pond .wall i.backend"), h = document.querySelector("#pond .river .tile.hot");
  const wallRot = el => el && /w-(left|right)/.test(el.parentElement.className) ? 90 : 0;
  const riverRot = el => { const c = el && el.parentElement.classList; return !c ? 0 : c.contains("r-right") ? -90 : c.contains("r-top") ? 180 : c.contains("r-left") ? 90 : 0; };
  return { front: srcOf(f, wallRot(f)), back: srcOf(b, wallRot(b)), hot: srcOf(h, riverRot(h)) };
}
function clearGhosts(){ for (const g of GHOSTS) { try { g.anim.cancel(); } catch (e) {} g.el.remove(); if (g.dest) g.dest.style.visibility = ""; } GHOSTS = []; }
/* a tile flies from where it was to where it lands, like a hand moving it across the table */
function fly(src, dest, destRot, face, delay){
  if (REDUCED || !src || !dest) return;
  const dr = dest.getBoundingClientRect(); if (!dr.width) return;
  const W = 40, H = W * 4 / 3, destW = Math.abs(destRot % 180) === 90 ? dr.height : dr.width;
  const el = face == null ? backEl("") : _tileElBase(face, {}); el.classList.add("ghost");
  const sx = src.r.left + src.r.width / 2, sy = src.r.top + src.r.height / 2;
  const dx = dr.left + dr.width / 2 - sx, dy = dr.top + dr.height / 2 - sy;
  const s0 = Math.max(.25, src.w / W), s1 = Math.max(.25, destW / W), lift = Math.min(70, Math.hypot(dx, dy) * .2);
  el.style.left = (sx - W / 2) + "px"; el.style.top = (sy - H / 2) + "px";
  document.body.append(el); dest.style.visibility = "hidden";
  const anim = el.animate([
    { transform: `translate(0px,0px) rotate(${src.rot}deg) scale(${s0})` },
    { transform: `translate(${dx * .55}px,${dy * .55 - lift}px) rotate(${(src.rot + destRot) / 2}deg) scale(${Math.max(s0, s1) * 1.12})`, offset: .55 },
    { transform: `translate(${dx}px,${dy}px) rotate(${destRot}deg) scale(${s1})` }], { duration: 430, delay, easing: "cubic-bezier(.3,.7,.3,1)", fill: "both" });
  const g = { el, anim, dest }; GHOSTS.push(g);
  anim.onfinish = () => { dest.style.visibility = ""; el.remove(); GHOSTS = GHOSTS.filter(x => x !== g); };
}
const lastOf = sel => { const all = document.querySelectorAll(sel); return all.length ? all[all.length - 1] : null; };
function processAnimations(v, prev, rel){
  const me = v.me, key = GAME.key + ":" + v.handNo;
  const posOf = i => i === me ? "me" : i === rel.right ? "right" : i === rel.top ? "top" : "left";
  const ROT = { me: 0, right: -90, top: 180, left: 90 }, BOX = { top: "#seatTop", left: "#seatLeft", right: "#seatRight" };
  if (LOG_SEEN.key !== key) { LOG_SEEN = { key, n: v.logN || 0 }; dealAnimation(v, posOf); return; }
  if (!v.log || v.logN <= LOG_SEEN.n) return;
  const start = v.logN - v.log.length, fresh = v.log.filter((e, k) => start + k >= LOG_SEEN.n);
  LOG_SEEN.n = v.logN;
  if (fresh.length > 4) return; // catching up after a reconnect: just show the table
  let delay = 0;
  for (const e of fresh) {
    const pos = posOf(e.p);
    if (e.a === "draw") {
      const src = e.back ? prev.back : prev.front;
      if (e.p === me) fly(src, document.querySelector("#gHand .tile.drawn"), 0, v.drawn, delay);
      else fly(src, lastOf(BOX[pos] + " .standing .tile"), 0, null, delay);
    } else if (e.a === "flower") {
      const d = e.p === me ? lastOf("#gMyMelds .tile") : lastOf(BOX[pos] + " .row-tiles .flw");
      fly(prev.back || prev.front, d, 0, e.t, delay);
    } else if (e.a === "discard") {
      const d = lastOf(`#pond .river[data-seat="${e.p}"] .tile`);
      let src = null;
      if (e.p === me) { src = PENDING_SRC || srcOf(document.getElementById("gHand"), 0); PENDING_SRC = null; if (src && src.w > 80) src.w = 46; }
      else src = srcOf(lastOf(BOX[pos] + " .standing .tile"), 0);
      fly(src, d, ROT[pos], e.t, delay);
    } else if (e.a === "pung" || e.a === "chow" || e.a === "kong") {
      const d = e.p === me ? lastOf("#gMyMelds .meldgrp") : lastOf(BOX[pos] + " .row-tiles .meldgrp");
      fly(prev.hot, d, 0, e.t, delay);
    }
    delay += 150;
  }
}
/* the deal: four tiles at a time to each player, starting with the dealer */
function dealAnimation(v, posOf){
  if (REDUCED) return;
  const order = [0, 1, 2, 3].map(k => (v.dealer + k) % 4);
  const lists = {}; lists[v.me] = [...document.querySelectorAll("#gHand .tile")];
  for (const pos of ["top", "left", "right"]) { const box = document.querySelector(`#seat${pos[0].toUpperCase() + pos.slice(1)} .standing`); if (box) lists[+box.dataset.seat] = [...box.querySelectorAll(".tile")]; }
  for (const [p, els] of Object.entries(lists)) {
    const k = order.indexOf(+p);
    els.forEach((el, n) => { const round = Math.min(3, Math.floor(n / 4)); el.animate([{ opacity: 0, transform: "translateY(-28px) scale(.6)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: (round * 4 + k) * 85 + (n % 4) * 20, easing: "cubic-bezier(.2,1.2,.4,1)", fill: "backwards" }); });
  }
}
function plateEl(v, i){
  const s = v.seats[i], P = v.players[i], d = document.createElement("div"); d.className = "plate";
  const av = document.createElement("span"); av.className = "avatar" + (s.bot ? " bot" : ""); av.textContent = s.bot ? "🤖" : (s.name || "?").trim().charAt(0).toUpperCase();
  const who = document.createElement("span"); who.className = "who";
  const b = document.createElement("b"); b.textContent = (s.name || "").replace(" 🤖", "") + (i === v.me ? " (" + t("you_tag") + ")" : "") + (s.online === false && !s.bot ? " ⚠" : "");
  const sm = document.createElement("small"); sm.textContent = v.scores[i] + " " + t("pts");
  who.append(b, sm);
  const w = document.createElement("span"); w.className = "wind" + (i === v.dealer ? " dealer" : ""); w.textContent = WIND_CH[P.wind]; if (i === v.dealer) w.title = t("dealer");
  d.append(av, who, w); return d;
}
function fitPond(){
  const wrap = document.getElementById("pondWrap"), pond = document.getElementById("pond"), table = document.querySelector(".gtable");
  if (!wrap || !table || !table.clientWidth) return;
  const mobile = window.innerWidth <= 860, cs = getComputedStyle(table);
  const innerW = table.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const maxW = mobile ? innerW : innerW - 2 * 200 - 28;
  // keep the hand and buttons on screen: the pond gets whatever height is left
  const header = document.querySelector("header.top").offsetHeight, gtop = document.querySelector(".gtop").offsetHeight + 14;
  const others = table.offsetHeight - wrap.offsetHeight;
  const availH = window.innerHeight - header - gtop - others - 24;
  /* Seat view: the table leans away from you, so it takes less height on screen and can be drawn a bit bigger.
     Only the view changes: the same tiles and buttons sit on it and react to taps as before. */
  const seat = ST.tableView !== "top", ANGLE = mobile ? 40 : 36, SQUASH = seat ? .62 : 1;
  document.body.classList.toggle("seatview", seat);
  let s = Math.min(1, maxW / 480, Math.max(0, availH) / (480 * SQUASH));
  s = Math.max(s, mobile ? .5 : .6);
  wrap.style.width = 480 * s + "px"; wrap.style.height = 480 * s + "px";
  pond.style.transform = s < 1 ? `scale(${s})` : "";
  wrap.style.transform = ""; wrap.style.marginTop = "";
  if (seat) {
    wrap.style.transform = `perspective(${Math.round(1000 * s)}px) rotateX(${ANGLE}deg)`;
    const shown = wrap.getBoundingClientRect().height;   // what is left on screen after the lean
    wrap.style.marginTop = -Math.max(0, wrap.offsetHeight - shown) + "px";
  }
}
window.addEventListener("resize", () => { if (location.hash === "#meja") fitPond(); });
function seatLabel(v, i){ return v.seats[i].name + (i === v.me ? " (" + t("you_tag") + ")" : ""); }
function meldEl(m, size = "xs"){
  const g = document.createElement("span"); g.className = "meldgrp";
  m.tiles.forEach((x, k) => g.append(m.type === "kong" && m.concealed && (k === 0 || k === 3) ? backEl(size) : tileEl(x, { cls: size })));
  return g;
}
function renderTable(){
  const v = GAME && GAME.view; if (!v) return;
  if (v.over || !v.players) { renderOverlay(v); return; }
  const me = v.me, o = v.options;
  const prevRects = captureRects(); clearGhosts();
  if (!GAME.key) GAME.key = Math.random();
  document.getElementById("gInfo").innerHTML = "";
  for (const txt of [t("hand_of", { n: v.handNo + 1, t: v.handsTotal }), t("wall_left", { n: v.remaining }), modeName(v.minFan) + (v.paoMode ? " · 包" : "")]) { const c = document.createElement("span"); c.className = "chip"; c.textContent = txt; document.getElementById("gInfo").append(c); }
  if (v.joker != null) { const c = document.createElement("span"); c.className = "chip jokerchip"; c.append(document.createTextNode(t("dice_chip", { d: v.dice.join("+") }) + " · ")); c.append(tileEl(v.indicator, { cls: "xs" }), document.createTextNode(" → " + t("joker_chip", { t: tName(v.joker) }) + " ")); c.append(tileEl(v.joker, { cls: "xs joker" })); document.getElementById("gInfo").append(c); }
  JOKER_NOW = v.joker;
  // opponents around the table: right = next player, top = across, left = before me
  const rel = { right: (me + 1) % 4, top: (me + 2) % 4, left: (me + 3) % 4 };
  for (const [pos, id] of [["top", "seatTop"], ["left", "seatLeft"], ["right", "seatRight"]]) {
    const i = rel[pos], P = v.players[i], box = document.getElementById(id);
    box.className = "seat s-" + pos + (v.turn === i && (v.phase === "turn" || v.phase === "draw") ? " turn" : "");
    box.innerHTML = "";
    box.append(plateEl(v, i));
    const st = document.createElement("div"); st.className = "standing"; st.dataset.seat = i;
    const holding = v.turn === i && v.phase === "turn" && P.count % 3 === 2; // a bot holding the tile it just drew
    if (P.hand) P.hand.forEach(x => st.append(tileEl(x, { cls: "xs" }))); else for (let n = 0; n < P.count; n++) st.append(backEl("xs" + (holding && n === P.count - 1 ? " held" : "")));
    box.append(st);
    if (P.melds.length || P.flowers.length) {
      const m = document.createElement("div"); m.className = "row-tiles"; m.dataset.seat = i;
      P.melds.forEach(x => m.append(meldEl(x))); P.flowers.forEach(f => { const e = tileEl(f, { cls: "xs" }); e.classList.add("flw"); m.append(e); });
      box.append(m);
    }
  }
  // pond: rivers face their owner, walls shrink as tiles are drawn
  const last = v.claimTile || (v.last && v.lastLog && v.lastLog.a === "discard" ? v.last : null);
  for (const [pos, id] of [["top", "rivTop"], ["left", "rivLeft"], ["right", "rivRight"], ["me", "gMyRiver"]]) {
    const i = pos === "me" ? me : rel[pos], P = v.players[i], r = document.getElementById(id); r.innerHTML = ""; r.dataset.seat = i;
    P.discards.forEach((x, n) => {
      const isLast = last && last.from === i && n === P.discards.length - 1;
      r.append(tileEl(x, { cls: "xs" + (isLast ? " hot" : "") }));
    });
  }
  // the wall: stacks of 2 in a ring, drawn clockwise from the dealer's side; kong replacements come off the other end
  const sideOf = i => i === me ? "me" : i === rel.right ? "right" : i === rel.top ? "top" : "left";
  const CW = ["me", "left", "top", "right"], startSide = CW.indexOf(sideOf(v.dealer));
  const ringOrder = [0, 1, 2, 3].map(k => CW[(startSide + k) % 4]);
  const len = v.wallLen || 144, per = Math.ceil(Math.ceil(len / 2) / 4);
  const frontStack = Math.floor(v.wallFront / 2), backStack = Math.floor(v.wallBack / 2);
  const myDraw = !!(o && o.draw), wallHtml = { me: "", left: "", top: "", right: "" };
  for (let s = 0; s < per * 4; s++) {
    const have = [2 * s, 2 * s + 1].filter(x => x < len && x >= v.wallFront && x <= v.wallBack).length;
    let cls = have === 0 ? "gone" : have === 1 ? "half" : "";
    if (have && s === frontStack) cls += " front";
    if (have && s === backStack) cls += " backend";
    if (myDraw && have && s === (o.back ? backStack : frontStack)) cls += " next";
    wallHtml[ringOrder[Math.floor(s / per)]] += `<i class="${cls.trim()}"></i>`;
  }
  for (const [side, id] of [["me", "wallMe"], ["left", "wallLeft"], ["top", "wallTop"], ["right", "wallRight"]]) {
    const el = document.getElementById(id); el.innerHTML = wallHtml[side];
    el.onclick = myDraw ? () => sendDraw(v) : null; el.classList.toggle("can", myDraw);
  }
  const seatOf = { b: me, r: rel.right, t: rel.top, l: rel.left };
  document.getElementById("gCompass").innerHTML = Object.entries(seatOf).map(([k, i]) => `<span class="w ${k} ${v.turn === i && v.phase !== "end" ? "on" : ""}">${WIND_CH[v.players[i].wind]}</span>`).join("") + `<div class="c"><div><b>${v.remaining}</b><br><small>${t("tiles_left_short")}</small></div></div>`;
  fitPond();
  // center prompt
  const st = document.getElementById("gStatus");
  let msg = "", thinking = false, ptile = null;
  if (v.phase === "draw") { if (v.turn === me) msg = o && o.back ? t("your_draw_back") : t("your_draw"); else { msg = t("drawing_of", { name: v.seats[v.turn].name }); thinking = true; } }
  else if (v.phase === "turn") { if (v.turn === me) msg = v.drawn == null ? t("your_turn_claimed") : t("your_turn"); else { msg = t("turn_of", { name: v.seats[v.turn].name }); thinking = true; } }
  else if (v.phase === "claim" && v.claimTile) {
    msg = o ? t(v.claimTile.rob ? "rob_q" : "claim_q", { name: v.seats[v.claimTile.from].name, tile: tName(v.claimTile.tile) }) : t("waiting_claims");
    thinking = !o; if (o) ptile = v.claimTile.tile;
  }
  st.innerHTML = "";
  if (ptile != null) st.append(tileEl(ptile, { cls: "s2 hot" }));
  const pt = document.createElement("div"); pt.className = "ptxt"; const sp = document.createElement("span"); sp.textContent = msg; if (thinking) sp.className = "thinking"; pt.append(sp);
  if (v.timeLeft != null && v.online) { const bar = document.createElement("div"); bar.className = "timer"; bar.innerHTML = "<i></i>"; pt.append(bar); }
  st.append(pt);
  // me
  const P = v.players[me];
  document.getElementById("gMine").className = "mine" + (v.turn === me && (v.phase === "turn" || v.phase === "draw") ? " turn" : "");
  const mh = document.getElementById("gMeHead"); mh.innerHTML = ""; mh.append(plateEl(v, me));
  const melds = document.getElementById("gMyMelds"); melds.innerHTML = "";
  P.melds.forEach(m => melds.append(meldEl(m, "s2"))); P.flowers.forEach(f => melds.append(tileEl(f, { cls: "s2" })));
  const handBox = document.getElementById("gHand"); handBox.innerHTML = "";
  let tiles = P.hand.slice(), drawn = null;
  if (v.phase === "turn" && v.turn === me && v.drawn != null && tiles.includes(v.drawn)) { tiles.splice(tiles.lastIndexOf(v.drawn), 1); drawn = v.drawn; }
  const canDiscard = o && o.discard;
  if (!canDiscard) SELECT = null;
  const mk = (x, isDrawn) => {
    const b = tileEl(x, { button: true, cls: "lg" + (isDrawn ? " drawn" : "") + (SELECT && SELECT.tile === x && SELECT.drawn === isDrawn ? " sel" : "") });
    if (!canDiscard) b.disabled = true;
    else b.onclick = () => {
      if (ST.oneTap || (SELECT && SELECT.tile === x && SELECT.drawn === isDrawn)) { SELECT = null; PENDING_SRC = srcOf(b, 0); GAME.send({ type: "discard", tile: x }); return; }
      SELECT = { tile: x, drawn: isDrawn }; renderTable();
    };
    return b;
  };
  tiles.forEach(x => handBox.append(mk(x, false)));
  if (drawn != null) { const gap = document.createElement("span"); gap.className = "gap"; handBox.append(gap, mk(drawn, true)); }
  // actions
  const acts = document.getElementById("gActions"); acts.innerHTML = "";
  const btn = (label, cls, a) => { const b = document.createElement("button"); b.className = "btn " + cls; b.textContent = label; b.onclick = () => { SELECT = null; GAME.send(a); }; acts.append(b); return b; };
  if (o) {
    if (o.draw) { const b = document.createElement("button"); b.className = "btn drawbtn"; b.textContent = o.back ? t("act_draw_back") : t("act_draw"); b.onclick = () => sendDraw(v); acts.append(b);
      if (ST.autoDraw) setTimeout(() => { if (GAME && GAME.view === v) sendDraw(v); }, 350); }
    if (o.tsumo) btn(t("act_tsumo"), "win", { type: "tsumo" });
    if (o.ron) btn(t("act_ron"), "win", { type: "ron" });
    (o.ckong || []).forEach(x => btn(t("act_ckong") + " · " + tName(x), "claim", { type: "ckong", tile: x }));
    (o.akong || []).forEach(x => btn(t("act_akong") + " · " + tName(x), "claim", { type: "akong", tile: x }));
    if (o.kong) btn(t("act_kong"), "claim", { type: "kong" });
    if (o.pung) btn(t("act_pung"), "claim", { type: "pung" });
    (o.chow || []).forEach(pair => btn(t("act_chow") + " " + [pair[0], v.claimTile.tile, pair[1]].sort((a, b) => a - b).map(x => x < 27 ? x % 9 + 1 : "").join("-"), "claim", { type: "chow", tiles: pair }));
    if (v.phase === "claim") btn(t("act_pass"), "", { type: "pass" });
    if (canDiscard && !ST.oneTap) {
      const d = document.createElement("button"); d.className = "btn primary"; d.textContent = SELECT ? t("act_discard") + " · " + tName(SELECT.tile) : t("pick_tile");
      d.disabled = !SELECT; d.onclick = () => { const x = SELECT.tile; PENDING_SRC = srcOf(document.querySelector("#gHand .tile.sel"), 0); SELECT = null; GAME.send({ type: "discard", tile: x }); }; acts.prepend(d);
    }
  }
  processAnimations(v, prevRects, rel);
  renderOverlay(v);
}
function renderOverlay(v){
  const ov = document.getElementById("gOverlay"), card = document.getElementById("gOverlayCard");
  if (!v.over && !(v.phase === "end" && v.result)) { ov.hidden = true; return; }
  ov.hidden = false;
  if (v.over) {
    const order = [0, 1, 2, 3].sort((a, b) => v.scores[b] - v.scores[a]), pl = G_.placements(v.scores);
    let rated = "";
    if (GAME && GAME.ratedDelta != null) rated = `<p><b>${GAME.ratedDelta > 0 ? t("grating_gain", { d: GAME.ratedDelta, r: ST.gameRating }) : t("grating_none", { r: ST.gameRating })}</b></p>`;
    card.innerHTML = `<h2>${t("final_h")}</h2><div class="standings">${order.map(i => `<div class="${i === v.me ? "you" : ""}"><span>${t("place")[pl[i]]} · <span class="nm"></span></span><span>${v.scores[i]} ${t("pts")}</span></div>`).join("")}</div>${rated}
      <div class="sharebox">${GAME && !GAME.online ? `<button class="btn primary" id="ovAgain">${t("play_again")}</button>` : ""}<button class="btn" id="ovLobby">${t("back_lobby")}</button></div>`;
    card.querySelectorAll(".nm").forEach((el, k) => el.textContent = seatLabel(v, order[k]));
    const again = document.getElementById("ovAgain"); if (again) again.onclick = () => { closeGame(); startOffline(); };
    document.getElementById("ovLobby").onclick = () => { closeGame(); location.hash = "#main"; };
    return;
  }
  const r = v.result;
  let html = "";
  if (r.draw) html = `<h2>${t("res_draw")}</h2>`;
  else if (r.pao != null) html = "";
  else {
    html = `<h2>${t("res_win", { name: "<span class='wn'></span>" })}</h2><p class="muted">${r.from == null ? t("res_by_tsumo") : t("res_by_ron", { name: "<span class='fn'></span>" })} · <b>${r.limit ? t("maks") + " " : ""}${t("res_fan", { n: r.fan })}</b></p>
      <div class="row-tiles" id="ovHand"></div>
      <div class="fanlist">${r.items.map(it => `<div><span>${fanName(it.key)}</span><b>${it.fan}</b></div>`).join("")}</div>${r.pao != null ? `<div class="msg">${t("pao_paid", { name: "<span class='pn'></span>" })}</div>` : ""}`;
  }
  html += `<div><div class="opt-label">${t("res_points")}</div><div class="standings">${[0, 1, 2, 3].map(i => `<div class="${i === v.me ? "you" : ""}"><span class="nm"></span><span>${r.deltas ? (r.deltas[i] > 0 ? "+" : "") + r.deltas[i] : 0} → ${v.scores[i] + (r.deltas ? r.deltas[i] : 0)}</span></div>`).join("")}</div></div>`;
  const last = v.handNo + 1 >= v.handsTotal;
  const waiting = v.online && v.ready && v.ready.includes(v.me);
  html += `<div class="sharebox"><button class="btn primary" id="ovNext" ${waiting ? "disabled" : ""}>${last ? t("see_results") : t("next_hand")}</button><span class="muted" id="ovAuto"></span></div>`;
  if (OVERLAY_SEQ !== v.seq + ":" + v.handNo + ":" + (v.ready || []).length) {
    card.innerHTML = html; OVERLAY_SEQ = v.seq + ":" + v.handNo + ":" + (v.ready || []).length;
    card.querySelectorAll(".nm").forEach((el, i) => el.textContent = seatLabel(v, i));
    if (!r.draw) {
      card.querySelector(".wn").textContent = v.seats[r.winner].name; const fn = card.querySelector(".fn"); if (fn) fn.textContent = v.seats[r.from].name;
      const pn = card.querySelector(".pn"); if (pn) pn.textContent = v.seats[r.pao].name;
      const box = document.getElementById("ovHand"), W = v.players[r.winner];
      renderWinHand(box, r, W);
    }
    document.getElementById("ovNext").onclick = () => GAME.send({ type: "next" });
  }
}
/* the winning hand, laid out as its sets with the winning tile marked: 14 tiles like a real table */
function renderWinHand(box, r, W){
  box.innerHTML = ""; box.classList.add("winhand");
  let marked = false;
  const grp = (tiles, label) => {
    const g = document.createElement("span"); g.className = "wgrp";
    tiles.forEach(x => { const e = tileEl(x, { cls: "s2" }); if (!marked && r.winTile != null && x === r.winTile && label !== "meld") { e.classList.add("wintile"); e.title = t("win_tile"); marked = true; } g.append(e); });
    box.append(g);
  };
  const lastFirst = arr => arr.slice().reverse();
  if (r.shape === "standard" && r.sets && !r.jokers) {
    const groups = r.sets.map(s => s.type === "chow" ? [s.t, s.t + 1, s.t + 2] : [s.t, s.t, s.t]);
    if (r.pair != null) groups.push([r.pair, r.pair]);
    // put the group that holds the winning tile last, so the mark sits where the hand was completed
    const wi = r.winTile == null ? -1 : lastFirst(groups).findIndex(g => g.includes(r.winTile));
    if (wi >= 0) { const idx = groups.length - 1 - wi; groups.push(groups.splice(idx, 1)[0]); }
    groups.forEach(g => grp(g, "set"));
  } else if (r.shape === "sevenpairs" && !r.jokers) {
    const c = {}; r.hand.forEach(x => c[x] = (c[x] || 0) + 1);
    Object.keys(c).map(Number).sort((a, b) => a - b).forEach(x => { for (let k = 0; k < c[x]; k += 2) grp([x, x], "set"); });
  } else grp(r.hand.slice().sort((a, b) => a - b), "set");
  W.melds.forEach(m => { const g = meldEl(m, "s2"); g.classList.add("wgrp"); box.append(g); });
  const cap = document.createElement("div"); cap.className = "wcap";
  cap.textContent = t(r.shape === "sevenpairs" ? "shape_7" : r.shape === "orphans" ? "shape_13" : "shape_std") + (W.melds.some(m => m.type === "kong") ? " · " + t("kong_note") : "");
  box.append(cap);
  if (W.flowers.length) { const fl = document.createElement("span"); fl.className = "wgrp flowers"; W.flowers.forEach(f => fl.append(tileEl(f, { cls: "xs" }))); box.append(fl); }
}
function tick(){
  const v = GAME && GAME.view; if (!v || location.hash !== "#meja") return;
  if (v.timeLeft != null) {
    const left = Math.max(0, v.timeLeft - (Date.now() - GAME.viewAt)), total = v.phase === "end" ? 12000 : v.phase === "turn" ? 25000 : v.phase === "draw" ? 15000 : 10000;
    const bar = document.querySelector("#gStatus .timer i"); if (bar) bar.style.width = (100 * left / total) + "%";
    const auto = document.getElementById("ovAuto"); if (auto && v.phase === "end") auto.textContent = t("next_auto", { s: Math.ceil(left / 1000) });
  }
}
function closeGame(){
  if (!GAME) return;
  if (GAME.host) GAME.host.stop();
  if (GAME.room) GAME.room.leave();
  GAME = null; OVERLAY_SEQ = null; document.getElementById("gOverlay").hidden = true;
}
document.getElementById("gLeave").onclick = () => {
  const b = document.getElementById("gLeave");
  if (!LEAVE_ARMED && GAME && GAME.view && !GAME.view.over) { LEAVE_ARMED = true; b.textContent = t("leave_sure"); setTimeout(() => { LEAVE_ARMED = false; b.textContent = t("leave"); }, 3500); return; }
  LEAVE_ARMED = false; b.textContent = t("leave"); closeGame(); location.hash = "#main";
};
document.getElementById("startBot").onclick = () => { closeGame(); startOffline(); };

/* ===================== PLAY: network (Supabase Realtime, or a local test channel) ===================== */
const CID = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)) .slice(0, 12);
const LOCALNET = /[?&]net=local/.test(location.search) && (location.hostname === "localhost" || location.hostname === "127.0.0.1");   // test channel: this computer only
const netOn = () => LOCALNET || !!SB;
function openChannel(name){
  const handlers = {}; let syncCb = () => {}; let list = [];
  const api = { on(e, cb){ handlers[e] = cb; return api; }, onSync(cb){ syncCb = cb; return api; }, presence: () => list };
  if (LOCALNET) {
    const bc = new BroadcastChannel("jm-" + name), seen = new Map(); let meta = null, hb = null;
    const recompute = () => { const now = Date.now(); for (const [k, x] of seen) if (now - x.at > 4500) seen.delete(k); list = [...seen.values()].map(x => x.meta); if (meta) list.push(meta); syncCb(list); };
    bc.onmessage = (ev) => { const m = ev.data; if (m.k === "p") { seen.set(m.cid, { meta: m.meta, at: Date.now() }); recompute(); } else if (m.k === "bye") { seen.delete(m.cid); recompute(); } else if (handlers[m.e]) handlers[m.e](m.d); };
    api.subscribe = async () => {}; api.send = (e, d) => bc.postMessage({ e, d });
    api.track = async (m) => { meta = m; const beat = () => bc.postMessage({ k: "p", cid: CID, meta }); beat(); clearInterval(hb); hb = setInterval(() => { beat(); recompute(); }, 1500); recompute(); };
    api.leave = () => { clearInterval(hb); bc.postMessage({ k: "bye", cid: CID }); bc.close(); };
    return api;
  }
  const ch = SB.channel("jm-" + name, { config: { broadcast: { self: false }, presence: { key: CID } } });
  ch.on("broadcast", { event: "m" }, ({ payload }) => { if (handlers[payload.e]) handlers[payload.e](payload.d); });
  ch.on("presence", { event: "sync" }, () => { list = Object.values(ch.presenceState()).flat(); syncCb(list); });
  api.subscribe = () => new Promise((ok, bad) => { const tm = setTimeout(() => bad(new Error("timeout")), 10000); ch.subscribe(s => { if (s === "SUBSCRIBED") { clearTimeout(tm); ok(); } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") { clearTimeout(tm); bad(new Error(s)); } }); });
  api.send = (e, d) => ch.send({ type: "broadcast", event: "m", payload: { e, d } });
  api.track = (m) => ch.track(m);
  api.leave = () => { try { ch.untrack(); SB.removeChannel(ch); } catch (e) {} };
  return api;
}
/* private views: ECDH key per player, AES-GCM, so other players can't read your hand off the channel */
const CRYPTO = !!(window.crypto && crypto.subtle);
async function newKeys(){ if (!CRYPTO) return null; const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]); return { kp, pub: await crypto.subtle.exportKey("jwk", kp.publicKey) }; }
async function shared(keys, otherPub){ if (!CRYPTO || !keys || !otherPub) return null; const pk = await crypto.subtle.importKey("jwk", otherPub, { name: "ECDH", namedCurve: "P-256" }, false, []); return crypto.subtle.deriveKey({ name: "ECDH", public: pk }, keys.kp.privateKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); }
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function seal(key, obj){ const s = JSON.stringify(obj); if (!key) return { plain: s }; const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(s))) }; }
async function open_(key, box){ if (box.plain) return JSON.parse(box.plain); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, key, unb64(box.data)))); }
const newCode = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < 6; i++) s += A[(Math.random() * A.length) | 0]; return s; };

/* ===================== PLAY: rooms ===================== */
let ROOM = null, PENDING_ONLINE = null;
/* online play needs an account: ask to log in, then carry on with what they wanted */
function needLogin(next){
  if (SESSION || LOCALNET) return false;
  PENDING_ONLINE = next; onlineMsg(t("need_login"), "err");
  if (authOn() && SB) openAuth("login", t("need_login"), "err");
  return true;
}
window.afterLogin = () => { const n = PENDING_ONLINE; PENDING_ONLINE = null; if (!n) return; if (n.kind === "join") joinParty(n.code); else if (n.kind === "party") hostParty(); else if (n.kind === "quick") quickMatch(); };
class Room {
  constructor(code, isHost, opts = {}){
    this.code = code; this.isHost = isHost; this.opts = opts; this.seats = [null, null, null, null]; this.started = false; this.keys = null; this.peerKeys = {}; this.hostPub = null; this.hostCid = isHost ? CID : null; this.mySeat = null; this.botLevel = PLAY.roomBot;
    this.minFan = opts.minFan != null ? opts.minFan : Number(PLAY.modeOnline); this.hands = opts.hands || Number(PLAY.lenOnline);
    this.joker = opts.joker != null ? opts.joker : !!Number(PLAY.jokerOnline); this.pao = opts.pao != null ? opts.pao : !!Number(PLAY.respOnline);
  }
  async open(){
    this.keys = await newKeys();
    this.ch = openChannel("room-" + this.code);
    this.ch.on("room", d => this.onRoom(d)).on("join", d => this.onJoin(d)).on("act", d => this.onAct(d)).on("view", d => this.onViewMsg(d)).on("closed", () => this.onClosed());
    this.ch.onSync(list => this.onPresence(list));
    await this.ch.subscribe();
    await this.ch.track({ cid: CID, name: myName(), host: this.isHost });
    if (this.isHost) { this.seats[0] = { cid: CID, name: myName(), uid: SESSION ? SESSION.user.id : null }; this.mySeat = 0; this.broadcastRoom(); }
    else { this.sendJoin(); this.joinTimer = setTimeout(() => { if (this.mySeat == null) { onlineMsg(t("room_not_found"), "err"); this.leave(); ROOM = null; location.hash = "#main"; } }, 9000); }
  }
  sendJoin(){ this.ch.send("join", { cid: CID, name: myName(), uid: SESSION ? SESSION.user.id : null, pub: this.keys && this.keys.pub }); }
  broadcastRoom(){ this.ch.send("room", { code: this.code, host: CID, hostPub: this.keys && this.keys.pub, seats: this.seats.map(s => s && { cid: s.cid || null, name: s.name, bot: !!s.bot, level: s.level || null }), started: this.started, minFan: this.minFan, hands: this.hands, joker: this.joker, pao: this.pao, botLevel: this.botLevel }); renderRoom(); }
  async onJoin(d){
    if (!this.isHost) return;
    let i = this.seats.findIndex(s => s && s.cid === d.cid);
    if (i < 0) { if (this.started) return this.ch.send("room", { code: this.code, host: CID, full: d.cid }); i = this.seats.findIndex(s => !s); if (i < 0) return this.ch.send("room", { code: this.code, host: CID, full: d.cid }); }
    this.seats[i] = { cid: d.cid, name: String(d.name || "").slice(0, 24) || t("player"), uid: d.uid || null };
    this.peerKeys[d.cid] = await shared(this.keys, d.pub);
    this.broadcastRoom();
    if (this.opts.autoStartWhen && this.opts.autoStartWhen.every(c => this.seats.some(s => s && s.cid === c))) this.start();
  }
  onRoom(d){
    if (this.isHost) return;
    if (d.full === CID) { onlineMsg(t("room_full"), "err"); this.leave(); ROOM = null; location.hash = "#main"; return; }
    if (d.full) return;
    this.hostCid = d.host; this.seats = d.seats; this.started = d.started; this.minFan = d.minFan; this.hands = d.hands; this.joker = d.joker; this.pao = d.pao; this.botLevel = d.botLevel;
    const i = d.seats.findIndex(s => s && s.cid === CID);
    if (i >= 0) { this.mySeat = i; clearTimeout(this.joinTimer); if (!this.hostKey && d.hostPub) shared(this.keys, d.hostPub).then(k => this.hostKey = k); }
    else if (!this.started) this.sendJoin();
    if (location.hash !== "#meja") { if (location.hash !== "#ruang") location.hash = "#ruang"; else renderRoom(); }
  }
  onPresence(list){
    this.present = list;
    if (this.isHost) {
      let changed = false;
      this.seats.forEach(s => { if (s && s.cid && list.some(p => p.cid === s.cid)) s.seen = true; });
      this.seats.forEach((s, i) => { if (s && s.cid && s.seen && s.cid !== CID && !list.some(p => p.cid === s.cid)) {
        if (this.started && this.host) { if (this.host.seats[i].online !== false) this.host.dropSeat(i); }
        else if (!this.started) { this.seats[i] = null; changed = true; } } });
      if (changed) this.broadcastRoom();
    } else if (this.hostCid && list.some(p => p.cid === this.hostCid)) { this.hostSeen = true; clearTimeout(this.hostGoneTimer); }
    else if (this.hostCid && this.hostSeen && this.mySeat != null) {
      clearTimeout(this.hostGoneTimer);
      this.hostGoneTimer = setTimeout(() => { if (!(this.present || []).some(p => p.cid === this.hostCid)) this.onClosed(); }, 6000);
    }
  }
  start(){
    if (!this.isHost || this.started) return;
    this.started = true;
    for (let i = 0; i < 4; i++) if (!this.seats[i]) this.seats[i] = { name: botName(this.seats), bot: true, level: this.botLevel };
    this.broadcastRoom();
    const seats = this.seats.map(s => ({ name: s.name, bot: !!s.bot, level: s.level, cid: s.cid, uid: s.uid, online: true }));
    this.host = new Host({ seats, minFan: this.minFan, hands: this.hands, joker: this.joker, pao: this.pao, online: true, deliver: (seat, v) => this.deliverView(seat, v) });
    GAME = { host: this.host, seat: 0, online: true, room: this, send: a => this.host.handle(0, a), view: null };
    this.host.onOver = (M) => finishOnline(M, seats);
    this.host.start();
  }
  async deliverView(seat, v){
    if (seat === this.mySeat) return onView(v);
    const s = this.seats[seat]; if (!s || !s.cid) return;
    this.ch.send("view", { to: s.cid, box: await seal(this.peerKeys[s.cid], v) });
  }
  async onViewMsg(d){
    if (this.isHost || d.to !== CID) return;
    let tries = 0; while (CRYPTO && !this.hostKey && !d.box.plain && tries++ < 20) await new Promise(r => setTimeout(r, 100));
    let v; try { v = await open_(this.hostKey, d.box); } catch (e) { return; }
    if (!GAME || GAME.room !== this) { GAME = { seat: this.mySeat, online: true, room: this, send: a => this.ch.send("act", { cid: CID, seat: this.mySeat, a }), view: null }; }
    if (v.over && !GAME.finished) { GAME.finished = true; finishOnline({ scores: v.scores }, v.seats.map((s, i) => ({ ...s, me: i === v.me })), v.me); }
    onView(v);
  }
  onAct(d){ if (!this.isHost || !this.host) return; const s = this.seats[d.seat]; if (!s || s.cid !== d.cid) return; this.host.handle(d.seat, d.a); }
  onClosed(){ if (this.closed) return; this.closed = true; onlineMsg(t("host_left"), "err"); const g = GAME; if (g && g.room === this) { GAME = null; document.getElementById("gOverlay").hidden = true; } this.leave(); ROOM = null; location.hash = "#main"; }
  leave(){ clearTimeout(this.joinTimer); if (this.isHost && this.ch) { try { this.ch.send("closed", {}); } catch (e) {} } if (this.host) this.host.stop(); if (this.ch) this.ch.leave(); this.ch = null; }
}
function onlineMsg(m, cls){ const el = document.getElementById("onlineMsg"); if (!el) return; el.hidden = !m; el.className = "msg " + (cls || ""); el.textContent = m || ""; }
function shareLink(code){ return location.origin + location.pathname + location.search + "#gabung-" + code; }
function renderRoom(){
  const R = ROOM; if (!R) return;
  document.getElementById("roomTitle").textContent = R.isHost ? t("room_title_host") : t("room_title_guest");
  document.getElementById("roomCode").textContent = R.code;
  const box = document.getElementById("roomSeats"); box.innerHTML = "";
  R.seats.forEach((s, i) => {
    const d = document.createElement("div"); d.className = "roomseat";
    const who = document.createElement("span"); who.className = "who";
    who.textContent = s ? s.name + (s.cid === R.hostCid ? " · " + t("host_tag") : "") + (s.cid === CID ? " · " + t("you_tag") : "") : t("empty_seat");
    if (!s) who.classList.add("muted");
    d.append(who);
    if (R.isHost && !R.started) {
      const b = document.createElement("button"); b.className = "btn"; b.style.cssText = "padding:6px 10px;font-size:13px";
      if (!s) { b.textContent = t("add_bot"); b.onclick = () => { R.seats[i] = { name: botName(R.seats), bot: true, level: R.botLevel }; R.broadcastRoom(); }; d.append(b); }
      else if (s.bot) { b.textContent = t("remove"); b.onclick = () => { R.seats[i] = null; R.broadcastRoom(); }; d.append(b); }
    }
    box.append(d);
  });
  const ctl = document.getElementById("roomHostCtl"); ctl.innerHTML = "";
  document.getElementById("roomInfo").textContent = R.isHost ? t("room_info_host") : t("room_info_guest");
  if (R.isHost) { const sg = document.createElement("div"); sg.className = "chips"; sg.id = "roomBotSeg"; ctl.append(sg);
    seg("roomBotSeg", [["easy", t("lv_easy")], ["medium", t("lv_medium")], ["hard", t("lv_hard")]], R.botLevel, k => { R.botLevel = k; PLAY.roomBot = k; savePlay(); R.seats.forEach(s => { if (s && s.bot) s.level = k; }); R.broadcastRoom(); }); }
  const info = document.createElement("span"); info.className = "chip"; info.textContent = modeName(R.minFan) + " · " + (R.hands === 1 ? t("len1") : t("len4")) + (R.joker ? " · " + t("opt_joker") : "") + (R.pao ? " · 包" : ""); ctl.append(info);
  const st = document.getElementById("roomStart"); st.hidden = !R.isHost; st.onclick = () => R.start();
}
document.getElementById("roomLeave").onclick = () => { if (ROOM) ROOM.leave(); ROOM = null; location.hash = "#main"; };
document.getElementById("copyLink").onclick = async () => { if (!ROOM) return; const l = shareLink(ROOM.code); try { await navigator.clipboard.writeText(l); document.getElementById("copyMsg").textContent = t("link_copied"); } catch (e) { document.getElementById("copyMsg").textContent = l; } };
async function hostParty(opts = {}){
  if (!netOn()) return onlineMsg(t("need_online"), "err");
  if (!opts.code && needLogin({ kind: "party" })) return;
  closeGame(); if (ROOM) ROOM.leave();
  ROOM = new Room(opts.code || newCode(), true, opts);
  try { await ROOM.open(); } catch (e) { onlineMsg(t("e_fail", { m: e.message }), "err"); ROOM = null; return; }
  if (!opts.autoStartWhen) location.hash = "#ruang";
  return ROOM;
}
async function joinParty(code){
  if (!netOn()) return onlineMsg(t("need_online"), "err");
  if (needLogin({ kind: "join", code })) return;
  code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 6) return onlineMsg(t("bad_code"), "err");
  closeGame(); if (ROOM) ROOM.leave();
  onlineMsg(t("joining"));
  ROOM = new Room(code, false);
  try { await ROOM.open(); } catch (e) { onlineMsg(t("e_fail", { m: e.message }), "err"); ROOM = null; }
}
document.getElementById("partyBtn").onclick = () => hostParty();
document.getElementById("joinBtn").onclick = () => joinParty(document.getElementById("codeIn").value);

/* quick match: everyone looking for the same mode meets on one channel; the earliest searcher hosts */
let QUEUE = null;
async function quickMatch(){
  if (!netOn()) return onlineMsg(t("need_online"), "err");
  if (!QUEUE && needLogin({ kind: "quick" })) return;
  if (QUEUE) return cancelQueue();
  closeGame();
  const mode = Number(PLAY.modeOnline), hands = Number(PLAY.lenOnline), joker = !!Number(PLAY.jokerOnline), pao = !!Number(PLAY.respOnline), at = Date.now();
  const ch = openChannel("queue-" + mode + "-" + hands + "-" + (+joker) + (+pao)); QUEUE = { ch, at, list: [] };
  const WAIT = 25000;
  const qb = document.getElementById("quickBtn"); qb.textContent = t("cancel");
  ch.on("match", async d => { if (!d.cids.includes(CID) || d.host === CID) return; cancelQueue(true); ROOM = new Room(d.code, false); try { await ROOM.open(); } catch (e) { onlineMsg(t("e_fail", { m: e.message }), "err"); } });
  const decide = async () => {
    if (!QUEUE) return;
    const list = QUEUE.list.filter(p => p.at).sort((a, b) => a.at - b.at || (a.cid < b.cid ? -1 : 1));
    const left = Math.max(0, Math.ceil((WAIT - (Date.now() - at)) / 1000));
    onlineMsg(t("searching", { n: Math.max(1, list.length), s: left }));
    if (!list.length || list[0].cid !== CID) return;
    if (list.length >= 4 || Date.now() - at >= WAIT) {
      const group = list.slice(0, 4).map(p => p.cid), code = newCode();
      ch.send("match", { code, cids: group, host: CID });
      cancelQueue(true);
      const others = group.filter(c => c !== CID);
      const R = await hostParty({ code, minFan: mode, hands, joker, pao, autoStartWhen: others });
      if (R) { R.botLevel = "medium"; if (!others.length) R.start(); setTimeout(() => { if (R === ROOM && !R.started) R.start(); }, 8000); }
    }
  };
  ch.onSync(list => { if (QUEUE) { QUEUE.list = list; decide(); } });
  try { await ch.subscribe(); await ch.track({ cid: CID, name: myName(), at }); } catch (e) { cancelQueue(); return onlineMsg(t("e_fail", { m: e.message }), "err"); }
  QUEUE.iv = setInterval(decide, 1000);
}
function cancelQueue(silent){ if (!QUEUE) return; clearInterval(QUEUE.iv); QUEUE.ch.leave(); QUEUE = null; document.getElementById("quickBtn").textContent = t("quick_match"); if (!silent) onlineMsg(""); }
document.getElementById("quickBtn").onclick = () => quickMatch();

/* online rating after a finished online match (only games with 2+ people count) */
function finishMatch(scores, meSeat, { online, level }){
  if (!GAME || GAME.ratedDone) return; GAME.ratedDone = true;
  const won = scores.every((s, i) => i === meSeat || scores[meSeat] > s); // a tie or a drawn game is not a win
  const gain = !won ? 0 : online ? 15 : ({ hard: 5, medium: 3, easy: 1 })[level] || 1;
  ST.gameRating = (ST.gameRating || 100) + gain; ST.games = (ST.games || 0) + 1; if (won) ST.gameWins = (ST.gameWins || 0) + 1; save();
  GAME.ratedDelta = gain; publishMyScore();
}
function finishOnline(M, seats, meSeat = 0){ finishMatch(M.scores, meSeat, { online: seats.filter(s => !s.bot).length >= 2, level: "medium" }); }

/* ===================== RULES page ===================== */
let RULES_V = null;
function renderRules(){
  const v = RULES_V || (ST.variant === "american" ? "hk" : ST.variant) || "hk";
  seg("rulesTabs", [["hk", t("vg_hk_h")], ["indo", "Indonesia"], ["mcr", t("vg_mcr_h")], ["riichi", t("vg_ri_h")], ["american", t("v_american")]], v, k => { RULES_V = k; renderRules(); });
  const R = RULES[v], L = LANG, body = document.getElementById("rulesBody");
  let h = `<div class="card"><h3>${t("how_play")}</h3><ol>${R.steps[L].map(s => `<li>${s}</li>`).join("")}</ol>${v === "hk" || v === "indo" ? `<div><a class="btn primary" href="#main" ${v === "indo" ? 'data-preset="indo"' : ""}>${t("play_hk_btn")}</a></div>` : ""}</div>`;
  if (v === "hk") {
    h += `<div class="card"><h3>${t("modes_h")}</h3>${R.modes[L].map(([a, b]) => `<p><b>${a}</b>: ${b}</p>`).join("")}</div>`;
    h += `<div class="card"><h3>${t("joker_rule_h")}</h3><p>${t("joker_rule")}</p><h3>${t("resp_rule_h")}</h3><p>${t("resp_rule")}</p></div>`;
    h += `<h2 style="font-size:22px">${t("combos_h")}</h2><table class="ftable"><thead><tr><th>${t("th_combo")}</th><th>${t("th_fan")}</th><th>${t("th_desc")}</th></tr></thead><tbody>` +
      R.fans.map(k => { const f = FAN[k]; return `<tr><td><span class="cn">${f.cn}</span><br><span class="muted">${L === "zh" ? "" : (f[L] || f.id)}</span></td><td class="pts">${f.limit ? t("maks") : f.fan}</td><td>${f.d[L]}</td></tr>`; }).join("") + `</tbody></table><p class="muted">${t("limit_note")}</p>`;
  } else if (R.table) {
    h += `<h2 style="font-size:22px">${t("combos_h")}</h2><table class="ftable"><thead><tr><th>${t("th_combo")}</th><th>${v === "riichi" ? t("th_han") : t("th_pts")}</th></tr></thead><tbody>` +
      R.table.map(([cn, en, id, p]) => `<tr><td><span class="cn">${cn}</span>${L === "zh" ? "" : `<br><span class="muted">${L === "en" ? en : id}</span>`}</td><td class="pts">${p}</td></tr>`).join("") + `</tbody></table>`;
  }
  body.innerHTML = h;
  const pb = body.querySelector("[data-preset]"); if (pb) pb.onclick = () => applyIndoPreset();
}
function applyIndoPreset(){ Object.assign(PLAY, { modeBot: 0, jokerBot: 1, respBot: 1, modeOnline: 0, jokerOnline: 1, respOnline: 1 }); savePlay(); renderLobby(); }
setInterval(tick, 250);

document.querySelectorAll(".presetIndo").forEach(b => b.onclick = () => applyIndoPreset());

function backToGameBanner(viewId){
  const v = document.getElementById(viewId); let el = v.querySelector(".backgame");
  const active = GAME && GAME.view && !GAME.view.over;
  if (!active) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement("a"); el.className = "btn primary backgame"; el.href = "#meja"; el.style.marginBottom = "14px"; v.prepend(el); }
  el.textContent = t("back_to_game");
}
/* ===================== home + router ===================== */
function renderHome(){
  const p = getDaily(), done = ST.daily[p.key];
  document.getElementById("homeDailyLabel").textContent = t("home_label", { n: dayNo() });
  const h = document.getElementById("homeHand"); h.innerHTML = "";
  p.tiles.forEach(x => h.append(tileEl(x)));
  document.getElementById("homeHint").textContent = done ? (done.correct ? t("home_done_ok") : t("home_done_bad")) : t("home_hint");
}
const VIEWS = ["beranda", "harian", "latihan", "belajar", "peringkat", ...(OFFLINE ? [] : ["pro"]), "pengaturan", "main", "ruang", "meja", "aturan"];
function route(keepScroll){
  const raw = (location.hash || "#beranda").slice(1);
  if (/access_token|error_description|type=recovery/.test(raw)) return;   // Supabase email links; the library handles them
  const jm = raw.match(/^gabung-([A-Za-z0-9]{6})$/);
  if (jm) { history.replaceState(null, "", location.pathname + location.search + "#main"); if (!OFFLINE) joinParty(jm[1]); return route(); }
  const m = raw.match(/^belajar-(\d+)$/);
  const name = m ? "lesson" : (VIEWS.includes(raw) ? raw : "beranda");
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("on", v.id === "v-" + name));
  const navKey = m ? "belajar" : name;
  document.querySelectorAll(".links a, .tabbar a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + navKey));
  if (name === "beranda") renderHome();
  if (name === "harian") renderDaily();
  if (name === "latihan") renderPractice();
  if (name === "belajar") renderLessons();
  if (name === "lesson") renderLesson(Number(m[1]));
  if (name !== "meja") document.getElementById("gOverlay").hidden = true;
  document.body.classList.toggle("ingame", name === "meja");
  if (name === "pengaturan") renderSettings();
  if (name === "main") { renderLobby(); const gb = document.getElementById("guestBox"); gb.hidden = !!SESSION || !LOCALNET;
    if (!SESSION && !LOCALNET && netOn()) onlineMsg(t("need_login")); const gi = document.getElementById("guestName"); gi.value = ST.guestName || ""; gi.oninput = () => { ST.guestName = gi.value.slice(0, 24); save(); }; backToGameBanner("v-main"); }
  if (name === "ruang") { if (!ROOM) { location.hash = "#main"; return; } renderRoom(); }
  if (name === "meja") { if (!GAME || !GAME.view) { location.hash = "#main"; return; } renderTable(); }
  if (name === "aturan") { renderRules(); backToGameBanner("v-aturan"); }
  if (name === "peringkat" || name === "beranda") { renderBoards(); if (SB && !keepScroll) loadSbBoard(); }
  renderAds();
  if (keepScroll !== true) window.scrollTo(0, 0);
}
window.addEventListener("hashchange", () => route());
document.getElementById("langSel").onchange = (e) => { LANG = e.target.value; ST.lang = LANG; save(); applyLang(); ["variantChipsHome","variantChipsDaily","variantChipsSet"].forEach(renderVariantChips); route(true); };
if (!authOn()) BOARD_STATE = "local";
applyTheme(); applyLang(); refreshNav();
["variantChipsHome", "variantChipsDaily", "variantChipsSet"].forEach(renderVariantChips);
route();
initAuth();
