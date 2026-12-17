'use strict';

async function adminlistCommand(session, from, msg, botData = {}) {
    const sock = session.sock;

    if (!from.endsWith('@g.us')) {
        return await session.safeSendMessage(from, { text: '❌ Yeh command sirf groups mein kaam karta hai.' }, { quoted: msg });
    }

    try {
        const metadata = await sock.groupMetadata(from);
        const participants = metadata.participants || [];

        const admins = participants.filter(p => p.admin === 'admin' || p.admin === 'superadmin');
        const owner = participants.find(p => p.admin === 'superadmin');

        let text = `👮 *GROUP ADMINS — ${metadata.subject || 'Group'}\n\n`;
        text += `👑 Group Owner:\n`;
        if (owner) {
            text += `• @${owner.id.split('@')[0]}\n`;
        } else {
            text += `• Not found\n`;
        }
        text += `\n👮 Admins (${admins.length}):\n`;
        if (admins.length === 0) {
            text += `• None\n`;
        } else {
            admins.forEach(p => {
                text += `• @${p.id.split('@')[0]}\n`;
            });
        }
        text += `\n_Powered by KING👑-BOT_`;

        await session.safeSendMessage(from, {
            text,
            mentions: admins.map(p => p.id).concat(owner ? [owner.id] : [])
        }, { quoted: msg });
    } catch (e) {
        console.error('adminlist error:', e.message);
        await session.safeSendMessage(from, { text: `❌ Admin list fetch fail: ${e.message}` }, { quoted: msg });
    }
}

module.exports = adminlistCommand;
