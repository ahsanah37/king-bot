# OLD-STUDIO MD V3

Professional Multi-Device WhatsApp Bot powered by Baileys + Telegram Pairing.

## New Features (V3)

### 1. `.setmsgpic`
Set a custom Photo or Video that will be **automatically attached** with every text reply from the bot (WhatsApp new media-message style).

**Usage:**
- Reply to any photo/video with `.setmsgpic`
- Or send photo/video with caption `.setmsgpic`
- `.setmsgpic off` → Remove the media

### 2. `.antireadmore [group-invite-link]`
Bot joins the group and whenever someone sends a **long message**, bot automatically re-posts the **full message** so the "Read more" button never appears.

**Usage:**
```
.antireadmore https://chat.whatsapp.com/XXXXXXXX
.antireadmore list
.antireadmore off   (use inside the group)
```

## All Commands

### Owner Only
| Command | Description |
|---------|-------------|
| `.public` / `.private` | Toggle bot mode |
| `.antidelete on/off` | Anti delete messages |
| `.status on/off` | Auto status features |
| `.anticall on/off` | Reject incoming calls |
| `.autoreacts on/off` | Auto react to messages |
| `.setmsgpic` | Set message picture/video |
| `.antireadmore` | Enable anti-readmore on group |
| `.welcome on/off` | Welcome new members |
| `.antilink on/off/kick` | Anti link protection |
| `.kick` | Kick user (reply) |

### Public Commands
| Command | Description |
|---------|-------------|
| `.menu` | Show menu |
| `.song [name]` | Download song |
| `.video [name]` | Download video |
| `.ytmp3 [url]` | YouTube to MP3 |
| `.ytmp4 [url]` | YouTube to MP4 |
| `.vv` | View once unlock (reply) |
| `.dp` | Get profile picture |

## Installation

```bash
# Install dependencies
pnpm install
# or
npm install

# Start bot
npm start
```

## Setup

1. Open Telegram and search your bot
2. Send `/start`
3. Send your WhatsApp number (e.g. `923001234567`)
4. Enter the pairing code in WhatsApp → Linked Devices
5. Bot is ready!

## Important

- Set your real owner number in `.env` → `OWNER_NUMBER=923xxxxxxxxx`
- Bot sessions are saved in `sessions/` folder
- Media for `.setmsgpic` is stored in `tmp/msgpic/`
- Data is saved in `data/bot_data.json`

## Powered by OLD-STUDIO
