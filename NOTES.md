# JagoMahjong: notes

Review of `index.html` (about 246 KB, one self-contained file), written 2026-11-26. Fixes were made the same day; see **Changes made** below. The folder is now a local git repo, and the first commit is the untouched original.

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

## Bugs and gaps spotted

Status: **FIXED**, **PARTLY FIXED**, **BY DESIGN** or open.

**Trust and security**
1. **PARTLY FIXED. Leaderboards can be faked.** Each client writes its own `rating`, `streak`, `today_ms` and so on (Supabase upsert, or `DB.doc("players/…").set`). Unless Supabase row-level security or a server check exists, anyone can post any score.
2. **FIXED (Pro part). Pro was a localStorage flag** (`ST.pro === true`). Anyone can set it in devtools to get unlimited practice and no ads. The practice limit (`practiceCount`) is also local only and resets when site data is cleared.
3. **The online host is trusted with everything.** The host's browser runs `Host` and holds every hand in memory, so a host can see all hands and change the result. The per-player encryption only protects against other guests.

**Logic**
4. **BY DESIGN. Online game rating only ever goes up.** The app tells players so ("Losing never lowers it"), so it was left alone. `finishMatch` gives +15 online and +1/+3/+5 against bots for a win, and 0 for a loss. Nothing is ever taken away, so the rating measures how much you have played, not how well, and grinding easy bots raises it.
5. **FIXED. Reset progress did not clear `gameRating`, `games` or `gameWins`**, so the online tab keeps the old rating after a reset.
6. **FIXED. The daily puzzle used the device's local date** (`dayKey`). Players in different time zones get different puzzles around midnight, which breaks "everyone gets the same puzzle" and the "fastest today" board.
7. **FIXED. Share text used `ST.streak` and the current `ST.rating`**, not the values saved when the daily was answered. Re-sharing after doing practice puzzles shows a different rating.
8. **FIXED. `generatePuzzle` could return `null`** after 300 failed attempts. `getDaily` and `renderPractice` don't check for that and would crash. Rare, but there is no fallback.
9. **Quick-match host election depends on presence timing.** If presence lags, two clients can both decide they are first and create separate rooms. There is an 8 s auto-start fallback, but players can be split up.
10. **FIXED. Artifact-mode leaderboard** read only the top 300 players by rating, so the "fastest today" tab could miss fast solvers ranked below 300.
11. **The variant setting doesn't change puzzles or play.** Puzzles use generic shanten and the game engine is HK only. "American" in particular uses a card system, jokers and no shanten, so American players get puzzles that don't match their game. The setting only changes tips and the default rules tab.

**Product gaps**
12. The Supabase keys are empty, so **accounts, the public leaderboard and all online play are off** outside the Claude artifact. Online play needs Supabase even inside the artifact, and only `?net=local` testing works without it.
13. Payment isn't built (Pro button disabled) and the ads config is empty. AdSense probably won't load inside a sandboxed Claude artifact either.
14. Everything is in one 246 KB file, with no tests and no build step. The engines (`generatePuzzle`, `G_`) are pure functions and could be split out and unit-tested. A stub `if (false) module.exports = …` is already there for this.
15. **FIXED.** `ST.daily` kept one entry per day forever. It's small, but it is never pruned.

## Changes made (2026-11-26)

**Bug 1: faked leaderboard scores (partly fixed)**
- New file `supabase/schema.sql` sets up the `players` table:
  - Row-level security: anyone can read the board, but each player can only write their own row.
  - A `players_guard` trigger rejects scores that can't come from real play: rating moving by more than 28 per answer, more than one answer every 2 s, more than one match a minute, the game rating rising more than 15 per game, a streak growing by more than one a day, impossible times. The first daily time posted each day is kept, so a player can't re-submit a faster one, not even after a progress reset. The server sets `updated_at` itself.
- In the app, `plausible()` leaves rows that couldn't come from real play off every board. It works for both Supabase and the Claude-artifact database.
- What this can't stop: the correct answer is worked out in the browser, so a determined cheater can still answer perfectly. Fully fixing that needs the server to check answers, for example an Edge Function holding the daily answer key. In artifact mode there is no server code, so only the client filter applies there.

