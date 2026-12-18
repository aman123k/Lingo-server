# Lingo Server Project Structure

## 1. Folder Tree

```text
Lingo-server/
├── docs/                       # Architecture and structure documentation
├── scripts/                    # CLI maintenance scripts (syncData, assignVoices, auditVoices, listRoutes)
└── src/
    ├── index.ts                # Express bootstrap, middleware, graceful shutdown
    ├── ai/                     # Gemini client and system prompts
    │   └── prompts/            # Per-mode prompt builders (<mode>.prompt.ts)
    ├── config/                 # Database (db.ts) and Redis (redis.ts) connections
    ├── data/
    │   └── seed/               # Static seed JSON files (characters, debates, roleplays, travels)
    ├── middleware/             # Express middleware (auth, blockGuests, rateLimit)
    ├── modules/                # Feature-grouped API modules
    │   ├── auth/               # Login, register, OAuth, guest, session, JWT, password-reset/
    │   ├── characters/         # Character models, listing, chat
    │   ├── conversations/      # Core chat, learning modes, history, hints, rephrase, sessions
    │   ├── debates/            # Debate models, listing, chat
    │   ├── feedback/           # Grammar feedback controller
    │   ├── payments/           # Razorpay order, verify, webhook
    │   ├── progress/           # Progress stats, XP service, XP events
    │   ├── roleplays/          # Roleplay models, listing, chat
    │   ├── support/            # Contact/support model, template, controller
    │   ├── translate/          # Message translation controller
    │   ├── travels/            # Travel models, listing, chat
    │   ├── tts/                # Kokoro TTS service, worker, voice catalog & preferences
    │   ├── users/              # User model, Redis cache, profile, survey, timezone, export
    │   └── word-of-day/        # Word of the day model & controller
    ├── routes/                 # Central Express router (index.ts)
    ├── shared/                 # Cross-module utilities (plans, validate, cron, guestCleanup, constants, templates)
    └── types/                  # Global Express & shared TypeScript declarations
```

## 2. Naming Conventions

- **Server files**: `camelCase` + role suffix:
  - `<name>.controller.ts`
  - `<name>.service.ts`
  - `<name>.model.ts`
  - `<name>.routes.ts`
  - `<name>.middleware.ts`
  - `<name>.template.ts`
  - `<name>.prompt.ts`
  - `<name>.types.ts`
- **Folders**: lowercase `kebab-case`.
- **Seed data files**: `kebab-case.json` in `src/data/seed/`.
- **Imports**: Always use relative imports (`../...`) in `src/` — `tsc` compiles directly to `build/` without path-alias rewriting.

## 3. Where do I put a new …?

- **API module**: `src/modules/<feature>/` (controllers, models, services) and mount its routes in `src/routes/index.ts`.
- **Mongoose model**: `src/modules/<feature>/<name>.model.ts`.
- **AI prompt**: `src/ai/prompts/<mode>.prompt.ts`.
- **Middleware**: `src/middleware/<name>.middleware.ts`.
- **Shared utility / constant / email template**: `src/shared/`.
- **Maintenance / seed script**: `scripts/<name>.ts`.

## 4. Old Path → New Path Map

