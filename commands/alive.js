'use strict';

const os = require('os');
const settings = require('../settings');

function formatUptime(seconds) {
    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    return `${hours}h ${minutes}m ${secs}s`;
}

function getDateTime() {
    try {
        return new Intl.DateTimeFormat('en-GB', {
            timeZone: process.env.TIMEZONE || 'Africa/Nairobi',
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        }).format(new Date());
    } catch {
        return new Date().toLocaleString();
    }
}

async function aliveCommand(session, from, msg, botData = {}) {
    const start = process.hrtime.bigint();
    const totalRam = (os.totalmem() / 1073741824).toFixed(2);
    const usedRam = ((os.totalmem() - os.freemem()) / 1073741824).toFixed(2);
    const ping = (Number(process.hrtime.bigint() - start) / 1e6).toFixed(1);
    const botName = process.env.BOT_NAME || settings.botName || 'KING👑-BOT';
    const owner = process.env.OWNER_NUMBER || settings.ownerNumber || 'Unknown';
    const mode = botData.isPublic ? 'PUBLIC' : 'PRIVATE';
    const prefix = process.env.PREFIX || '.';
    const imageUrl = process.env.ALIVE_IMG;
    const dateTime = getDateTime();

    const caption =
`⚡  *${botName}* — is Alive!\n` +
`╭──────────────────\n` +
`│ 🤖  *Bot:*      ${botName}\n` +
`│ 👑  *Owner:*    +${owner}\n` +
`│ ⏱️  *Uptime:*   ${formatUptime(process.uptime())}\n` +
`│ ⚡  *Speed:*    ${ping} ms\n` +
`│ 💾  *RAM:*      ${usedRam} / ${totalRam} GB\n` +
`│ ${mode === 'PUBLIC' ? '🟢' : '🔒'}  *Mode:*     ${mode}\n` +
`│ 🔑  *Prefix:*   ${prefix}\n` +
`│ 📅  *Date:*     ${dateTime}\n` +
`╰──────────────────\n` +
`❝ System online. All functions nominal. ❞`;

    try {
        if (imageUrl) {
            await session.safeSendMessage(from, {
                image: { url: imageUrl },
                caption
            }, { quoted: msg });
        } else {
            await session.safeSendMessage(from, { text: caption }, { quoted: msg });
        }
    } catch (error) {
        await session.safeSendMessage(from, { text: caption }, { quoted: msg }).catch(() => {});
    }
}

module.exports = aliveCommand;
