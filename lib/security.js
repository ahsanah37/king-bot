'use strict';

const crypto = require('crypto');

// In-memory rate limit store: userId -> { lastCommand, count, windowStart }
const rateLimitStore = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 20; // max 20 commands per minute per user

// Cooldown store: commandName:userId -> lastExecutionTime
const cooldownStore = new Map();
const COMMAND_COOLDOWNS = {
    song: 5000,
    video: 5000,
    ytmp3: 10000,
    ytmp4: 10000,
    broadcast: 60000,
    setprefix: 30000,
};

/**
 * Check rate limit for a user. Returns { allowed, remaining, retryAfterMs }
 */
function checkRateLimit(userId) {
    const now = Date.now();
    const entry = rateLimitStore.get(userId);

    if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
        rateLimitStore.set(userId, { lastCommand: now, count: 1, windowStart: now });
        return { allowed: true, remaining: RATE_LIMIT_MAX - 1, retryAfterMs: 0 };
    }

    if (entry.count >= RATE_LIMIT_MAX) {
        const retryAfter = RATE_LIMIT_WINDOW_MS - (now - entry.windowStart);
        return { allowed: false, remaining: 0, retryAfterMs: retryAfter > 0 ? retryAfter : 0 };
    }

    entry.count++;
    entry.lastCommand = now;
    return { allowed: true, remaining: RATE_LIMIT_MAX - entry.count, retryAfterMs: 0 };
}

/**
 * Check command-specific cooldown. Returns { allowed, retryAfterMs }
 */
function checkCooldown(commandName, userId) {
    const cooldownMs = COMMAND_COOLDOWNS[commandName];
    if (!cooldownMs) return { allowed: true, retryAfterMs: 0 };

    const key = `${commandName}:${userId}`;
    const now = Date.now();
    const last = cooldownStore.get(key) || 0;

    if (now - last < cooldownMs) {
        return { allowed: false, retryAfterMs: cooldownMs - (now - last) };
    }

    cooldownStore.set(key, now);
    return { allowed: true, retryAfterMs: 0 };
}

/**
 * Sanitize user input - remove dangerous characters, limit length
 */
function sanitizeInput(input, maxLength = 500) {
    if (typeof input !== 'string') return '';
    // Remove null bytes and control chars except newlines/tabs
    let cleaned = input.replace(/[\0\u0001-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    // Limit length
    if (cleaned.length > maxLength) cleaned = cleaned.slice(0, maxLength);
    return cleaned.trim();
}

/**
 * Validate WhatsApp JID format
 */
function isValidJid(jid) {
    if (!jid || typeof jid !== 'string') return false;
    return /^[\w\-]+@(s\.whatsapp\.net|g\.us|broadcast|newsletter)$/.test(jid);
}

/**
 * Generate a secure random token
 */
function generateToken(length = 32) {
    return crypto.randomBytes(length).toString('hex');
}

/**
 * Safe error message - doesn't leak internals to users
 */
function safeError(err, isOwner = false) {
    if (isOwner) return `❌ Error: ${err.message || 'Unknown error'}`;
    return '❌ Koi error aa gayi. Please try again later.';
}

module.exports = {
    checkRateLimit,
    checkCooldown,
    sanitizeInput,
    isValidJid,
    generateToken,
    safeError,
    rateLimitStore,
    cooldownStore,
    COMMAND_COOLDOWNS,
};
