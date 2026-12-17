'use strict';

const settings = require('../settings');

async function setprefixCommand(session, from, msg, botData = {}, userId, args) {
    const sock = session.sock;

    // Only owner
    const isOwner = require('../lib/isOwner');
    const sender = msg.key.participant || msg.key.remoteJid;
    if (!isOwner(sender) && !msg.key.fromMe) {
        return await session.safeSendMessage(from, { text: '❌ Only *Owner* can change prefix.' }, { quoted: msg });
    }

    const newPrefix = (args[0] || '').trim();
    if (!newPrefix) {
        return await session.safeSendMessage(from, {
            text: `⚙️ *Current Prefix:* ${process.env.PREFIX || settings.prefix || '.'}\n\nUsage: .setprefix <new prefix>\nExample: .setprefix !`
        }, { quoted: msg });
    }

    if (newPrefix.length > 2) {
        return await session.safeSendMessage(from, { text: '❌ Prefix maximum 2 characters ka ho sakta hai.' }, { quoted: msg });
    }

    // Update env at runtime (in-memory only)
    process.env.PREFIX = newPrefix;
    settings.prefix = newPrefix;

    await session.safeSendMessage(from, {
        text: `✅ *Prefix changed to:* ${newPrefix}\n\nAb commands is tarah chalenge: ${newPrefix}menu, ${newPrefix}alive`
    }, { quoted: msg });
}

module.exports = setprefixCommand;
