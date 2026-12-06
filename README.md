# Chatme

Random one-to-one text chat with accounts, profiles, settings, reports and an admin panel.

## Pages

| Address | Page |
|---|---|
| `/` | Home |
| `/chat` | Chat |
| `/login`, `/signup` | Accounts |
| `/friends` | Friend requests, friend list and private messages (needs login) |
| `/profile` | Profile (needs login) |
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
