'use strict';

const settings = require('../settings');

async function pingCommand(session, from, msg, botData = {}) {
    const sock = session.sock;
    const start = Date.now();

    try {
        await session.safeSendMessage(from, { react: { text: '⏳', key: msg.key } });
    } catch (e) {}

    const ping = Date.now() - start;
    const uptime = process.uptime();

    const caption =
`🏓 *Pong!*\n` +
`╭──────────────\n` +
`│ ⚡ Ping: ${ping}ms\n` +
`│ 🤖 Bot: ${process.env.BOT_NAME || settings.botName || 'KING👑-BOT'}\`\n` +
`│ ⏱ Uptime: ${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m ${Math.floor(uptime % 60)}s\n` +
`╰──────────────`;

    try {
        await session.safeSendMessage(from, { text: caption }, { quoted: msg });
    } catch (e) {}
}

module.exports = pingCommand;
