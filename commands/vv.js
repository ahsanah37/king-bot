const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

async function vvCommand(sock, from, msg) {
    // Loading reactions
    try {
        await sock.sendMessage(from, { react: { text: '⏳', key: msg.key } });
    } catch (e) {}

    // Get quoted message
    const contextInfo = msg.message?.extendedTextMessage?.contextInfo ||
                        msg.message?.imageMessage?.contextInfo ||
                        msg.message?.videoMessage?.contextInfo;

    let quoted = contextInfo?.quotedMessage;
    if (!quoted) {
        return await sock.sendMessage(from, { 
            text: "❌ *View-Once unlock*\n\nKisi *View Once* photo/video pe *reply* karke `.vv` likho." 
        }, { quoted: msg });
    }

    // Unwrap all possible view-once wrappers
    let message = quoted;
    if (quoted.viewOnceMessageV2) message = quoted.viewOnceMessageV2.message || quoted.viewOnceMessageV2;
    else if (quoted.viewOnceMessage) message = quoted.viewOnceMessage.message || quoted.viewOnceMessage;
    else if (quoted.viewOnceMessageV2Extension) message = quoted.viewOnceMessageV2Extension.message || quoted.viewOnceMessageV2Extension;
    else if (quoted.ephemeralMessage) message = quoted.ephemeralMessage.message || quoted.ephemeralMessage;

    // Find media type
    let mediaType = null;
    let mediaMsg = null;

    if (message.imageMessage) {
        mediaType = 'image';
        mediaMsg = message.imageMessage;
    } else if (message.videoMessage) {
        mediaType = 'video';
        mediaMsg = message.videoMessage;
    } else if (message.audioMessage) {
        mediaType = 'audio';
        mediaMsg = message.audioMessage;
    }

    // Sometimes the type is still wrapped one more level
    if (!mediaMsg) {
        const keys = Object.keys(message || {});
        for (const k of keys) {
            if (k.includes('image') || k === 'imageMessage') {
                mediaType = 'image';
                mediaMsg = message[k];
                break;
            }
            if (k.includes('video') || k === 'videoMessage') {
                mediaType = 'video';
                mediaMsg = message[k];
                break;
            }
            if (k.includes('audio') || k === 'audioMessage') {
                mediaType = 'audio';
                mediaMsg = message[k];
                break;
            }
        }
    }

    if (!mediaType || !mediaMsg) {
        return await sock.sendMessage(from, { 
            text: "❌ Yeh View-Once media nahi hai ya support nahi karta.\nSirf Photo / Video / Audio pe try karo." 
        }, { quoted: msg });
    }

    try {
        await sock.sendMessage(from, { react: { text: '🔓', key: msg.key } });

        const stream = await downloadContentFromMessage(mediaMsg, mediaType);
        let buffer = Buffer.from([]);
        for await (const chunk of stream) {
            buffer = Buffer.concat([buffer, chunk]);
            if (buffer.length > 50 * 1024 * 1024) break; // 50MB limit
        }

        if (buffer.length < 100) {
            throw new Error('Empty or invalid media');
        }

        const caption = `✅ *View-Once ${mediaType.toUpperCase()} Unlocked*`;

        if (mediaType === 'image') {
            await sock.sendMessage(from, { 
                image: buffer, 
                caption 
            }, { quoted: msg });
        } else if (mediaType === 'video') {
            await sock.sendMessage(from, { 
                video: buffer, 
                caption,
                mimetype: mediaMsg.mimetype || 'video/mp4'
            }, { quoted: msg });
        } else if (mediaType === 'audio') {
            await sock.sendMessage(from, { 
                audio: buffer, 
                mimetype: mediaMsg.mimetype || 'audio/mp4',
                ptt: mediaMsg.ptt || false
            }, { quoted: msg });
        }

        await sock.sendMessage(from, { react: { text: '✅', key: msg.key } });

    } catch (e) {
        console.error('VV download error:', e.message);
        await sock.sendMessage(from, { 
            text: `❌ *Failed to download View-Once media.*\n\nReason: ${e.message || 'Unknown'}\n\n_Tips:_\n• Message ko jaldi reply karo\n• View Once already open na hua ho\n• Bot ko message receive hona chahiye` 
        }, { quoted: msg });
        try {
            await sock.sendMessage(from, { react: { text: '❌', key: msg.key } });
        } catch (e2) {}
    }
}

module.exports = vvCommand;