**Bug 2: Pro was a local flag (fixed)**
- `isPro()` now reads only `PRO_UNTIL`, which is loaded after login from the new `entitlements` table (`loadEntitlement`).
- Players can read their own entitlement row but can't write it. Only the service role, meaning the future QRIS payment webhook, can grant Pro. An example insert is in the schema file.
- Any `pro` flag left in localStorage is deleted on load.
- Still open: the daily limit of 5 free practice puzzles is counted on the device only.

**Smaller fixes:** #5, #6, #7, #8 and #15 above. The day key is computed in WIB (UTC+7). The puzzle for any given day is the same as before, checked for today.

**How it was checked:** the script parses (macOS JavaScriptCore), and the date helpers, puzzle generator and `plausible()` were run on test cases.
**Not checked:** the app hasn't been opened in a browser after the change, because starting the preview server was blocked by a permission check. The SQL hasn't been run either, because there's no Postgres here. Run it in a Supabase test project first.

**To turn accounts, leaderboard, online play and Pro on:**
1. Create a Supabase project.
2. Run `supabase/schema.sql` in its SQL Editor.
3. Paste the Project URL and anon key into `SUPABASE_URL` and `SUPABASE_ANON_KEY` at the top of the script.
4. When payments are built, have the payment webhook write to `entitlements` with the service-role key. Never put that key in the page.

**Bug #10: "fastest today" in artifact mode (fixed later the same day)**
- The page now keeps two database subscriptions and merges them: the top 300 by rating (for the rating and game tabs), and today's 300 fastest correct solves (`today == today's WIB day`, `todayCorrect == true`, `todayMs >= 1000`, ordered by `todayMs`). The second one switches to the new day within a minute of WIB midnight.
- The `todayMs >= 1000` filter means faked sub-second times can't fill the window and push real solvers out.
- Checked in the built-in browser with a mocked artifact database of 402 players: a solver ranked about 350th by rating with a 3.5 s time shows as #1 on "fastest today", a faked 0.2 s time is not shown, the other tabs are unchanged, and there were no console errors.

## Suggested next updates and features

Roughly in order of value:

1. **Turn on Supabase** (steps above). Accounts, the public board, online play and Pro all depend on it.
2. **Payments (QRIS)** through a provider such as Midtrans or Xendit: a webhook (Supabase Edge Function) that writes `entitlements`, then enable the Pro button.
3. **Server-checked daily answers**: an Edge Function generates the day's puzzle, keeps the answer key and scores the submission. This is the real end of leaderboard cheating.
4. **Practice limit on the server** for logged-in players, so clearing site data doesn't give more free puzzles.
5. **Variant-specific puzzles.** Riichi puzzles could add dora or furiten, and American players need a different puzzle type or should be told that puzzles follow HK/MCR-style efficiency.
6. **Daily puzzle archive** (play past days without affecting rating or streak) and **streak freeze** (Pro perk). Both are good for retention.
7. **DONE (2026-11-26). Share image** for the daily. See below.
8. **Hint button** in practice: show the tile counts of the waits (ukeire) before answering.
9. **Online robustness:** a host-migration or reconnect window when the host drops, and a fix for the quick-match election race (#9).
10. **Split the file** into `engine.js`, `game.js`, `i18n.js` and `app.js`, and add unit tests for shanten, scoring and the guard rules. It's needed before the code grows further.
11. **PWA** (manifest and service worker) so it installs on phones and works offline against bots.

## Share image (added 2026-11-26)

- After answering the daily puzzle, **Share image** makes a 1080×1920 JPEG (about 530 KB) in the same felt-and-tile look as the puzzle videos.
- The card shows:
  - the puzzle number and "Which tile would you discard?"
  - today's 14 tiles. The answer is **not** shown, so friends can still try the puzzle.
  - solved or missed, plus time, streak and rating from when the player answered
  - "Follow @jago_mahjong". There's no web address, because TikTok removed a video that showed one.
- It is translated into Indonesian, English and Chinese.
- On phones it opens the share sheet (`navigator.share` with the file). Everywhere else, a preview appears with a **Save image** link and a tip to press and hold or right-click to save. That fallback matters inside the Claude artifact, where sharing and downloads may be blocked.
- Code: `makeShareImage` / `shareDailyImage`, next to `renderDaily`. Everything is drawn on a canvas; tile faces use the site's own `face()` SVGs.
- Checked in the built-in browser: an English solved card, a Chinese missed card, an Indonesian card with long numbers, and the button flow on the daily page. Not checked: the real share sheet on a phone, and inside the Claude artifact.
