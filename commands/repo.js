'use strict';

async function repoCommand(session, from, msg, botData = {}) {
    const sock = session.sock;

    const caption =
`📦 *KING👑-BOT — Repo Info*\n` +
`╭──────────────\n` +
`│ 🤖 Bot: KING👑-BOT\n` +
`│ 🔌 Framework: Baileys (WhatsApp Web)\n` +
`│ 💬 Pairing: Telegram Multi-Device\n` +
`│ ⚡ Prefix: .\n` +
`│ 📝 Version: V3\n` +
`│ 👑 Owner: KING👑-BOT\n` +
`╰──────────────\n` +
`\nFeatures:\n` +
`• Media downloader (YouTube, Song, Video)\n` +
`• Anti-delete, Anti-link, Anti-call\n` +
`• Auto reacts, Welcome, View-once unlock\n` +
`• Set message pic/video\n` +
`• Anti-readmore auto-sender\n` +
`• Poll, Button, List, Album\n` +
`\n_Type .menu for all commands._`;

    try {
        if (process.env.ALIVE_IMG) {
            await session.safeSendMessage(from, {
                image: { url: process.env.ALIVE_IMG },
                caption
            }, { quoted: msg });
        } else {
            await session.safeSendMessage(from, { text: caption }, { quoted: msg });
        }
    } catch (e) {
        await session.safeSendMessage(from, { text: caption }, { quoted: msg }).catch(() => {});
    }
}

module.exports = repoCommand;
