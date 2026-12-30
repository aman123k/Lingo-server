# Lingo Server — API for the AI English Tutor

This is the back end of [Lingo](https://github.com/aman123k/Lingo), an app where people practise English by talking with an AI tutor. The server:

- runs the AI conversations with Google Gemini and streams replies as they are written
- checks grammar, translates, rephrases and suggests hints
- chooses the voice and speed for each reply, which the app reads aloud on the learner's device
- handles sign-in, guest accounts, plans and daily limits, and Razorpay payments
- tracks XP, streaks and progress

Built with Express 4, TypeScript, MongoDB (Mongoose) and Redis.

<p>
  <img src="docs/screenshots/mobile-chat.jpg" width="230" alt="Chat screen in the Lingo app" />
  &nbsp;
  <img src="docs/screenshots/mobile-voice.jpg" width="230" alt="Voice settings in the Lingo app" />
</p>

<img src="docs/screenshots/desktop-chat.jpg" alt="Desktop chat with grammar corrections" />

> These screenshots come from the Lingo app, which uses this API. They use a demo account. The client README has more of them.

---

## Contents

- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [API reference](#api-reference)
- [Chat streaming](#chat-streaming)
- [Voice (text-to-speech)](#voice-text-to-speech)
- [Plans and limits](#plans-and-limits)
- [Rate limits](#rate-limits)
- [Background jobs](#background-jobs)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)

---

## Architecture

```text
                    ┌───────────────────────────── Lingo-server ─────────────────────────────┐
 Lingo app ──HTTPS──▶  Express routes ── auth (JWT cookie) ── rate limits ── plan limits      │
 (Next.js PWA)      │        │                                                               │
                    │        ├── conversations ──▶ Gemini (streamed)     ──▶ MongoDB          │
                    │        ├── tts ───────────▶ voice catalog and voice settings            │
                    │        ├── payments ──────▶ Razorpay                                    │
                    │        └── auth, users ───▶ Redis (user cache, OTPs, usage counters)    │
                    │  node-cron: Word of the Day · hourly guest cleanup                      │
                    └─────────────────────────────────────────────────────────────────────────┘
```

| Part               | Technology                                                      |
| ------------------ | --------------------------------------------------------------- |
| Web server         | Express 4 with CORS, cookie-parser and express-rate-limit       |
| Language           | TypeScript 5, run with ts-node and nodemon in development       |
| Database           | MongoDB with Mongoose 7                                         |
| Cache and counters | Redis 5 client (users cached for 10 minutes, OTPs, daily usage) |
| AI                 | Google Gemini through `@google/genai`, with fallback models     |
| Voice              | Voice ids chosen here; speech is made on the learner's device   |
| Payments           | Razorpay orders, signature check and webhook                    |
| Email              | Resend (password reset codes, support messages)                 |
| Jobs               | node-cron                                                       |

---

## Getting started

### Prerequisites

- **Node.js 20 or newer**
- **MongoDB** 6 or newer, local or Atlas
- **Redis** 6 or newer, local or hosted
- A **Gemini API key** from Google AI Studio

On macOS with Homebrew:

```bash
brew tap mongodb/brew
brew install mongodb-community redis
brew services start mongodb-community
brew services start redis
```

### Setup

```bash
git clone git@github.com:aman123k/Lingo-server.git
cd Lingo-server
npm install
cp .env.example .env
```

Fill in `.env`. At minimum you need `TOKEN_KEY`, `DATABASE_URL`, `GEMINI_API_KEY` and Redis. You can make a strong `TOKEN_KEY` with:

```bash
openssl rand -base64 48
```

Load the catalog data and start the server:

```bash
npm run db:sync     # imports travel scenarios from src/data/seed
npm run dev         # http://localhost:8080
```

Check it is running:

```bash
curl http://localhost:8080/status
```

---

## Environment variables

| Variable                                 |      Required      | Default                                                        | Description                                                                               |
| ---------------------------------------- | :----------------: | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `PORT`                                   |                    | `8080`                                                         | Port to listen on                                                                         |
| `REQUEST_URL`                            |        Yes         |                                                                | The app's URL, e.g. `http://localhost:3000`. Used for CORS                                |
| `NODE_ENV`                               |                    |                                                                | `production` turns on secure cookies, cron jobs                                           |
| `TOKEN_KEY`                              |        Yes         |                                                                | Secret for signing login tokens. **At least 32 characters**, or the server will not start |
| `DATABASE_URL`                           |        Yes         |                                                                | MongoDB connection string                                                                 |
| `GEMINI_API_KEY`                         |        Yes         |                                                                | Google Gemini API key                                                                     |
| `GEMINI_CHAT_MODELS`                     |                    | `gemini-3.5-flash-lite,gemini-3.6-flash,gemini-3.8-flash`      | Models tried in order for conversations                                                   |
| `GEMINI_UTILITY_MODELS`                  |                    | `gemini-3.5-flash-lite,gemini-3.6-flash,gemini-3.1-flash-lite` | Models for feedback, translation, hints and similar                                       |
| `REDIS_URL`                              |       One of       |                                                                | Full Redis URL, e.g. `redis://localhost:6379`                                             |
| `REDIS_HOST`, `REDIS_PORT`               |     these two      | `14951` (port)                                                 | Use instead of `REDIS_URL`                                                                |
| `REDIS_USERNAME`, `REDIS_PASSWORD`       |                    |                                                                | Redis credentials                                                                         |
| `REDIS_TLS`                              |                    | `false`                                                        | `true` to connect over TLS                                                                |
| `GOOGLE_CLIENT_ID`                       | For Google sign-in |                                                                | Google OAuth client ID                                                                    |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_KEY`  | For GitHub sign-in |                                                                | GitHub OAuth app ID and secret                                                            |
| `RESEND_API_KEY`                         |     For email      |                                                                | Resend API key                                                                            |
| `SENDER_EMAIL`                           |     For email      |                                                                | "From" address for emails                                                                 |
| `SUPPORT_EMAIL`                          |    For support     |                                                                | Where support messages are sent                                                           |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` |    For payments    |                                                                | Razorpay API keys                                                                         |
| `RAZORPAY_WEBHOOK_SECRET`                |    For payments    |                                                                | Secret for checking webhook signatures                                                    |
| `CRON_ENABLED`                           |                    | on in production                                               | Turn scheduled jobs on or off                                                             |
| `GUEST_DAILY_CHAT_LIMIT`                 |                    | `5`                                                            | Chat messages a guest gets per day                                                        |
| `GUEST_HOURLY_CAP`                       |                    | `500`                                                          | Most guest accounts that can be created per hour                                          |
| `TTS_SPEED`                              |                    | `1.0`                                                          | Default speaking speed                                                                    |

Never commit `.env`. Only `.env.example` belongs in git.

---

## Scripts

| Command                   | What it does                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------- |
| `npm run dev`             | Start with nodemon; restarts when files change. Type `rs` to restart by hand          |
| `npm run build`           | Compile TypeScript to `build/`                                                        |
| `npm start`               | Run the compiled server                                                               |
| `npm run db:sync`         | Upsert all 4 seed collections, drop legacy `name_1` index, and sync character indexes |
| `npm run assign-voices`   | Give every character, roleplay, debate and travel scenario a voice                    |
| `npm run audit-voices`    | Report items whose voice doesn't match the character's gender                         |
| `npm run formatter`       | Format code with Prettier                                                             |
| `npm run formatter:check` | Check formatting                                                                      |

`npx ts-node scripts/listRoutes.ts` prints every registered route.

---

## API reference

All routes except `/status` start with `/api`. 🔒 means the route needs the login cookie (`Lingo`); guests get one too. 👤 means guests are refused and must create an account first. Request and response bodies are JSON unless noted.

### Authentication

| Method | Path                     | Description                                           |
| ------ | ------------------------ | ----------------------------------------------------- |
| POST   | `/register`              | Create an account with name, email and password       |
| POST   | `/login`                 | Sign in with email and password                       |
| POST   | `/googleAuth`            | Sign in with Google                                   |
| POST   | `/githubAuth`            | Sign in with GitHub                                   |
| POST   | `/auth/guest`            | Start a guest session                                 |
| POST   | `/auth/guest/upgrade` 🔒 | Turn a guest into a full account and keep their chats |
| POST   | `/forgot-password`       | Email a reset code                                    |
| POST   | `/verify-otp`            | Check the code and set a new password                 |
| POST   | `/logoutUser` 🔒         | Sign out on all devices                               |

### User

| Method | Path                    | Description                                                  |
| ------ | ----------------------- | ------------------------------------------------------------ |
| GET    | `/userInformation` 🔒   | Profile, plan, streak and XP                                 |
| POST   | `/survey` 🔒            | Save onboarding answers (level, goal, translation language…) |
| POST   | `/updateUserInfo` 🔒 👤 | Update profile                                               |
| PATCH  | `/user/voice` 🔒 👤     | Save tutor voice and speed (paid plans)                      |
| PATCH  | `/user/timezone` 🔒     | Save time zone, used for streaks and daily limits            |
| GET    | `/exportData` 🔒 👤     | Download the profile and chat history                        |
| DELETE | `/deleteUser` 🔒 👤     | Delete the account and its data                              |
| POST   | `/addSupport` 🔒 👤     | Send a support message                                       |

### Conversations

Every chat route takes `{ "message": "…", "chatSessionId": "…", "speak": true }`. Add `?stream=1` to get the reply as server-sent events (see [Chat streaming](#chat-streaming)).

| Method | Path                                | Description                                                                        |
| ------ | ----------------------------------- | ---------------------------------------------------------------------------------- |
| POST   | `/chatService` 🔒                   | Chat with Jennifer                                                                 |
| POST   | `/characterService?characterId=` 🔒 | Talk with a character                                                              |
| POST   | `/debateService?debateId=` 🔒       | Debate a topic                                                                     |
| POST   | `/roleplayService?roleplayId=` 🔒   | Roleplay a situation                                                               |
| POST   | `/travelsService?travelId=` 🔒      | Travel scenario                                                                    |
| POST   | `/learningModeService?mode=` 🔒     | `business`, `negotiation`, `presentation`, `vocab` or `story`                      |
| GET    | `/chatHistory` 🔒                   | Messages, 30 at a time, newest last. Takes `before`, `sessionId` and the mode's id |
| GET    | `/chatSessions` 🔒                  | Past sessions for a mode                                                           |
| DELETE | `/clearChat` 🔒                     | Delete a chat                                                                      |

### Learning tools

| Method | Path               | Description                                        |
| ------ | ------------------ | -------------------------------------------------- |
| POST   | `/get-feedback` 🔒 | Grammar check: corrected sentence and explanation  |
| POST   | `/translate` 🔒    | Translate a message into the user's language       |
| POST   | `/rephrase` 🔒     | Natural, casual and formal versions of a sentence  |
| POST   | `/hints` 🔒        | Suggested replies                                  |
| GET    | `/word-of-day` 🔒  | Today's word with meaning, example and translation |

### Voice

| Method | Path         | Description                     |
| ------ | ------------ | ------------------------------- |
| GET    | `/voices` 🔒 | Voices the user can choose from |

### Catalog

| Method | Path               | Description         |
| ------ | ------------------ | ------------------- |
| GET    | `/allCharacter` 🔒 | Characters          |
| GET    | `/allDebates` 🔒   | Debate topics       |
| GET    | `/allRoleplays` 🔒 | Roleplay situations |
| GET    | `/allTravels` 🔒   | Travel scenarios    |

### Progress

| Method | Path                               | Description                                                   |
| ------ | ---------------------------------- | ------------------------------------------------------------- |
| GET    | `/progress/xp` 🔒                  | XP total, today's XP, daily goal, streak, last 7 days         |
| GET    | `/userProgress?timezoneOffset=` 🔒 | Messages, accuracy, activity by mode and day, recent mistakes |

### Payments

| Method | Path                    | Description                                                                                          |
| ------ | ----------------------- | ---------------------------------------------------------------------------------------------------- |
| POST   | `/payment/order` 🔒 👤  | Create a Razorpay order for `gold` or `platinum`. The price comes from the server                    |
| POST   | `/payment/verify` 🔒 👤 | Check the payment signature and activate the plan                                                    |
| POST   | `/payment/webhook`      | Razorpay webhook. Reads the raw body to check the signature, so it is mounted before the JSON parser |

### Health

| Method | Path                         | Description                       |
| ------ | ---------------------------- | --------------------------------- |
| GET    | `/status` (no `/api` prefix) | Returns 200 when the server is up |

---

## Chat streaming

With `?stream=1` the response is `text/event-stream`:

```text
event: token
data: {"t":"That sounds "}

event: token
data: {"t":"fun! Who was playing?"}

event: done
data: {"status":true,"reply":{"_id":"…","content":"That sounds fun! Who was playing?","voice":"af_heart", …},"usage":{…}}
```

If Gemini fails, you get `event: error` with a message. Each model in the chain is tried in turn before giving up.

Messages can be up to 1,000 characters.

---

## Voice (text-to-speech)

The server makes no audio. Each AI reply is sent with a `voice` id and a `voiceKey` (`<voice>-<speed>`), and the app reads the text aloud with the closest voice built into the learner's device. This keeps the server small enough for a 512 MB instance.

The ids come from the Kokoro voice catalog in `src/modules/tts/voices.ts`. The first letter is the accent (`a` US, `b` UK) and the second is the gender (`f`, `m`).

**Voices.** Every character, roleplay, debate and travel scenario has its own voice, matched to the character's gender (`npm run assign-voices`). Paid users can pick Jennifer's voice and speed, while persona modes (`character`, `roleplay`, `debate`, `interview`, `negotiation` for David, and `presentation` for Sophia) keep their character-appropriate voice so a custom `tutorVoice` cannot mismatch a persona's gender.

When server-side Kokoro synthesis is used (`src/modules/tts/kokoroWorker.ts`), `TTS_DTYPE` now defaults to `q8` (~90 MB RAM/disk) instead of `fp32` (~330 MB) so the server stays within 512 MB instances. Set `TTS_DTYPE=fp32` locally for faster CPU synthesis, or `TTS_WARMUP=false` to skip loading the model at startup.

**Mock Job Interview.** `/api/interview/start` and `/api/interview/chat` accept either the 5 preset roles or any custom role (2–60 characters) and a configurable `totalQuestions` count (5–15, default **10**; legacy `Role · Seniority` topics continue to work as 6-question interviews). Prompts follow a natural conversational flow—reacting to the candidate's answer and pacing from warm-up to closing question without announcing `"Question X of Y"`.

**Travel Survival welcome messages.** Intros in `src/shared/templates/welcome.template.ts` omit the `"Jennifer: "` speaker prefix so messages display and read aloud naturally.

---

## Plans and limits

Defined in `src/shared/plans.ts`. An expired plan counts as Free.

| Plan     | Price  | Length                     |
| -------- | ------ | -------------------------- |
| Guest    | —      | Expires; cleaned up hourly |
| Free     | ₹0     | —                          |
| Gold     | ₹799   | 30 days                    |
| Platinum | ₹5,999 | 365 days                   |

**Messages per day by mode**

| Mode                                                             | Guest | Free |   Gold    | Platinum  |
| ---------------------------------------------------------------- | :---: | :--: | :-------: | :-------: |
| Chat                                                             |   5   |  10  | Unlimited | Unlimited |
| Characters, debates, roleplays                                   |   —   |  —   | Unlimited | Unlimited |
| Business, negotiation, presentation, vocab, story, travel (each) |   —   |  —   |    20     | Unlimited |

**Tools per day**

| Tool     | Guest | Free | Gold | Platinum  |
| -------- | :---: | :--: | :--: | :-------: |
| Rephrase |   2   |  5   |  30  | Unlimited |
| Hints    |   2   |  5   |  30  | Unlimited |

`FEATURE_LIMITS` also lists vocabLookup, sessionSummary, debateScorecard, customCharacters, interview and pronunciation. These are priced but don't have routes yet.

Daily counts are kept in Redis under `usage:<feature>:<userId>:<date>`, using the user's time zone.

---

## Rate limits

Per IP address, on top of the plan limits:

| Limiter   | Routes                                               | Limit             |
| --------- | ---------------------------------------------------- | ----------------- |
| auth      | register, login, Google, GitHub, guest upgrade       | 20 per 15 minutes |
| guest     | create guest                                         | 3 per hour        |
| otp       | forgot-password                                      | 3 per hour        |
| verifyOtp | verify-otp                                           | 10 per 15 minutes |
| chat      | all conversation routes                              | 15 per minute     |
| assist    | feedback, translate, rephrase, hints, voice settings | 30 per minute     |
| support   | support messages                                     | 5 per hour        |
| export    | data export                                          | 3 per hour        |

---

## Background jobs

Run when `CRON_ENABLED` is on (the default in production):

| Job             | When                         | What                                           |
| --------------- | ---------------------------- | ---------------------------------------------- |
| Word of the Day | 00:05 Asia/Kolkata           | Makes tomorrow's word                          |
| Guest cleanup   | At start-up, then every hour | Deletes expired guest accounts and their chats |

---

## Project structure

```text
Lingo-server/
├── docs/                   # STRUCTURE.md and README screenshots
├── scripts/                # syncData, assignVoices, auditVoices, listRoutes
└── src/
    ├── index.ts            # Express setup, middleware, start-up, graceful shutdown
    ├── ai/
    │   ├── genaiClient.ts  # Gemini client with model fallback
    │   └── prompts/        # One prompt builder per mode
    ├── config/             # MongoDB and Redis connections
    ├── data/seed/          # Characters, debates, roleplays, travels (JSON)
    ├── middleware/         # Auth, guest blocking, rate limits
    ├── modules/
    │   ├── auth/           # Login, register, OAuth, guest, JWT, password reset
    │   ├── characters/     # Model, list, chat
    │   ├── conversations/  # Shared chat engine, history, hints, rephrase, sessions
    │   ├── debates/        # Model, list, chat
    │   ├── feedback/       # Grammar feedback
    │   ├── payments/       # Razorpay
    │   ├── progress/       # XP, streaks, progress stats
    │   ├── roleplays/      # Model, list, chat
    │   ├── support/        # Support messages
    │   ├── translate/      # Translation
    │   ├── travels/        # Model, list, chat
    │   ├── tts/            # Voice catalog, voice settings
    │   ├── users/          # User model, Redis cache, profile, export
    │   └── word-of-day/    # Word of the Day
    ├── routes/index.ts     # Every route in one place
    ├── shared/             # Plans and limits, cron, guest cleanup, validation, templates
    └── types/              # Express and shared types
```

See [docs/STRUCTURE.md](docs/STRUCTURE.md) for naming rules and where new code goes.

---

## Deployment

1. `npm ci && npm run build`, then `npm start` (or `node build/index.js`).
2. Set `NODE_ENV=production`. This makes cookies `Secure` and `SameSite=None` and turns on cron jobs.
3. Set `REQUEST_URL` to the app's HTTPS URL exactly, with no trailing slash.
4. Point the Razorpay webhook at `https://<your-server>/api/payment/webhook` and set `RAZORPAY_WEBHOOK_SECRET`.
5. Run one server process. Guest cleanup and cron jobs would run once per process if you ran several.

---

## Troubleshooting

| Problem                                           | Fix                                                                                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `MongooseServerSelectionError … 127.0.0.1:27017`  | MongoDB isn't running. Start it (`brew services start mongodb-community`), then type `rs` in the nodemon terminal                    |
| Server exits saying `TOKEN_KEY must be set`       | Set `TOKEN_KEY` to a random string of 32+ characters                                                                                 |
| The app can't log in (CORS error)                 | `REQUEST_URL` must match the app's URL exactly                                                                                       |
| A paid user still sees locked modes               | Check `subscriptionExpiresAt`. If you changed the plan in the database by hand, delete the Redis key `user:<id>`, or wait 10 minutes |
| New characters, debates or roleplays don't appear | `db:sync` only imports travel scenarios today; add other items to the database directly                                              |

---

## Related

- [Lingo](https://github.com/aman123k/Lingo): the Next.js app and PWA.
