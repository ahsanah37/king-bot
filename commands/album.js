/**
 * .album (reply to media) OR just sends help
 * Sends multiple quoted/replied media as sequential album-like messages
 * Note: True albumMessage needs modded Baileys; here we send grouped media.
 */
async function albumCommand(session, from, msg, args) {
    const sock = session.sock;
    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage
        || msg.message?.imageMessage
        || msg.message?.videoMessage;

    // If user sends multiple media by replying chain — for now guide them
    if (!quoted && !msg.message?.imageMessage && !msg.message?.videoMessage) {
        return await sock.sendMessage(from, {
            text: '🖼️ *ALBUM COMMAND*\n\n' +
                  'True multi-media album needs modded Baileys.\n\n' +
                  '*How to use (current):*\n' +
                  '1. Send / forward multiple photos/videos\n' +
                  '2. Or reply to a media with `.album`\n\n' +
                  'Bot will re-send media in sequence (album style).\n\n' +
                  '_For real albumMessage support switch to @itsliaaa/baileys_'
        }, { quoted: msg });
    }

    try {
        const { downloadMediaMessage } = require('@whiskeysockets/baileys');
        const targetMsg = msg.message?.imageMessage || msg.message?.videoMessage
            ? msg
            : {
                key: msg.message?.extendedTextMessage?.contextInfo?.stanzaId
                    ? { remoteJid: from, id: msg.message.extendedTextMessage.contextInfo.stanzaId }
                    : msg.key,
                message: quoted
            };

        // Try download quoted media
        let buffer;
        let isVideo = false;
        try {
            if (quoted?.imageMessage || msg.message?.imageMessage) {
                buffer = await downloadMediaMessage(
                    { key: msg.key, message: quoted?.imageMessage ? { imageMessage: quoted.imageMessage } : msg.message },
                    'buffer',
                    {}
                );
            } else if (quoted?.videoMessage || msg.message?.videoMessage) {
                isVideo = true;
                buffer = await downloadMediaMessage(
                    { key: msg.key, message: quoted?.videoMessage ? { videoMessage: quoted.videoMessage } : msg.message },
                    'buffer',
                    {}
                );
            }
        } catch (dlErr) {
            // Alternative: copy message
            await sock.sendMessage(from, {
                forward: msg
            });
            return;
        }

        if (!buffer) {
            return await sock.sendMessage(from, {
                text: '❌ Media download fail. Reply to a photo/video.'
            }, { quoted: msg });
        }

        const caption = args.join(' ') || '';
        if (isVideo) {
            await sock.sendMessage(from, { video: buffer, caption }, { quoted: msg });
        } else {
            await sock.sendMessage(from, { image: buffer, caption }, { quoted: msg });
        }

        await sock.sendMessage(from, {
            text: '✅ Media re-sent (album style).\n_Send more media + `.album` to group them._'
        }, { quoted: msg });

    } catch (e) {
        console.error('Album error:', e.message);
        await sock.sendMessage(from, {
            text: '❌ Album fail: ' + (e.message || 'Unknown')
        }, { quoted: msg });
    }
}

module.exports = albumCommand;
