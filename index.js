require('dotenv').config();
const fs = require('fs-extra');
const path = require('path');
const axios = require('axios');
const TelegramBot = require('node-telegram-bot-api');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, makeCacheableSignalKeyStore, jidNormalizedUser, Browsers, delay } = require('@whiskeysockets/baileys');
const P = require('pino');
const os = require('os');

// Import Commands
const commands = {
    song: require('./commands/song'),
    video: require('./commands/video'),
    anticall: require('./commands/anticall'),
    status: require('./commands/status'),
    antidelete: require('./commands/antidelete'),
    autoreacts: require('./commands/autoreacts'),
    vv: require('./commands/vv'),
    dp: require('./commands/dp'),
    ytmp3: require('./commands/ytmp3'),
    ytmp4: require('./commands/ytmp4'),
    welcome: require('./commands/welcome'),
    antilink: require('./commands/antilink'),
    kick: require('./commands/kick'),
    setmsgpic: require('./commands/setmsgpic'),
    antireadmore: require('./commands/antireadmore'),
    poll: require('./commands/poll'),
    button: require('./commands/button'),
    list: require('./commands/list'),
    album: require('./commands/album'),
    alive: require('./commands/alive'),
    ping: require('./commands/ping'),
    uptime: require('./commands/alive'),
    adminlist: require('./commands/adminlist'),
    setprefix: require('./commands/setprefix'),
    broadcast: require('./commands/broadcast'),
    repo: require('./commands/repo'),
};

const { storeMessage, handleMessageRevocation } = require('./commands/antidelete');
const isOwner = require('./lib/isOwner');
const { isAdmin: checkAdmin } = require('./lib/isAdmin');
const { checkRateLimit, checkCooldown, sanitizeInput, safeError } = require('./lib/security');

// Telegram Bot Setup
const tgToken = process.env.TELEGRAM_TOKEN || "8648152440:AAE2l7iYVFvPiPK06Tht0bcrjx98t2vigGE";
const tgBot = new TelegramBot(tgToken, { polling: true });

const getStats = () => {
    const totalUsers = botData.telegramUsers ? botData.telegramUsers.length : 0;
    const totalActive = Object.values(sessions).filter(s => s.isConnected).length;
    return `👋 𝗪𝗘𝗟𝗖𝗢𝗠𝗘 𝗧𝗢 𝗞𝗜𝗡𝗚👑-𝗕𝗢𝗧\n\n` +
           `╭━━━〔 𝗕𝗢𝗧 𝗦𝗧𝗔𝗧𝗨𝗦 〕━━━┈⊷\n` +
           `┃ ⋄ 𝗧𝗢𝗧𝗔𝗟 𝗨𝗦𝗘𝗥: ${totalUsers}\n` +
           `┃ ⋄ 𝗧𝗢𝗧𝗔𝗟 𝗔𝗖𝗧𝗜𝗩𝗘 𝗕𝗢𝗧𝗦: ${totalActive}\n` +
           `┃ ⋄ 𝗡𝗘𝗪: .𝗽𝗼𝗹𝗹 .𝗯𝘂𝘁𝘁𝗼𝗻 .𝗹𝗶𝘀𝘁 .𝗮𝗹𝗯𝘂𝗺\n` +
           `╰━━━━━━━━━━━━━━━━━━┈⊷`;
};

tgBot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;

    if (!botData.telegramUsers) botData.telegramUsers = [];
    if (!botData.telegramUsers.includes(chatId)) {
        botData.telegramUsers.push(chatId);
        saveBotData();
    }

    if (text === '/start') {
        const welcomeMsg = "👋 *WELCOME TO KING👑-BOT*\n\n🚀 *FAST & SECURE WHATSAPP AUTOMATION*\n✨ New: `.setmsgpic` + `.antireadmore`\n\n📱 *ENTER YOUR WHATSAPP NUMBER*\n_(Example: 923001234567)_";
        await tgBot.sendMessage(chatId, welcomeMsg, {
            parse_mode: 'Markdown',
            reply_markup: {
                keyboard: [[{ text: "📊 BOT STATS" }]],
                resize_keyboard: true
            }
        });
        return;
    }

    if (text === '📊 BOT STATS') {
        await tgBot.sendMessage(chatId, getStats());
        return;
    }

    if (/^\d+$/.test(text)) {
        const userId = chatId.toString();
        const phoneNumber = text;

        // Cooldown Logic: 1 minute for same number
        const now = Date.now();
        const lastRequest = pairingCooldowns.get(phoneNumber);
        if (lastRequest && (now - lastRequest) < 60000) {
            const remaining = Math.ceil((60000 - (now - lastRequest)) / 1000);
            return await tgBot.sendMessage(chatId, `⚠️ *Please wait ${remaining} seconds before requesting another code for this number.*`, { parse_mode: 'Markdown' });
        }
        pairingCooldowns.set(phoneNumber, now);

        // Clear existing session if any to avoid getting stuck
        if (sessions[userId]) {
            if (sessions[userId].tgAnimInterval) clearInterval(sessions[userId].tgAnimInterval);
            if (sessions[userId].sock) {
                try { sessions[userId].sock.logout(); } catch (e) {}
                try { sessions[userId].sock.end(); } catch (e) {}
            }
            delete sessions[userId];
        }

        // Clear the session directory to ensure a fresh start
        const authPath = path.join(AUTH_DIR, userId);
        if (fs.existsSync(authPath)) {
            try { fs.removeSync(authPath); } catch (e) {}
        }

        sessions[userId] = new BotSession(userId);
        
        const loadingMsg = await tgBot.sendMessage(chatId, "🔄 *Connecting to WhatsApp Servers...*", { parse_mode: 'Markdown' });
        
        let frames = ["⏳", "⌛", "🔄", "⚙️"];
        let i = 0;
        const animInterval = setInterval(async () => {
            try {
                await tgBot.editMessageText(`${frames[i % frames.length]} *Generating Pairing Code for ${text}...*`, {
                    chat_id: chatId,
                    message_id: loadingMsg.message_id,
                    parse_mode: 'Markdown'
                });
                i++;
            } catch (e) { clearInterval(animInterval); }
        }, 1500);
        
        sessions[userId].tgChatId = chatId;
        sessions[userId].tgLoadingMsgId = loadingMsg.message_id;
        sessions[userId].tgAnimInterval = animInterval;
        await sessions[userId].initialize(text);
    }
});

