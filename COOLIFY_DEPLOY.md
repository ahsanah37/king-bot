# Coolify Deployment Guide — KING👑-BOT

This repo now contains the files needed to deploy your WhatsApp automation bot on **Coolify**:

| File | Purpose |
|------|---------|
| `Dockerfile` | Builds the bot image (Node 18 + ffmpeg + sharp deps) |
| `docker-compose.yml` | Service definition with volume mounts |
| `.env.example` | Copy to `.env` and fill your secrets |

---

## Step 1: Push code to GitHub

Coolify deploys from a git repo, so push your code:

```bash
git init
git add .
git commit -m "Prepare bot for Coolify deployment"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

> ⚠️ Do **not** commit `.env` — it contains your Telegram token. Add `.env` to `.gitignore`.

---

## Step 2: Create `.env` (do not commit)

Copy the example and fill in real values:

```bash
cp .env.example .env
```

Edit `.env` and set at minimum:
- `TELEGRAM_TOKEN` — from @BotFather
- `OWNER_NUMBER` — your WhatsApp number in international format (e.g. `923001234567`)
- `OPENAI_API_KEY` — if you use AI features
- `PORT` — optional (bot doesn't expose HTTP by default)

---

## Step 3: Add to Coolify

1. Open your Coolify dashboard.
2. Create a new **Resource → Docker Compose Deployment**.
3. Connect your GitHub repository.
4. Select the `docker-compose.yml` in the root.
5. **Environment Variables**: Add all variables from `.env` manually in Coolify's env editor (or let Coolify read them if you attach the file — recommended: paste them in the UI so secrets aren't in git).
6. **Persistent Volumes** (important): Coolify maps `./sessions` and `./data` automatically from `docker-compose.yml`. These persist WhatsApp auth and bot data across redeploys.

---

## Step 4: Deploy

Click **Deploy**. Coolify will:
1. Build the image from `Dockerfile`.
2. Start `node index.js`.
3. Restart automatically if it crashes (`restart: unless-stopped`).

---

## Step 5: Link WhatsApp

After deploy, the bot starts unregistered. Use Telegram:

1. Message your Telegram bot and send your phone number (e.g. `923001234567`).
2. You'll receive a pairing code.
3. Open WhatsApp → **Linked Devices** → **Link a Device** → scan/enter the code.
4. Once connected, WhatsApp replies `KING👑-BOT IS ONLINE ✅`.
5. Now `.menu` and all other commands will work.

---

## Notes

- **WhatsApp sessions** are stored in `./sessions/` — don't delete them or you'll need to re-pair.
- **One instance only**: Coolify runs one container; don't run the bot elsewhere at the same time or WhatsApp will give `428/440` conflict errors.
- **Logs**: View in Coolify → Logs tab.
- **No HTTP server needed**: The bot currently only runs Telegram polling + WhatsApp socket; it doesn't listen on `PORT`. If you later add a web dashboard, expose `20664` in `docker-compose.yml`.
