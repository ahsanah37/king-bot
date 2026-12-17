/**
 * .poll Question | Option1 | Option2 | Option3
 * Creates a native WhatsApp poll
 */
async function pollCommand(session, from, msg, args) {
    const sock = session.sock;
    const input = args.join(' ').trim();

    if (!input || !input.includes('|')) {
        return await sock.sendMessage(from, {
            text: '📊 *POLL COMMAND*\n\n' +
                  'Usage:\n' +
                  '`.poll Question | Option1 | Option2 | Option3`\n\n' +
                  'Example:\n' +
                  '`.poll Best language? | JS | Python | Go`\n\n' +
                  '_Minimum 2 options, maximum 12._'
        }, { quoted: msg });
    }

    const parts = input.split('|').map(p => p.trim()).filter(Boolean);
    if (parts.length < 3) {
        return await sock.sendMessage(from, {
            text: '❌ Need at least 1 question + 2 options.\nExample: `.poll Q? | A | B`'
        }, { quoted: msg });
    }

    const name = parts[0];
    const values = parts.slice(1).slice(0, 12);

    try {
        await sock.sendMessage(from, {
            poll: {
                name,
                values,
                selectableCount: 1
            }
        }, { quoted: msg });
    } catch (e) {
        console.error('Poll error:', e.message);
        await sock.sendMessage(from, {
            text: '❌ Poll send fail: ' + (e.message || 'Unknown error')
        }, { quoted: msg });
    }
}

module.exports = pollCommand;