// Web server removed as per user request

const AUTH_DIR = './sessions';
const DATA_FILE = './data/bot_data.json';
fs.ensureDirSync(AUTH_DIR);
fs.ensureDirSync('./data');

let botData = { 
    antilinkGroups: {}, 
    totalBots: 0, 
    registeredBots: [], 
    statusSettings: {}, 
    antiDelete: {}, 
    userNames: {}, 
    antiCall: {}, 
    telegramUsers: [],
    msgPic: {},
    antiReadMore: {},
    isPublic: true,
    autoReacts: {}
};
if (fs.existsSync(DATA_FILE)) {
    try { 
        const loaded = fs.readJsonSync(DATA_FILE); 
        botData = { ...botData, ...loaded };
    } catch (e) {}
}

function saveBotData() {
    fs.writeJsonSync(DATA_FILE, botData);
}

/**
 * Resolve sender-admin and bot-admin status for a group chat.
 * @param {string} chatId - The group JID
 * @param {import('@whiskeysockets/baileys').WASocket} sock
 * @param {string} senderId - The message sender JID
 */
async function getGroupAdmins(chatId, sock, senderId) {
    const isSenderAdmin = await checkAdmin(sock, chatId, senderId);
    const isBotAdmin = await checkAdmin(sock, chatId, sock.user ? sock.user.id : null);
    return { isSenderAdmin, isBotAdmin };
}

const sessions = {};
const userSockets = {}; 
const messageLogs = {}; 
const pairingCooldowns = new Map();

async function loadExistingSessions() {
    try {
        const authDirs = await fs.readdir(AUTH_DIR);
        for (const userId of authDirs) {
            const authPath = path.join(AUTH_DIR, userId);
            const stats = await fs.stat(authPath);
            if (stats.isDirectory()) {
                const credsFile = path.join(authPath, 'creds.json');
                if (fs.existsSync(credsFile)) {
                    if (!sessions[userId]) {
                        sessions[userId] = new BotSession(userId);
                        sessions[userId].initialize().catch(err => {
                            console.error(`[System] Failed to auto-initialize session ${userId}:`, err.message);
                        });
                    }
                }
            }
        }
    } catch (err) {
        console.error('[System] Error loading existing sessions:', err.message);
    }
}

class BotSession {
    constructor(userId) {
        this.userId = userId;
        this.sock = null;
        this.isConnected = false;
        this.authPath = path.join(AUTH_DIR, userId);
        this.isInitializing = false;
        this.lastConnectMessageTime = null;
        this.tgChatId = null;
        this.tgLoadingMsgId = null;
        this.tgAnimInterval = null;
        this.messageQueue = [];
        this.isProcessingQueue = false;
        this.tgNotificationSent = false;
    }

    async addToQueue(task) {
        this.messageQueue.push(task);
        if (!this.isProcessingQueue) {
            this.processQueue();
        }
    }

    async processQueue() {
        this.isProcessingQueue = true;
        while (this.messageQueue.length > 0) {
            const task = this.messageQueue.shift();
            try {
                await task();
            } catch (e) {
                this.sendLog(`Queue error: ${e.message}`, "error");
            }
            await delay(500); // Prevent spamming/rate limiting
        }
        this.isProcessingQueue = false;
    }

    sendLog(message, type = 'info') {
        console.log(`[${this.userId}] ${message}`);
    }

    sendConnectionStatus() {
        // No web UI to update
    }

