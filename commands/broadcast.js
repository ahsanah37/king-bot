'use strict';

async function broadcastCommand(session, from, msg, botData = {}, userId, args) {
    const sock = session.sock;

    // Only owner
    const isOwner = require('../lib/isOwner');
    const sender = msg.key.participant || msg.key.remoteJid;
    if (!isOwner(sender) && !msg.key.fromMe) {
        return await session.safeSendMessage(from, { text: '❌ Only *Owner* can broadcast.' }, { quoted: msg });
    }

    const body = (msg.message?.conversation || msg.message?.extendedTextMessage?.text || '').trim();
    const text = body.split(/ +/).slice(1).join(' ').trim();

    if (!text) {
        return await session.safeSendMessage(from, {
            text: '📢 *Broadcast*\n\nUsage: .broadcast <message>\nExample: .broadcast Hello everyone!\n\n_Bot sabhi chats mein yeh message bhejeka._'
        }, { quoted: msg });
    }

    let sent = 0, failed = 0;
    const chats = Object.keys(botData.userNames || {});

    await session.safeSendMessage(from, { text: `📢 Broadcast shuru ho raha hai ${chats.length} chats mein...` }, { quoted: msg });

    for (const jid of chats) {
        try {
            await sock.sendMessage(jid, { text }, { quoted: msg });
            sent++;
        } catch (e) {
            failed++;
        }
        // Small delay to avoid rate limiting
        await new Promise(r => setTimeout(r, 500));
    }

    await session.safeSendMessage(from, {
        text: `✅ *Broadcast Complete*\n\nSent: ${sent}\nFailed: ${failed}\nTotal: ${chats.length}`
    }, { quoted: msg });
}

module.exports = broadcastCommand;
