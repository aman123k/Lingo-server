# AI Changelog

## Restructure — Folder & Naming Standardization

- Reorganized `src/` into feature-grouped modules under `src/modules/` (`auth`, `characters`, `conversations`, `debates`, `feedback`, `payments`, `progress`, `roleplays`, `support`, `translate`, `travels`, `tts`, `users`, `word-of-day`), `src/ai/prompts/`, `src/config/`, `src/middleware/`, `src/routes/`, `src/shared/`, `src/types/`, and `src/data/seed/`.
- Moved `src/db/sync.ts` to `scripts/syncData.ts` (updated `db:sync` npm script) and added `scripts/listRoutes.ts` to verify zero route or middleware changes.
- Renamed `sentOtp` → `sendOtp`, `charector.json` → `characters.json`, and standardized file suffixes (`*.controller.ts`, `*.service.ts`, `*.model.ts`, `*.middleware.ts`, `*.prompt.ts`, `*.template.ts`).
- Documented the full structure and OLD → NEW path map in `docs/STRUCTURE.md`.

## Phase 1 — Foundations + Quick Wins

### Features Implemented

- **1.0 Foundations**:
  - `FEATURE_LIMITS` and `checkFeatureLimit(req, res, feature)` in `src/lib/plans.ts` (Redis `INCR` at `usage:<feature>:<userId>:<YYYY-MM-DD>` with 48 h TTL, returning `403` with `{ isLimitReached: true, plan, usage }`).
  - `generateJson<T>` (with `responseMimeType: "application/json"`, `responseSchema`, and 1 retry on invalid JSON) and `generateStream` (fallback only before first token) in `src/lib/ai/genaiClient.ts`.
  - `user.timezone` (default `"Asia/Kolkata"`) + `PATCH /api/user/timezone`, auto-synced once after login from the browser.
  - `src/lib/cron.ts` using `node-cron` + Redis `NX EX` distributed lock (`CRON_ENABLED` toggle, off in dev by default, on in prod by default).
- **1.1 Streaming Replies (SSE)**:
  - `runConversation` `?stream=1` SSE endpoint (`token`, `done`, `error` events, 15 s heartbeat, compression disabled for SSE, aborts model call and saves nothing on client disconnect).
  - Client `Footer.tsx` streams tokens into the typing bubble via `fetch` + `ReadableStream` and falls back to non-streaming if it fails before the first token.
- **1.2 XP & Streaks**:
  - `xpEventModel` (unique index on `(userId, type, refId)`), `user.xpTotal`, `user.dailyGoal`, `user.streak`.
  - `awardXp()` in `src/lib/xp.ts` (300 XP/day cap, timezone-aware streak, 1 weekly streak freeze for paid users, +20 XP daily goal bonus).
  - `GET /api/progress/xp`, flame + streak badge in `Header.tsx`, XP & 7-day bar chart on `/progress`, and daily goal toast.
- **1.3 "Say it better"**:
  - `POST /api/rephrase?chatId=...` (cached on `conversationModel.betterVersion`) and `GET /api/tts/rephrase?chatId=...&variant=natural|casual|formal` (reads only from DB).
  - `"✨ Say it better"` button on user messages in `ChatScreen.tsx` opening the utility sidebar panel with Replay buttons.
- **1.4 Hint Button**:
  - `POST /api/hints` returning 3 level-appropriate suggestions from the last 10 messages; `💡` button in `Footer.tsx` filling the input without auto-sending.
- **1.5 Slow Replay**:
  - `GET /api/tts?messageId=...&slow=1` (0.8x speed, cached separately) + `🐢` Slow button in `ChatScreen.tsx`.
- **1.6 Word of the Day**:
  - `wordOfDayModel`, `00:05 Asia/Kolkata` cron + lazy generation, `GET /api/word-of-day` (with Redis-cached translation), `GET /api/tts/word?date=...`, and `WordOfDayCard` on `/`.
- **1.7 Share Card**:
  - Client-side 1080×1350 `<canvas>` PNG generator (`ShareProgressButton` on `/progress`, no email included, `navigator.share` or download).

### New Models & Endpoints

- Models: `xpEventModel` (`src/model/xpEventModel.ts`), `wordOfDayModel` (`src/model/wordOfDayModel.ts`), plus fields on `userModel` (`timezone`, `xpTotal`, `dailyGoal`, `streak`) and `conversationModel` (`betterVersion`).
- Endpoints:
  - `PATCH /api/user/timezone`
  - `GET /api/progress/xp`
  - `POST /api/rephrase?chatId=...`
  - `GET /api/tts/rephrase?chatId=...&variant=natural|casual|formal`
  - `POST /api/hints`
  - `GET /api/word-of-day`
  - `GET /api/tts/word?date=YYYY-MM-DD`
  - `POST /api/...Service?stream=1` (SSE streaming)

### Environment Variables

- `CRON_ENABLED` (optional, commented in `.env.example`; defaults to `true` in production, `false` in development).

### Manual Test Steps

1. Open `/learning-modes/chat`, send a message: verify tokens stream into the reply bubble, XP/streak updates in `Header`, and `🐢` Slow replay plays at 0.8x.
2. Click `💡` in `Footer` to load 3 hint chips and tap one to populate the input.
3. Click `Say it better` on a sent user message to view and play Natural/Casual/Formal variants.
4. Visit `/` to view and listen to **Word of the day**, and visit `/progress` to see the 7-day XP chart and test **Share my progress**.
