/**
 * .list Title | Section | Row1 | Row2 | Row3
 * Sends a list / single-select style menu
 */
async function listCommand(session, from, msg, args) {
    const sock = session.sock;
    const input = args.join(' ').trim();

    if (!input || !input.includes('|')) {
        return await sock.sendMessage(from, {
            text: '📋 *LIST COMMAND*\n\n' +
                  'Usage:\n' +
                  '`.list Title | ButtonText | Option1 | Option2 | Option3`\n\n' +
                  'Example:\n' +
                  '`.list Main Menu | Open | Song | Video | Status`\n\n' +
                  '_Options become selectable rows._'
        }, { quoted: msg });
    }

    const parts = input.split('|').map(p => p.trim()).filter(Boolean);
    if (parts.length < 3) {
        return await sock.sendMessage(from, {
            text: '❌ Need Title | ButtonText | at least 1 option'
        }, { quoted: msg });
    }

    const title = parts[0];
    const buttonText = parts[1];
    const rows = parts.slice(2).slice(0, 10).map((opt, i) => ({
        title: opt,
        rowId: `list_${i + 1}_${opt.replace(/\s+/g, '_').slice(0, 15)}`,
        description: `Option ${i + 1}`
    }));

    try {
        // Interactive single_select
        await sock.sendMessage(from, {
            text: title,
            footer: 'KING👑-BOT',
            title: title,
            buttonText: buttonText,
            sections: [
                {
                    title: 'Options',
                    rows
                }
            ]
        }, { quoted: msg });
    } catch (e1) {
        try {
            // Native flow single_select fallback
            await sock.sendMessage(from, {
                text: title,
                footer: 'KING👑-BOT',
                interactiveButtons: [
                    {
                        name: 'single_select',
                        buttonParamsJson: JSON.stringify({
                            title: buttonText,
                            sections: [
                                {
                                    title: 'Menu',
                                    rows: rows.map(r => ({
                                        id: r.rowId,
                                        title: r.title,
                                        description: r.description
                                    }))
                                }
                            ]
                        })
                    }
                ]
            }, { quoted: msg });
        } catch (e2) {
            // Text fallback
            const menu = rows.map((r, i) => `${i + 1}. ${r.title}`).join('\n');
            await sock.sendMessage(from, {
                text: `📋 *${title}*\n\n${menu}\n\n_Reply with number_`
            }, { quoted: msg });
        }
    }
}

module.exports = listCommand;
