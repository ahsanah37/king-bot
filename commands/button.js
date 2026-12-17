/**
 * .button Title | Btn1 | Btn2 | Btn3
 * Sends interactive quick-reply style buttons (best-effort on official Baileys)
 */
const { generateWAMessageFromContent, proto } = require('@whiskeysockets/baileys');

async function buttonCommand(session, from, msg, args) {
    const sock = session.sock;
    const input = args.join(' ').trim();

    if (!input || !input.includes('|')) {
        return await sock.sendMessage(from, {
            text: '🔘 *BUTTON COMMAND*\n\n' +
                  'Usage:\n' +
                  '`.button Title text | Button1 | Button2 | Button3`\n\n' +
                  'Example:\n' +
                  '`.button Choose one | Yes | No | Maybe`\n\n' +
                  '_Max 3 buttons. Works best in private chat._'
        }, { quoted: msg });
    }

    const parts = input.split('|').map(p => p.trim()).filter(Boolean);
    if (parts.length < 2) {
        return await sock.sendMessage(from, {
            text: '❌ Need title + at least 1 button.\nExample: `.button Hello | OK`'
        }, { quoted: msg });
    }

    const title = parts[0];
    const btnTexts = parts.slice(1).slice(0, 3);

    try {
        // Try native interactive (works on many modded + some official paths)
        const buttons = btnTexts.map((text, i) => ({
            name: 'quick_reply',
            buttonParamsJson: JSON.stringify({
                display_text: text,
                id: `btn_${i + 1}_${text.replace(/\s+/g, '_').slice(0, 20)}`
            })
        }));

        await sock.sendMessage(from, {
            text: title,
            footer: 'KING👑-BOT',
            interactiveButtons: buttons
        }, { quoted: msg });

    } catch (e1) {
        try {
            // Fallback: classic buttons proto
            const legacyButtons = btnTexts.map((text, i) => ({
                buttonId: `btn_${i + 1}`,
                buttonText: { displayText: text },
                type: 1
            }));

            const buttonMessage = {
                text: title,
                footer: 'KING👑-BOT',
                buttons: legacyButtons,
                headerType: 1
            };

            await sock.sendMessage(from, buttonMessage, { quoted: msg });
        } catch (e2) {
            // Last fallback: numbered text menu
            const menu = btnTexts.map((t, i) => `${i + 1}. ${t}`).join('\n');
            await sock.sendMessage(from, {
                text: `🔘 *${title}*\n\n${menu}\n\n_Reply with number_`
            }, { quoted: msg });
        }
    }
}

module.exports = buttonCommand;
