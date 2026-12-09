# Chatme

Random one-to-one text chat with accounts, profiles, settings, reports and an admin panel.

## Pages

| Address | Page |
|---|---|
| `/` | Home |
| `/chat` | Chat |
| `/login`, `/signup` | Accounts |
| `/friends` | Friend requests, friend list and private messages (needs login) |
| `/feed` | Public feed: post, like, comment, save, follow, share (reading is public, writing needs login) |
| `/post/:id` | A single post with its comments |
| `/u/:username` | Public profile with posts, follow and friend buttons (needs login) |
| `/profile` | Profile with 30 selectable shapes and colours (needs login) |
| `/settings` | Settings (needs login) |
| `/admin` | Moderation panel (admin only) |
| `/rules`, `/terms`, `/privacy`, `/about`, `/contact` | Info pages |

## Environment variables

Set these in Render (Environment tab). Do not put real values in GitHub.

| Name | What it is |
|---|---|
| `MONGODB_URI` | Connection string from MongoDB Atlas |
| `JWT_SECRET` | Long random text, 40+ characters |
| `ADMIN_EMAIL` | The email that becomes admin when it signs up |
| `IP_SALT` | Another long random text |

## Run on your own computer (optional)

1. Install Node.js 18 or newer.
2. Copy `.env.example` to `.env` and fill it in.
3. `npm install`
4. `npm start`, then open http://localhost:3000

## Keeping the site lively

- **Topic rooms** on `/chat`: people are matched only inside the same room (Anyone, Music, Movies, Study, Cricket, Gaming, Tech, Books, Anime, Food). The room list lives in `src/sockets.js` (`ROOMS`) and `public/js/chat.js`; keep both in sync.
- **Chatme Bot** (`src/bot.js`): after 10 seconds of searching, the user is offered a chat with a clearly labelled automated bot. It is never shown as a real person and has no Add friend or Report buttons. Edit its replies in `src/bot.js`.
- **Official account and Question of the day** (`src/official.js`): the first start creates a locked `chatme` account (nobody can log in to it) and posts one question a day (Indian time). Edit the `PROMPTS` list to change the questions.
- **Streaks and badges** (`src/streak.js`): a visit streak counted in Indian time, plus badges shown on profiles.
