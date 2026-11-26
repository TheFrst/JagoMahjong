# JagoMahjong: notes

Read-only review of `index.html` (about 246 KB, 3,032 lines, one self-contained file). Written 2026-11-26. No app code was changed.

## What the app does

A free, no-gambling mahjong site, Indonesian first (also English and Chinese). Signed "Made by TheFrst".

- **Beranda (home)**: a hero showing today's puzzle hand, a variant guide (HK, MCR, Riichi, American) and the top 5 of the leaderboard.
- **Harian (daily puzzle)**: "Which tile do you discard?" Every player gets the same seeded hand each day. The answer is scored by shanten and ukeire (tile efficiency), with an Elo-style puzzle rating, a streak, accuracy, and a share text you can copy.
- **Latihan (practice)**: random puzzles, 5 free per day ("Pro" lifts the limit).
- **Belajar (lessons)**: short lessons with tile diagrams.
- **Main / Meja (play)**: a full 4-player Hong Kong mahjong engine (flowers, jokers option, 包/pao responsibility option, minimum-fan modes, 1 or 4 hands) against bots at easy, medium or hard. The table is animated: walls, rivers and tiles flying between places. There is an "Indonesian preset".
- **Online**: quick match (a queue per mode, where the earliest searcher becomes host and empty seats are filled with bots after 25 s), or a private party room with a 6-character code or `#gabung-CODE` link. Uses Supabase Realtime. Hands are sent encrypted per player (ECDH + AES-GCM).
- **Peringkat (leaderboard)**: tabs for puzzle rating, fastest today and online game rating.
- **Aturan (rules)** for HK, Indonesia, MCR, Riichi and American, with fan tables. **Pengaturan (settings)**: theme, language, variant, bot speed, auto-draw, one-tap discard, account, reset.
- **Pro page**: Rp 29.000/month, with the pay button disabled ("coming soon", QRIS planned). AdSense slots show for free users only.

## How the code is organised (all inside `index.html`)

| Part | Where (approx. line) | Notes |
|---|---|---|
| CSS (theme tokens, light/dark, table/felt look) | 12–419 | Two `<style>` blocks |
| Markup: header nav, one `<section class="view" id="v-…">` per page, mobile tab bar, auth `<dialog>` | 420–699 | Text is filled in from `data-t` keys |
| **SETTINGS**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `ADS` | 701–709 | All empty right now |
| Puzzle engine: `shanten`, `analyze`, seeded RNG, `generatePuzzle` | 711–832 | Builds a winning hand and breaks 2–3 tiles. Keeps it only if it is 1–2 shanten with a clear best discard |
| Game engine `G_` (IIFE): melds, shanten with k melds, win decomposition (with jokers), `fanOf`, `act`/`resolveClaims`, `viewFor` (hides other hands), bots (`chooseDiscard`, `botAct`) | 834–1338 | Hong Kong rules only |
| `FAN` names and `RULES` content per variant | 1339–1494 | |
| `STR` i18n tables (id/en/zh), `t()`, `applyLang` | 1495–1700, more keys at ~2211 | |
| Tile SVG drawing (`face`, `tileEl`) | 1702–1735 | |
| Saved progress `ST` in `localStorage["jm_state"]`, rating, tiers, streak | 1736–1770 | |
| Daily, practice and lesson UI | 1770–1944 | |
| Accounts (Supabase email/password), leaderboard (Supabase table `players`, **or** the Claude-artifact `window.claude.use("db")` when no keys) | 1945–2160 | |
| Ads, settings page | 2161–2210 | |
| Play: options (`PLAY` in `localStorage["jm_play"]`), `Host` class (runs the match and bot timers, used offline and online), client renderer and animations | 2211–2734 | |
| Network: `openChannel` (Supabase Realtime, or `BroadcastChannel` when the URL has `?net=local` for testing in two tabs), crypto, `Room`, quick match, online rating | 2735–2955 | |
| Rules page, hash router (`route`), boot | 2956–3032 | |

## Bugs and gaps spotted (not fixed)

**Trust and security**
1. **Leaderboards can be faked.** Each client writes its own `rating`, `streak`, `today_ms` and so on (Supabase upsert, or `DB.doc("players/…").set`). Unless Supabase row-level security or a server check exists, anyone can post any score.
2. **Pro is a localStorage flag** (`ST.pro === true`). Anyone can set it in devtools to get unlimited practice and no ads. The practice limit (`practiceCount`) is also local only and resets when site data is cleared.
3. **The online host is trusted with everything.** The host's browser runs `Host` and holds every hand in memory, so a host can see all hands and change the result. The per-player encryption only protects against other guests.

**Logic**
4. **Online game rating only ever goes up.** `finishMatch` gives +15 online and +1/+3/+5 against bots for a win, and 0 for a loss. Nothing is ever taken away, so the rating measures how much you have played, not how well, and grinding easy bots raises it.
5. **Reset progress does not clear `gameRating`, `games` or `gameWins`**, so the online tab keeps the old rating after a reset.
6. **The daily puzzle uses the device's local date** (`dayKey`). Players in different time zones get different puzzles around midnight, which breaks "everyone gets the same puzzle" and the "fastest today" board.
7. **Share text uses `ST.streak` and the current `ST.rating`**, not the values saved when the daily was answered. Re-sharing after doing practice puzzles shows a different rating.
8. **`generatePuzzle` can return `null`** after 300 failed attempts. `getDaily` and `renderPractice` don't check for that and would crash. Rare, but there is no fallback.
9. **Quick-match host election depends on presence timing.** If presence lags, two clients can both decide they are first and create separate rooms. There is an 8 s auto-start fallback, but players can be split up.
10. **Artifact-mode leaderboard** reads only the top 300 players by rating, so the "fastest today" tab can miss fast solvers ranked below 300.
11. **The variant setting doesn't change puzzles or play.** Puzzles use generic shanten and the game engine is HK only. "American" in particular uses a card system, jokers and no shanten, so American players get puzzles that don't match their game. The setting only changes tips and the default rules tab.

**Product gaps**
12. The Supabase keys are empty, so **accounts, the public leaderboard and all online play are off** outside the Claude artifact. Online play needs Supabase even inside the artifact, and only `?net=local` testing works without it.
13. Payment isn't built (Pro button disabled) and the ads config is empty. AdSense probably won't load inside a sandboxed Claude artifact either.
14. Everything is in one 246 KB file, with no tests and no build step. The engines (`generatePuzzle`, `G_`) are pure functions and could be split out and unit-tested. A stub `if (false) module.exports = …` is already there for this.
15. `ST.daily` keeps one entry per day forever. It's small, but it is never pruned.
