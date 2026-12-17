const { jidNormalizedUser, delay } = require('@whiskeysockets/baileys');

// Active auto-send jobs:  userId -> { groupJid, message, intervalId, groupName }
const activeJobs = {};

function splitMessage(text, size = 800) {
    const chunks = [];
    let remaining = text;
    while (remaining.length > 0) {
        if (remaining.length <= size) {
            chunks.push(remaining);
            break;
        }
        let splitAt = remaining.lastIndexOf('\n', size);
        if (splitAt < size * 0.4) splitAt = remaining.lastIndexOf(' ', size);
        if (splitAt < size * 0.4) splitAt = size;
        chunks.push(remaining.slice(0, splitAt).trim());
        remaining = remaining.slice(splitAt).trimStart();
    }
    return chunks;
}

async function sendSplitMessage(sock, jid, text) {
    const chunks = splitMessage(text, 800);
    for (let i = 0; i < chunks.length; i++) {
        await sock.sendMessage(jid, { text: chunks[i] });
        if (i < chunks.length - 1) await delay(500);
    }
    return chunks.length;
}

async function antireadmoreCommand(session, from, msg, botData, saveBotData, userId, args) {
    const sock = session.sock;
    const isOwnerCheck = require('../lib/isOwner');
    const sender = msg.key.participant || msg.key.remoteJid;

    // Only owner
    if (!isOwnerCheck(sender) && !msg.key.fromMe) {
        return await sock.sendMessage(from, {
            text: '❌ Only *Owner* can use this command.'
        }, { quoted: msg });
    }

    const input = args.join(' ').trim();

    // ========== HELP ==========
    if (!input || input.toLowerCase() === 'help') {
        return await sock.sendMessage(from, {
            text: '🔓 *ANTI-READMORE AUTO SENDER*\n\n' +
                  'Bot long message ko group me *baar-baar* bhejta rahega.\n' +
                  'Read more *kabhi nahi* aayega (split karke bhejta hai).\n\n' +
                  '*Start:*\n' +
                  '`.antireadmore <group-link> <long message>`\n\n' +
                  '*Stop:*\n' +
                  '`.antireadmore off`  (group me ya yahan se)\n\n' +
                  '*Status:*\n' +
                  '`.antireadmore list`\n\n' +
                  'Example:\n' +
                  '`.antireadmore https://chat.whatsapp.com/XXXX  Yeh lamba message bar bar jayega...`\n\n' +
                  '_Jab tak off nahi karoge, bot message bhejta rahega._'
        }, { quoted: msg });
    }

    // ========== LIST ==========
    if (input.toLowerCase() === 'list') {
        const job = activeJobs[userId];
        if (!job) {
            return await sock.sendMessage(from, {
                text: '❌ Koi active Anti-ReadMore job nahi hai.'
            }, { quoted: msg });
        }
        return await sock.sendMessage(from, {
            text: `🔓 *Active Anti-ReadMore Job*\n\n` +
                  `Group: *${job.groupName || job.groupJid}*\n` +
                  `Message length: *${job.message.length}* chars\n` +
                  `Status: 🟢 Running\n\n` +
                  `_Rokne ke liye: .antireadmore off_`
        }, { quoted: msg });
    }

    // ========== OFF ==========
    if (input.toLowerCase() === 'off') {
        const job = activeJobs[userId];
        if (!job) {
            return await sock.sendMessage(from, {
                text: '❌ Koi active job nahi chal rahi.'
            }, { quoted: msg });
        }

        // Stop the interval
        if (job.intervalId) clearInterval(job.intervalId);
        delete activeJobs[userId];

        return await sock.sendMessage(from, {
            text: `✅ *Anti-ReadMore Stopped!*\n\nGroup: *${job.groupName || job.groupJid}*\nAb message bhejna band ho gaya.`
        }, { quoted: msg });
    }

    // ========== START: .antireadmore <link> <message> ==========
    const linkMatch = input.match(/(?:https?:\/\/)?(?:www\.)?chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/i);

    if (!linkMatch) {
        return await sock.sendMessage(from, {
            text: '❌ Group invite link nahi mila.\n\n*Sahi tarika:*\n`.antireadmore https://chat.whatsapp.com/XXXX  Your long message here...`'
        }, { quoted: msg });
    }

    const inviteCode = linkMatch[1];
    let longMessage = input.replace(linkMatch[0], '').trim();

    // Support reply to a message as the long text
    if (!longMessage || longMessage.length < 5) {
        const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        if (quoted) {
            longMessage = quoted.conversation ||
                          quoted.extendedTextMessage?.text ||
                          quoted.imageMessage?.caption ||
                          quoted.videoMessage?.caption || '';
        }
    }

    if (!longMessage || longMessage.length < 5) {
        return await sock.sendMessage(from, {
            text: '❌ Long message nahi mila.\n\nLink ke baad message likho, ya kisi message pe *reply* karke command chalao.'
        }, { quoted: msg });
    }

    // Stop previous job if any
    if (activeJobs[userId] && activeJobs[userId].intervalId) {
        clearInterval(activeJobs[userId].intervalId);
    }

    try {
        await sock.sendMessage(from, {
            text: '⏳ Group join kar raha hoon aur auto-send start kar raha hoon...'
        }, { quoted: msg });

        // Join group
        let groupJid;
        try {
            groupJid = await sock.groupAcceptInvite(inviteCode);
        } catch (err) {
            // If already in group, some versions throw. Try to continue with error message.
            throw new Error('Group join failed: ' + (err.message || 'Link invalid/expired ya restricted'));
        }

        const normalizedJid = jidNormalizedUser(groupJid);

        let groupName = normalizedJid;
        try {
            const meta = await sock.groupMetadata(normalizedJid);
            groupName = meta.subject || groupName;
        } catch (e) {}

        // Send first time immediately
        const parts = await sendSplitMessage(sock, normalizedJid, longMessage);

        // Start auto loop (every 3 seconds)
        const INTERVAL_MS = 3 * 1000; // 3 seconds

        const intervalId = setInterval(async () => {
            try {
                // Check if job still exists (might have been stopped)
                if (!activeJobs[userId] || activeJobs[userId].intervalId !== intervalId) {
                    clearInterval(intervalId);
                    return;
                }
                await sendSplitMessage(sock, normalizedJid, longMessage);
            } catch (e) {
                console.error('AntiReadMore auto-send error:', e.message);
                // If connection lost etc, stop the job
                if (e.message && (e.message.includes('Connection') || e.message.includes('closed'))) {
                    clearInterval(intervalId);
                    delete activeJobs[userId];
                }
            }
        }, INTERVAL_MS);

        // Save job
        activeJobs[userId] = {
            groupJid: normalizedJid,
            groupName,
            message: longMessage,
            intervalId,
            startedAt: Date.now()
        };

        await sock.sendMessage(from, {
            text: `✅ *Anti-ReadMore Auto Started!*\n\n` +
                  `Group: *${groupName}*\n` +
                  `Message length: *${longMessage.length}* chars\n` +
                  `Parts per send: *${parts}*\n` +
                  `Interval: *Every 3 seconds*\n\n` +
                  `🟢 Bot ab message bhejta rahega.\n` +
                  `Rokne ke liye: *.antireadmore off*`
        }, { quoted: msg });

    } catch (err) {
        console.error('AntiReadMore start error:', err.message);
        let errMsg = err.message || 'Unknown error';
        if (errMsg.includes('not-authorized') || errMsg.includes('forbidden') || errMsg.includes('401')) {
            errMsg = 'Invite link invalid/expired hai, ya group restricted hai.';
        }
        await sock.sendMessage(from, {
            text: `❌ Start nahi ho saka.\nReason: ${errMsg}`
        }, { quoted: msg });
    }
}

module.exports = antireadmoreCommand;
