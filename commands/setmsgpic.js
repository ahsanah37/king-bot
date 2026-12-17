const fs = require('fs-extra');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

// sharp is optional (native libvips may not be available on all platforms)
// Image optimization is skipped gracefully if it can't load
let sharp;
try {
    sharp = require('sharp');
} catch (e) {
    sharp = null;
    console.log('[setmsgpic] sharp not available, image resize will be skipped:', e.message);
}

const MEDIA_DIR = path.join(__dirname, '../tmp/msgpic');
fs.ensureDirSync(MEDIA_DIR);

async function downloadMedia(msg) {
    const messageContent = msg.message?.ephemeralMessage?.message ||
        msg.message?.viewOnceMessage?.message ||
        msg.message?.viewOnceMessageV2?.message ||
        msg.message?.viewOnceMessageV2Extension?.message ||
        msg.message;

    let mediaType = null;
    let mediaMessage = null;

    if (messageContent?.imageMessage) {
        mediaType = 'image';
        mediaMessage = messageContent.imageMessage;
    } else if (messageContent?.videoMessage) {
        mediaType = 'video';
        mediaMessage = messageContent.videoMessage;
    } else if (msg.message?.extendedTextMessage?.contextInfo?.quotedMessage) {
        const quoted = msg.message.extendedTextMessage.contextInfo.quotedMessage;
        const qMsg = quoted.viewOnceMessageV2?.message || quoted.viewOnceMessage?.message || quoted;
        if (qMsg.imageMessage) {
            mediaType = 'image';
            mediaMessage = qMsg.imageMessage;
        } else if (qMsg.videoMessage) {
            mediaType = 'video';
            mediaMessage = qMsg.videoMessage;
        }
    }

    if (!mediaType || !mediaMessage) return null;

    const stream = await downloadContentFromMessage(mediaMessage, mediaType);
    let buffer = Buffer.from([]);
    for await (const chunk of stream) {
        buffer = Buffer.concat([buffer, chunk]);
        if (buffer.length > 30 * 1024 * 1024) break;
    }
    return { buffer, type: mediaType, mimetype: mediaMessage.mimetype };
}

async function setmsgpicCommand(session, from, msg, botData, saveBotData, userId, args) {
    const sock = session.sock;
    const action = (args[0] || '').toLowerCase();

    if (action === 'off' || action === 'remove' || action === 'delete') {
        if (botData.msgPic && botData.msgPic[userId]) {
            const oldPath = botData.msgPic[userId].path;
            if (oldPath && fs.existsSync(oldPath)) {
                try { fs.unlinkSync(oldPath); } catch (e) {}
            }
            delete botData.msgPic[userId];
            saveBotData();
            return await sock.sendMessage(from, {
                text: '✅ *Message Picture/Video Removed!*\n\nAb bot normal text messages bhejega (bina media ke).'
            }, { quoted: msg });
        }
        return await sock.sendMessage(from, {
            text: '❌ Koi Message Picture/Video set nahi hai.'
        }, { quoted: msg });
    }

    const media = await downloadMedia(msg);
    if (!media) {
        return await sock.sendMessage(from, {
            text: '📸 *SET MESSAGE PICTURE / VIDEO*\n\n' +
                  '*Usage:*\n' +
                  '• Reply to any *Photo* or *Video* with `.setmsgpic`\n' +
                  '• Or send photo/video with caption `.setmsgpic`\n\n' +
                  '• `.setmsgpic off` → Remove\n\n' +
                  '_Jis pic/video ko set karoge, bot ke *har text message* ke saath woh media attach hogi (caption ke saath)._'
        }, { quoted: msg });
    }

    try {
        let finalBuffer = media.buffer;
        let finalType = media.type;
        let finalMime = media.mimetype || (media.type === 'image' ? 'image/jpeg' : 'video/mp4');
        let ext = media.type === 'image' ? 'jpg' : 'mp4';

        // Optimize image size a bit
        if (media.type === 'image') {
            try {
                finalBuffer = await sharp(media.buffer)
                    .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
                    .jpeg({ quality: 85 })
                    .toBuffer();
                finalMime = 'image/jpeg';
                ext = 'jpg';
            } catch (e) {}
        }

        const fileName = `${userId}_${Date.now()}.${ext}`;
        const filePath = path.join(MEDIA_DIR, fileName);

        // Clean old file
        if (botData.msgPic && botData.msgPic[userId]?.path) {
            try { fs.unlinkSync(botData.msgPic[userId].path); } catch (e) {}
        }

        await fs.writeFile(filePath, finalBuffer);

        if (!botData.msgPic) botData.msgPic = {};
        botData.msgPic[userId] = {
            path: filePath,
            type: finalType,
            mimetype: finalMime,
            setAt: Date.now()
        };
        saveBotData();

        // Confirm with the same media
        const confirmCaption = `✅ *Message ${finalType === 'video' ? 'Video' : 'Picture'} Set!*\n\n` +
            `Ab bot ke *har message* ke saath yeh ${finalType} attach hogi.\n\n` +
            `_Hataane ke liye: .setmsgpic off_`;

        if (finalType === 'video') {
            await sock.sendMessage(from, {
                video: finalBuffer,
                caption: confirmCaption,
                mimetype: finalMime
            }, { quoted: msg });
        } else {
            await sock.sendMessage(from, {
                image: finalBuffer,
                caption: confirmCaption,
                mimetype: finalMime
            }, { quoted: msg });
        }

    } catch (err) {
        console.error('setmsgpic error:', err);
        await sock.sendMessage(from, {
            text: '❌ Set karne me error aaya. Clear photo/video try karo.'
        }, { quoted: msg });
    }
}

module.exports = setmsgpicCommand;
