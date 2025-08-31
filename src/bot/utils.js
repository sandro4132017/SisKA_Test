const fs = require('fs');
const path = require('path');

// kasih jeda biar lebih natural
async function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function kirimPesan(client, chatId, text) {
    try {
        const chat = await client.getChatById(chatId);
        await chat.sendStateTyping();
        const jedaRandom = Math.floor(Math.random() * 2000) + 1000;
        await delay(jedaRandom);
        await chat.clearState();
        await client.sendMessage(chatId, text);

        logToFile(chatId, 'KELUAR', text);
        console.log(`[KELUAR] Ke: ${chatId} | Pesan: ${text}`);
    } catch (error) {
        console.error(`Gagal mengirim pesan ke ${chatId}:`, error);
    }
}

function logToFile(number, type, text) {
    const logFile = path.join(__dirname, '../../logs', `${number}.log`);
    const logLine = `[${new Date().toISOString()}] [${type}] ${text}\n`;
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    fs.appendFileSync(logFile, logLine);
}

module.exports = { kirimPesan, logToFile };