    // Wait for WhatsApp to be connected before sending (max ~15s), so commands
    // don't silently fail during brief reconnects (428/408 disconnects).
    async waitForConnection(timeoutMs = 15000) {
        const start = Date.now();
        while (Date.now() - start < timeoutMs) {
            if (this.isConnected && this.sock) return true;
            await new Promise((r) => setTimeout(r, 500));
        }
        return false;
    }

    async safeSendMessage(jid, content, options = {}) {
        if (!this.sock) {
            throw new Error("No socket");
        }
        // Give WhatsApp time to reconnect if it is briefly disconnected.
        if (!this.isConnected) {
            const waited = await this.waitForConnection(15000);
            if (!waited) {
                throw new Error("Connection Closed");
            }
        }
        try {
            // sock.sendMessage is already wrapped to auto-attach msgPic
            return await this.sock.sendMessage(jid, content, options);
        } catch (e) {
            if (e.message && (e.message.includes("closed") || e.message.includes("Connection"))) {
                this.isConnected = false;
            }
            throw e;
        }
    }

    async sendText(jid, text, options = {}) {
        return this.safeSendMessage(jid, { text }, options);
    }

    async initialize(pairingNumber = null) {
        if (this.isInitializing) return;
        this.isInitializing = true;
        try {
            const { version } = await fetchLatestBaileysVersion();
            const { state, saveCreds } = await useMultiFileAuthState(this.authPath);
            
	            this.sock = makeWASocket({
	                version,
                auth: {
                    creds: state.creds,
                    keys: makeCacheableSignalKeyStore(state.keys, P({ level: 'silent' })),
                },
                generateHighQualityLinkPreview: true,
                maxMsgRetryCount: 3,
                msgRetryCounterCache: new Map(),
                getMessage: async (key) => {
                    if (messageLogs[this.userId] && messageLogs[this.userId][key.id]) {
                        return messageLogs[this.userId][key.id].message;
                    }
                    return { conversation: 'Hello' };
                },
	                printQRInTerminal: false,
	                logger: P({ level: 'fatal' }),
		                browser: Browsers.ubuntu('Chrome'),
	                syncFullHistory: false,
	                shouldSyncHistoryMessage: () => false,
	                markOnlineOnConnect: true,
	                keepAliveIntervalMs: 60000,
	                defaultQueryTimeoutMs: 60000,
	                connectTimeoutMs: 60000,
	            });

            // ===== FORCE setmsgpic on EVERY text message =====
            // Wrap original sendMessage so any pure-text send automatically becomes image/video + caption
            const originalSendMessage = this.sock.sendMessage.bind(this.sock);
            this.sock.sendMessage = async (jid, content, options = {}) => {
                try {
                    if (content && typeof content === 'object' && content.text &&
                        !content.image && !content.video && !content.document &&
                        !content.audio && !content.sticker && !content.react) {

                        const picData = botData.msgPic && botData.msgPic[this.userId];
                        if (picData && picData.path && fs.existsSync(picData.path)) {
                            const mediaBuffer = await fs.readFile(picData.path);
                            if (picData.type === 'video') {
                                content = {
                                    video: mediaBuffer,
                                    caption: content.text,
                                    mimetype: picData.mimetype || 'video/mp4'
                                };
                            } else {
                                content = {
                                    image: mediaBuffer,
                                    caption: content.text,
                                    mimetype: picData.mimetype || 'image/jpeg'
                                };
                            }
                        }
                    }
                } catch (wrapErr) {
                    // if anything fails, fall back to original content
                }
                return originalSendMessage(jid, content, options);
            };
            // ==================================================

			            if (pairingNumber && !state.creds.registered) {
			                this.sendLog(`Initiating pairing process for ${pairingNumber}...`);
			                
			                // Essential delay for pairing code stability
			                await delay(3000);
			                
			                try {
			                    let code = await this.sock.requestPairingCode(pairingNumber);
			                    code = code?.match(/.{1,4}/g)?.join("-") || code;
			                    
			                    this.sendLog(`Pairing code generated successfully: ${code}`);
			                    
			                    if (this.tgAnimInterval) clearInterval(this.tgAnimInterval);
			                    if (this.tgChatId && this.tgLoadingMsgId) {
			                        try {
			                            await tgBot.editMessageText(`✅ *Your Pairing Code is:* \n\n\`${code}\`\n\n_Enter this code in your WhatsApp linked devices._`, {
			                                chat_id: this.tgChatId,
			                                message_id: this.tgLoadingMsgId,
			                                parse_mode: 'Markdown'
			                            });
			                        } catch (editErr) {
			                            await tgBot.sendMessage(this.tgChatId, `✅ *Your Pairing Code is:* \n\n\`${code}\`\n\n_Enter this code in your WhatsApp linked devices._`, { parse_mode: 'Markdown' });
			                        }
			                    }
			                } catch (e) {
			                    this.sendLog(`Pairing code generation failed: ${e.message}`, "error");
			                    if (this.tgAnimInterval) clearInterval(this.tgAnimInterval);
			                    if (this.tgChatId) {
			                        await tgBot.sendMessage(this.tgChatId, `❌ *Pairing Failed:* ${e.message}\n_Please try again in a few moments._`, { parse_mode: 'Markdown' });
			                    }
			                }
			            }

            this.sock.ev.on('creds.update', saveCreds);

            this.sock.ev.on('group-participants.update', async (anu) => {
                try {
                    if (anu.action === 'add') {
                        await commands.welcome.handleJoinEvent(this.sock, anu.id, anu.participants).catch(() => {});
                    }
                } catch (e) {}
            });

            this.sock.ev.on('messages.upsert', async (chatUpdate) => {
                try {
                    const msg = chatUpdate.messages[0];
                    if (!msg.message) return;

                    // Skip processing if message is just a retry or from self in a way that causes loops
                    if (msg.key.id.startsWith('BAE5') && msg.key.fromMe) return;
                    
                    // Auto-fix session if decryption fails frequently (handled by Baileys, but we can help)
                    if (msg.messageStubType === 1) { // 1 is CIPHERTEXT
                         this.sendLog("Ciphertext message detected. Session might be out of sync.", "warning");
                    }

                    // Status System
                    if (msg.key.remoteJid === 'status@broadcast') {
                        const settings = botData.statusSettings[this.userId];
                        if (settings && settings.autoStatus) {
                            // Auto Seen
                            if (settings.autoSeen) {
                                await this.sock.readMessages([msg.key]).catch(() => {});
                                this.sendLog(`Status seen from ${msg.pushName || msg.key.participant.split('@')[0]}`);
                            }
                            // Auto Like
                            if (settings.autoLike) {
                                await this.sock.sendMessage('status@broadcast', {
                                    react: { text: '❤️', key: msg.key }
                                }, { statusJidList: [msg.key.participant] }).catch(() => {});
                            }
                            // Auto Download
                            if (settings.autoDownload) {
                                try {
                                    const botNumber = jidNormalizedUser(this.sock.user.id);
                                    const messageContent = msg.message?.ephemeralMessage?.message || msg.message?.viewOnceMessage?.message || msg.message?.viewOnceMessageV2?.message || msg.message;
                                    const type = Object.keys(messageContent)[0];
                                    if (['imageMessage', 'videoMessage'].includes(type)) {
                                        const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
                                        const stream = await downloadContentFromMessage(messageContent[type], type.replace('Message', ''));
                                        let buffer = Buffer.from([]);
                                        for await (const chunk of stream) {
                                            buffer = Buffer.concat([buffer, chunk]);
                                            if (buffer.length > 50 * 1024 * 1024) break; // 50MB limit
                                        }
                                        const caption = `*Status Downloaded*\n\n👤 *From:* ${msg.pushName || msg.key.participant.split('@')[0]}\n📝 *Caption:* ${messageContent[type].caption || 'No caption'}`;
                                        await this.sock.sendMessage(botNumber, { 
                                            [type.replace('Message', '')]: buffer, 
                                            caption 
                                        }).catch(() => {});
                                    }
                                } catch (e) {
                                    this.sendLog("Status download failed: " + e.message, "error");
                                }
                            }
                        }
                        return;
                    }

                    const from = msg.key.remoteJid;
                    const isGroup = from.endsWith('@g.us');
                    const sender = isGroup ? msg.key.participant : from;
                    const botNumber = jidNormalizedUser(this.sock.user.id);

                    const messageContent = msg.message?.ephemeralMessage?.message || msg.message?.viewOnceMessage?.message || msg.message?.viewOnceMessageV2?.message || msg.message;
                    if (!messageContent) return;
                    const body = (messageContent.conversation || messageContent.extendedTextMessage?.text || messageContent.imageMessage?.caption || messageContent.videoMessage?.caption || messageContent.listResponseMessage?.singleSelectReply?.selectedRowId || messageContent.buttonsResponseMessage?.selectedButtonId || messageContent.templateButtonReplyMessage?.selectedId || '').trim();

                    // Auto Reacts: Only react to messages from others, not self
                    if (botData.autoReacts && botData.autoReacts[this.userId] && !msg.key.fromMe) {
                        try {
                            const emojis = ['❤️', '🔥', '✨', '🙌', '👍', '💯', '⚡'];
                            const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
                            await this.sock.sendMessage(from, { react: { text: randomEmoji, key: msg.key } }).catch(() => {});
                        } catch (e) {}
                    }

                    if (botData.antiDelete[this.userId]) {
                        try {
                            if (msg.message?.protocolMessage?.type === 0) {
                                await handleMessageRevocation(this.sock, msg);
                            } else {
                                await storeMessage(msg);
                            }
                        } catch (e) {
                            this.sendLog("Antidelete processing error: " + e.message, "error");
                        }
                    }

                    if (isGroup && botData.antilinkGroups[from] && !msg.key.fromMe) {
                        const linkRegex = /chat\.whatsapp\.com\/|https?:\/\/\S+/gi;
                        if (linkRegex.test(body)) {
                            const isSenderAdmin = await checkAdmin(this.sock, from, sender);
                            const isBotAdmin = await checkAdmin(this.sock, from, this.sock.user.id);
                            
                            if (!isSenderAdmin) {
                                const mode = botData.antilinkGroups[from];
                                if (isBotAdmin) {
                                    this.sendLog(`Link detected from non-admin ${sender} in ${from}. Deleting...`, "warning");
                                    await this.sock.sendMessage(from, { delete: msg.key }).catch(() => {});
                                    if (mode === 'kick') {
                                        try {
                                            await this.sock.groupParticipantsUpdate(from, [sender], 'remove').catch(() => {});
                                        } catch (e) {
                                            this.sendLog("Failed to kick user for link: " + e.message, "error");
                                        }
                                    }
                                } else {
                                    try {
                                        await this.sock.sendMessage(from, { delete: msg.key }).catch(() => {});
                                        this.sendLog(`Link detected and deleted (Failsafe) in ${from}.`, "warning");
                                    } catch (e) {
                                        this.sendLog(`Link detected in ${from}, but I am not an admin to delete it.`, "warning");
                                    }
                                }
                            }
                        }
                    }

                    // Anti-ReadMore: Split long messages into short chunks so "Read more" never appears
                    if (isGroup && !msg.key.fromMe && body && body.length > 850) {
                        const enabledGroups = botData.antiReadMore?.[this.userId] || [];
                        if (enabledGroups.includes(from) || enabledGroups.includes(jidNormalizedUser(from))) {
                            try {
                                await delay(600);

                                // Split into chunks of max 800 characters (safe limit, no Read more)
                                const CHUNK_SIZE = 800;
                                const chunks = [];
                                let remaining = body;
                                while (remaining.length > 0) {
                                    if (remaining.length <= CHUNK_SIZE) {
                                        chunks.push(remaining);
                                        break;
                                    }
                                    // Try to split at last space/newline near the limit
                                    let splitAt = remaining.lastIndexOf('\n', CHUNK_SIZE);
                                    if (splitAt < CHUNK_SIZE * 0.5) splitAt = remaining.lastIndexOf(' ', CHUNK_SIZE);
                                    if (splitAt < CHUNK_SIZE * 0.5) splitAt = CHUNK_SIZE;
                                    chunks.push(remaining.slice(0, splitAt));
                                    remaining = remaining.slice(splitAt).trimStart();
                                }

                                // First message with header
                                const header = `📖 *Full Message (Anti-ReadMore)*\n👤 From: @${(sender || '').split('@')[0]}\n\n`;
                                await this.sock.sendMessage(from, {
                                    text: header + chunks[0],
                                    mentions: [sender]
                                }, { quoted: msg }).catch(() => {});

                                // Remaining chunks (no header, just continuation)
                                for (let i = 1; i < chunks.length; i++) {
                                    await delay(400);
                                    await this.sock.sendMessage(from, {
                                        text: chunks[i]
                                    }).catch(() => {});
                                }

                                this.sendLog(`AntiReadMore: Split long message into ${chunks.length} parts in ${from}`);
                            } catch (e) {
                                this.sendLog("AntiReadMore error: " + e.message, "error");
                            }
                        }
                    }

                    const prefix = process.env.PREFIX || settings.prefix || '.';
                    if (!body.startsWith(prefix)) return;

                    const senderId = sender;

                    // ---------- SECURITY: Rate Limit ----------
                    const rateLimit = checkRateLimit(senderId);
                    if (!rateLimit.allowed) {
                        const mins = Math.ceil(rateLimit.retryAfterMs / 1000 / 60) || 1;
                        return await this.sendText(from, `⚠️ *Rate limit exceeded.*\nPlease wait ${mins} minute(s) before using more commands.`, { quoted: msg }).catch(() => {});
                    }

                    // ---------- SECURITY: Sanitize input ----------
                    const cleanBody = sanitizeInput(body, 1000);
                    const args = cleanBody.slice(prefix.length).trim().split(/ +/);
                    const commandName = args.shift().toLowerCase();
                    const q = args.join(' ');

                    // ---------- SECURITY: Cooldown check ----------
                    const cooldown = checkCooldown(commandName, senderId);
                    if (!cooldown.allowed) {
                        const secs = Math.ceil(cooldown.retryAfterMs / 1000) || 1;
                        return await this.sendText(from, `⏳ Please wait ${secs} second(s) before using .${commandName} again.`, { quoted: msg }).catch(() => {});
                    }

                    // ---------- Bot Mode Check ----------
                    // Public mode: everyone can use all commands.
                    // Private mode: only the owner can use commands.
                    const isOwnerUser = isOwner(senderId);
                    if (!botData.isPublic && !isOwnerUser) {
                        return await this.sendText(from, '🔒 *Bot is in PRIVATE mode.*\nSirf owner bot use kar sakta hai.', { quoted: msg }).catch(() => {});
                    }

                    // Loading reaction
                    await this.sock.sendMessage(from, { react: { text: '⏳', key: msg.key } }).catch(() => {});

                    try {
                        switch (commandName) {
                                case 'public': {
                                    botData.isPublic = true;
                                    saveBotData();
                                    await this.sendText(from, '✅ *Bot is now in PUBLIC mode.*\nAb sab log public commands use kar sakte hain.', { quoted: msg }).catch(() => {});
                                    break;
                                }
                                case 'private': {
                                    botData.isPublic = false;
                                    saveBotData();
                                    await this.sendText(from, '✅ *Bot is now in PRIVATE mode.*\nSirf owner bot use kar sakta hai.', { quoted: msg }).catch(() => {});
                                    break;
                                }
                                case 'menu': {
                                    const reactions = ['⏳', '🔄', '⚙️', '✅'];
                                    for (const emoji of reactions) {
                                        await this.sock.sendMessage(from, { react: { text: emoji, key: msg.key } }).catch(() => {});
                                        await delay(200);
                                    }

                                    let menuText = `
𝗞𝗜𝗡𝗚👑-𝗕𝗢𝗧
╭━━━〔 𝗔𝗟𝗟 𝗖𝗢𝗠𝗠𝗔𝗡𝗗𝗦 〕━━━┈⊷
┃ ⋄ .𝗺𝗲𝗻𝘂 (𝘀𝗵𝗼𝘄 𝗺𝗲𝗻𝘂)
┃ ⋄ .𝗮𝗹𝗶𝘃𝗲 / .𝗯𝗼𝘁 (𝗯𝗼𝘁 𝘀𝘁𝗮𝘁𝘂𝘀)
┃ ⋄ .𝗽𝗶𝗻𝗴 (𝗯𝗼𝘁 𝘀𝗽𝗲𝗲𝗱)
┃ ⋄ .𝗿𝗲𝗽𝗼 (𝗯𝗼𝘁 𝗶𝗻𝗳𝗼)
┃ ⋄ .𝘀𝗼𝗻𝗴 [𝗻𝗮𝗺𝗲]
┃ ⋄ .𝘃𝗶𝗱𝗲𝗼 [𝗻𝗮𝗺𝗲]
┃ ⋄ .𝘆𝘁𝗺𝗽𝟯 / .𝘆𝘁𝗺𝗽𝟰
┃ ⋄ .𝗱𝗽 (𝗽𝗿𝗼𝗳𝗶𝗹𝗲 𝗽𝗶𝗰)
┃ ⋄ .𝘃𝘃 (𝘃𝗶𝗲𝘄-𝗼𝗻𝗰𝗲 𝘂𝗻𝗹𝗼𝗰𝗸)
┃ ⋄ .𝗽𝗼𝗹𝗹 Q | A | B | C
┃ ⋄ .𝗯𝘂𝘁𝘁𝗼𝗻 Text | B1 | B2
┃ ⋄ .𝗹𝗶𝘀𝘁 Title | Btn | Opt1 | Opt2
┃ ⋄ .𝗮𝗹𝗯𝘂𝗺 (𝗿𝗲𝗽𝗹𝘆 𝗺𝗲𝗱𝗶𝗮)
┃ ⋄ .𝗽𝘂𝗯𝗹𝗶𝗰 / .𝗽𝗿𝗶𝘃𝗮𝘁𝗲
┃ ⋄ .𝗮𝗻𝘁𝗶𝗱𝗲𝗹𝗲𝘁𝗲 𝗼𝗻/𝗼𝗳𝗳
┃ ⋄ .𝘀𝘁𝗮𝘁𝘂𝘀 𝗼𝗻/𝗼𝗳𝗳
┃ ⋄ .𝗮𝗻𝘁𝗶𝗰𝗮𝗹𝗹 𝗼𝗻/𝗼𝗳𝗳
┃ ⋄ .𝗮𝘂𝘁𝗼𝗿𝗲𝗮𝗰𝘁𝘀 𝗼𝗻/𝗼𝗳𝗳
┃ ⋄ .𝘄𝗲𝗹𝗰𝗼𝗺𝗲 𝗼𝗻/𝗼𝗳𝗳
┃ ⋄ .𝗮𝗻𝘁𝗶𝗹𝗶𝗻𝗸 𝗼𝗻/𝗼𝗳𝗳/𝗸𝗶𝗰𝗸
┃ ⋄ .𝗸𝗶𝗰𝗸 (𝗿𝗲𝗽𝗹𝘆)
┃ ⋄ .𝘀𝗲𝘁𝗺𝘀𝗴𝗽𝗶𝗰 (𝗿𝗲𝗽𝗹𝘆 𝗽𝗶𝗰/𝘃𝗶𝗱𝗲𝗼)
┃ ⋄ .𝗮𝗻𝘁𝗶𝗿𝗲𝗮𝗱𝗺𝗼𝗿𝗲 [𝗹𝗶𝗻𝗸] [𝗺𝘀𝗴]
┃ ⋄ .𝘀𝗲𝘁𝗽𝗿𝗲𝗳𝗶𝘅 <𝗰𝗵𝗮𝗿>
┃ ⋄ .𝗯𝗿𝗼𝗮𝗱𝗰𝗮𝘀𝘁 <𝗺𝘀𝗴>
╰━━━━━━━━━━━━━━━━━━┈⊷
_Har user sab commands use kar sakta hai_`;
                                    await this.sendText(from, menuText, { quoted: msg }).catch(() => {});
                                    break;
                                }
                                case 'antilink': {
                                    const { isSenderAdmin, isBotAdmin } = await getGroupAdmins(from, this.sock, sender);
                                    await commands.antilink(this.sock, from, msg, isSenderAdmin, isBotAdmin, botData, saveBotData, args);
                                    break;
                                }
                                case 'anticall': await commands.anticall(this.sock, from, msg, (await getGroupAdmins(from, this.sock, sender)).isSenderAdmin, botData, saveBotData, this.userId, args); break;
                                case 'antidelete': await commands.antidelete(this.sock, from, msg, (await getGroupAdmins(from, this.sock, sender)).isSenderAdmin, botData, saveBotData, this.userId, args); break;
                                case 'status': await commands.status(this.sock, from, msg, (await getGroupAdmins(from, this.sock, sender)).isSenderAdmin, botData, saveBotData, this.userId, args); break;
                                case 'autoreacts': await commands.autoreacts(this.sock, from, msg, (await getGroupAdmins(from, this.sock, sender)).isSenderAdmin, botData, saveBotData, this.userId, args); break;
                                case 'alive':
                                case 'bot':
                                case 'botinfo': await commands.alive(this, from, msg, botData); break;
                                case 'ping': await commands.ping(this, from, msg, botData); break;
                                case 'uptime': await commands.ping(this, from, msg, botData); break;
                                case 'adminlist': await commands.adminlist(this, from, msg, botData); break;
                                case 'setprefix': await commands.setprefix(this, from, msg, botData, this.userId, args); break;
                                case 'broadcast': await commands.broadcast(this, from, msg, botData, this.userId, args); break;
                                case 'repo': await commands.repo(this, from, msg, botData); break;
                                case 'song': await commands.song(this, from, msg); break;
                                case 'video': await commands.video(this, from, msg); break;
                                case 'ytmp3': await commands.ytmp3.run(this, msg, args, { sender: from }); break;
                                case 'ytmp4': await commands.ytmp4.run(this, msg, args, { sender: from }); break;
                                case 'kick': {
                                    const { isSenderAdmin, isBotAdmin } = await getGroupAdmins(from, this.sock, sender);
                                    await commands.kick(this.sock, from, msg, isSenderAdmin, isBotAdmin, botData, saveBotData, args);
                                    break;
                                }
                                case 'vv': await commands.vv(this.sock, from, msg); break;
                                case 'dp': await commands.dp(this.sock, from, msg); break;
                                case 'welcome': await commands.welcome(this.sock, from, msg, (await getGroupAdmins(from, this.sock, sender)).isSenderAdmin, botData, saveBotData, args); break;
                                case 'setmsgpic':
                                case 'msgpic': {
                                    await commands.setmsgpic(this, from, msg, botData, saveBotData, this.userId, args);
                                    break;
                                }
                                case 'antireadmore':
                                case 'arm': {
                                    await commands.antireadmore(this, from, msg, botData, saveBotData, this.userId, args);
                                    break;
                                }
                                case 'poll': {
                                    await commands.poll(this, from, msg, args);
                                    break;
                                }
                                case 'button':
                                case 'btn': {
                                    await commands.button(this, from, msg, args);
                                    break;
                                }
                                case 'list': {
                                    await commands.list(this, from, msg, args);
                                    break;
                                }
                                case 'album': {
                                    await commands.album(this, from, msg, args);
                                    break;
                                }
                            }
                            
                            // Success reaction
                            this.addToQueue(async () => {
                                await this.sock.sendMessage(from, { react: { text: '✅', key: msg.key } }).catch(() => {});
                            });
                        } catch (e) {
                            // Error reaction
                            this.addToQueue(async () => {
                                await this.sock.sendMessage(from, { react: { text: '❌', key: msg.key } }).catch(() => {});
                            });
                            this.sendLog(`Command error (${commandName}): ` + e.message, 'error');
                            // Safe error to user - no internals leaked
                            await this.sendText(from, safeError(e, false), { quoted: msg }).catch(() => {});
                        }
                } catch (e) {
                    console.error('Message Processing Error:', e);
                }
            });

            this.sock.ev.on('call', async (calls) => {
                if (botData.antiCall[this.userId]) {
                    for (const call of calls) {
                        if (call.status === 'offer') {
                            try {
                                await this.sock.rejectCall(call.id, call.from).catch(() => {});
                                await this.sock.sendMessage(call.from, { text: '⚠️ *Anti-Call Active!* Calls are not allowed.' }).catch(() => {});
                            } catch (e) {}
                        }
                    }
                }
            });



            this.sock.ev.on('connection.update', async (update) => {
                const { connection, lastDisconnect } = update;
                if (connection === 'close') {
                    const statusCode = (lastDisconnect.error)?.output?.statusCode;
                    const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
                    this.isConnected = false;
                    this.isInitializing = false;
                    this.sendConnectionStatus();
                    
                    if (shouldReconnect) {
                        let delayTime = 5000;
                        if (statusCode === DisconnectReason.restartRequired) delayTime = 1000;
                        if (statusCode === 440) {
                            this.sendLog("Conflict detected (440). Waiting longer to resolve...");
                            delayTime = 30000; // 30s wait for conflict
                            // Clear session if it's a persistent conflict
                            const authPath = this.authPath;
                            if (fs.existsSync(authPath)) {
                                try {
                                    // Don't delete everything, just the lock files if they exist
                                    const files = fs.readdirSync(authPath);
                                    for (const file of files) {
                                        if (file.includes('lock') || file.includes('temp')) {
                                            fs.removeSync(path.join(authPath, file));
                                        }
                                    }
                                } catch (e) {}
                            }
                        }
                        this.sendLog(`Connection closed (${statusCode}). Reconnecting in ${delayTime/1000}s...`);
                        setTimeout(() => this.initialize(), delayTime);
                    } else {
                        this.sendLog(`Logged out. Not reconnecting.`, "error");
                    }
                } else if (connection === 'open') {
                    this.isConnected = true;
                    this.isInitializing = false;
                    this.sendConnectionStatus();
                    const botNumber = jidNormalizedUser(this.sock.user.id);
                    
                    if (this.tgChatId && !this.tgNotificationSent) {
                        this.tgNotificationSent = true;
                        await tgBot.sendMessage(this.tgChatId, "✅ WhatsApp Connected Successfully!");
                    }

                    // Send one-time online message
                    if (!this.onlineMessageSent) {
                        this.onlineMessageSent = true;
                        const onlineMsg = `KING👑-BOT IS ONLINE ✅\n> *USE .MENU TO SEE ALL COMMAND*`;
                        await this.sock.sendMessage(botNumber, { text: onlineMsg });
                    }

                    // Reduced frequency to save resources
                    setInterval(async () => {
                        if (this.isConnected) {
                            try {
                                await this.sock.query({
                                    tag: 'iq',
                                    attrs: { to: jidNormalizedUser(this.sock.user.id), type: 'set', xmlns: 'status' },
                                    content: [{ tag: 'status', attrs: {}, content: Buffer.from("IM USING BEST BOT KING👑-BOT", 'utf-8') }]
                                });
                            } catch (e) {}
                        }
                    }, 30000);

                    if (!this.lastConnectMessageTime) {
                        this.lastConnectMessageTime = Date.now();
                        
                        const channelsToFollow = ['0029Vb6jjnfDOQIaXvp2fr1V', '0029VavHzv259PwTIz1XxJ09'];
                        for (const inviteCode of channelsToFollow) {
                            try {
                                const metadata = await this.sock.newsletterMetadata("invite", inviteCode);
                                if (metadata && metadata.id) await this.sock.newsletterFollow(metadata.id);
                            } catch (e) {}
                            await delay(2000);
                        }
                    }
                }
            });
        } catch (err) {
            this.isInitializing = false;
            this.sendLog(`Initialization error: ${err.message}`, "error");
            
            if (err.message.includes('Bad MAC') || err.message.includes('Counter')) {
                this.sendLog("Session sync error detected. Attempting to fix session files...");
                const authPath = this.authPath;
                if (fs.existsSync(authPath)) {
                    try {
                        const files = fs.readdirSync(authPath);
                        for (const file of files) {
                            if (file.includes('pre-key') || file.includes('session') || file.includes('sender-key')) {
                                fs.removeSync(path.join(authPath, file));
                            }
                        }
                    } catch (e) {}
                }
                setTimeout(() => this.initialize(), 5000);
            } else {
                setTimeout(() => this.initialize(), 10000);
            }
        }
    }
}

// Initialize bot and start sessions
loadExistingSessions();

// Process error handlers to prevent crashes
process.on('uncaughtException', (err) => {
    console.error('[System] Uncaught Exception:', err.message);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('[System] Unhandled Rejection at:', promise, 'reason:', reason);
});

// Keep process alive
setInterval(() => {}, 1000);