| Old Path                                          | New Path                                                  |
| ------------------------------------------------- | --------------------------------------------------------- |
| `src/db/sync.ts`                                  | `scripts/syncData.ts`                                     |
| `src/lib/ai/genaiClient.ts`                       | `src/ai/genaiClient.ts`                                   |
| `src/lib/prompts/businessPrompt.ts`               | `src/ai/prompts/business.prompt.ts`                       |
| `src/lib/prompts/characterPrompt.ts`              | `src/ai/prompts/character.prompt.ts`                      |
| `src/lib/prompts/generatePrompt.ts`               | `src/ai/prompts/chat.prompt.ts`                           |
| `src/lib/prompts/debatePrompt.ts`                 | `src/ai/prompts/debate.prompt.ts`                         |
| `src/lib/prompts/feedbackPrompt.ts`               | `src/ai/prompts/feedback.prompt.ts`                       |
| `src/lib/prompts/roleplayPrompt.ts`               | `src/ai/prompts/roleplay.prompt.ts`                       |
| `src/lib/prompts/storyPrompt.ts`                  | `src/ai/prompts/story.prompt.ts`                          |
| `src/lib/prompts/generateTranslate.ts`            | `src/ai/prompts/translate.prompt.ts`                      |
| `src/lib/prompts/travelPrompt.ts`                 | `src/ai/prompts/travel.prompt.ts`                         |
| `src/lib/prompts/vocabPrompt.ts`                  | `src/ai/prompts/vocab.prompt.ts`                          |
| `src/db/connectDb.ts`                             | `src/config/db.ts`                                        |
| `src/redis/redisClient.ts`                        | `src/config/redis.ts`                                     |
| `src/data/charector.json`                         | `src/data/seed/characters.json`                           |
| `src/data/debates.json`                           | `src/data/seed/debates.json`                              |
| `src/data/roleplays.json`                         | `src/data/seed/roleplays.json`                            |
| `src/data/travels.json`                           | `src/data/seed/travels.json`                              |
| `src/middleware/verifyToken.ts`                   | `src/middleware/auth.middleware.ts`                       |
| `src/middleware/blockGuests.ts`                   | `src/middleware/blockGuests.middleware.ts`                |
| `src/middleware/rateLimiter.ts`                   | `src/middleware/rateLimit.middleware.ts`                  |
| `src/lib/storeCookie.ts`                          | `src/modules/auth/authCookie.ts`                          |
| `src/auth/githubAuth.ts`                          | `src/modules/auth/github.controller.ts`                   |
| `src/auth/googleAuth.ts`                          | `src/modules/auth/google.controller.ts`                   |
| `src/controller/user/guestAuth.ts`                | `src/modules/auth/guest.controller.ts`                    |
| `src/token/jwtToken.ts`                           | `src/modules/auth/jwt.ts`                                 |
| `src/controller/user/loginUser.ts`                | `src/modules/auth/login.controller.ts`                    |
| `src/controller/user/logoutUser.ts`               | `src/modules/auth/logout.controller.ts`                   |
| `src/auth/oauthSignIn.ts`                         | `src/modules/auth/oauthSignIn.service.ts`                 |
| `src/controller/otp/otpTemplate.ts`               | `src/modules/auth/password-reset/otp.template.ts`         |
| `src/lib/otpStore.ts`                             | `src/modules/auth/password-reset/otpStore.service.ts`     |
| `src/controller/otp/sentOtp.ts`                   | `src/modules/auth/password-reset/sendOtp.controller.ts`   |
| `src/controller/otp/verifyOtp.ts`                 | `src/modules/auth/password-reset/verifyOtp.controller.ts` |
| `src/controller/user/registerUser.ts`             | `src/modules/auth/register.controller.ts`                 |
| `src/lib/session.ts`                              | `src/modules/auth/session.service.ts`                     |
| `src/model/characterModel.ts`                     | `src/modules/characters/character.model.ts`               |
| `src/controller/characters/characterService.ts`   | `src/modules/characters/characterChat.controller.ts`      |
| `src/controller/characters/allCharacters.ts`      | `src/modules/characters/listCharacters.controller.ts`     |
| `src/controller/chats/chatService.ts`             | `src/modules/conversations/chat.controller.ts`            |
| `src/lib/chatScope.ts`                            | `src/modules/conversations/chatScope.ts`                  |
| `src/controller/chats/clearChat.ts`               | `src/modules/conversations/clearChat.controller.ts`       |
| `src/model/conversationModel.ts`                  | `src/modules/conversations/conversation.model.ts`         |
| `src/controller/chats/hintsController.ts`         | `src/modules/conversations/hints.controller.ts`           |
| `src/controller/chats/chatHistory.ts`             | `src/modules/conversations/history.controller.ts`         |
| `src/controller/chats/learningModeService.ts`     | `src/modules/conversations/learningMode.controller.ts`    |
| `src/controller/chats/rephraseController.ts`      | `src/modules/conversations/rephrase.controller.ts`        |
| `src/lib/ai/runConversation.ts`                   | `src/modules/conversations/runConversation.service.ts`    |
| `src/controller/chats/getChatSessions.ts`         | `src/modules/conversations/sessions.controller.ts`        |
| `src/model/debateModel.ts`                        | `src/modules/debates/debate.model.ts`                     |
| `src/controller/debates/debatesService.ts`        | `src/modules/debates/debateChat.controller.ts`            |
| `src/controller/debates/allDebates.ts`            | `src/modules/debates/listDebates.controller.ts`           |
| `src/controller/feedback/getFeedback.ts`          | `src/modules/feedback/feedback.controller.ts`             |
| `src/controller/payment/paymentController.ts`     | `src/modules/payments/payment.controller.ts`              |
| `src/controller/progress/getProgress.ts`          | `src/modules/progress/progress.controller.ts`             |
| `src/controller/progress/xpController.ts`         | `src/modules/progress/xp.controller.ts`                   |
| `src/lib/xp.ts`                                   | `src/modules/progress/xp.service.ts`                      |
| `src/model/xpEventModel.ts`                       | `src/modules/progress/xpEvent.model.ts`                   |
| `src/controller/roleplays/allRoleplays.ts`        | `src/modules/roleplays/listRoleplays.controller.ts`       |
| `src/model/roleplayModel.ts`                      | `src/modules/roleplays/roleplay.model.ts`                 |
| `src/controller/roleplays/roleplaysService.ts`    | `src/modules/roleplays/roleplayChat.controller.ts`        |
| `src/controller/support/contact.ts`               | `src/modules/support/contact.controller.ts`               |
| `src/model/contactModel.ts`                       | `src/modules/support/contact.model.ts`                    |
| `src/lib/templates/supportTemplate.ts`            | `src/modules/support/support.template.ts`                 |
| `src/controller/translate/translateLanguage.ts`   | `src/modules/translate/translate.controller.ts`           |
| `src/controller/travels/allTravels.ts`            | `src/modules/travels/listTravels.controller.ts`           |
| `src/model/travelModel.ts`                        | `src/modules/travels/travel.model.ts`                     |
| `src/controller/travels/travelsService.ts`        | `src/modules/travels/travelChat.controller.ts`            |
| `src/lib/tts/kokoro.ts`                           | `src/modules/tts/kokoro.service.ts`                       |
| `src/lib/tts/kokoroWorker.ts`                     | `src/modules/tts/kokoroWorker.ts`                         |
| `src/controller/tts/ttsController.ts`             | `src/modules/tts/tts.controller.ts`                       |
| `src/controller/tts/voiceController.ts`           | `src/modules/tts/voice.controller.ts`                     |
| `src/lib/tts/voices.ts`                           | `src/modules/tts/voices.ts`                               |
| `src/controller/user/deleteUser.ts`               | `src/modules/users/deleteUser.controller.ts`              |
| `src/controller/user/exportData.ts`               | `src/modules/users/exportData.controller.ts`              |
| `src/controller/user/getUser.ts`                  | `src/modules/users/getUser.controller.ts`                 |
| `src/controller/survey/updateSurvey.ts`           | `src/modules/users/survey.controller.ts`                  |
| `src/controller/user/updateTimezone.ts`           | `src/modules/users/updateTimezone.controller.ts`          |
| `src/controller/user/updateUser.ts`               | `src/modules/users/updateUser.controller.ts`              |
| `src/model/userModel.ts`                          | `src/modules/users/user.model.ts`                         |
| `src/lib/userCache.ts`                            | `src/modules/users/userCache.service.ts`                  |
| `src/controller/wordOfDay/wordOfDayController.ts` | `src/modules/word-of-day/wordOfDay.controller.ts`         |
| `src/model/wordOfDayModel.ts`                     | `src/modules/word-of-day/wordOfDay.model.ts`              |
| `src/router/web.ts`                               | `src/routes/index.ts`                                     |
| `src/constants/messages.ts`                       | `src/shared/constants/messages.ts`                        |
| `src/lib/cron.ts`                                 | `src/shared/cron.ts`                                      |
| `src/lib/guestCleanup.ts`                         | `src/shared/guestCleanup.ts`                              |
| `src/lib/plans.ts`                                | `src/shared/plans.ts`                                     |
| `src/lib/templates/welcomeTemplate.ts`            | `src/shared/templates/welcome.template.ts`                |
| `src/lib/validate.ts`                             | `src/shared/validate.ts`                                  |
| `src/interface/interface.ts`                      | `src/types/interface.ts`                                  |
