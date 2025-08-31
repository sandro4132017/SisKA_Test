require('dotenv').config();
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { handleMessage } = require('./bot/handlers');
const { kirimPesan, logToFile } = require('./bot/utils');  // <- path diperbaiki
const initDB = require('./db/setup');

console.log('[INIT] Memulai bot SisKA...');

// Init DB
initDB();

// Init client WhatsApp
const client = new Client({
    authStrategy: new LocalAuth({ clientId: "SisKA-BOT" }),
    puppeteer: {
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--single-process',
            '--disable-gpu'
        ],
    },
    webVersionCache: {
        type: 'remote',
        remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html',
    }
});

client.on('qr', qr => {
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => console.log('✅ [READY] Bot SisKA siap Broer! 🚀'));
client.on('disconnected', reason => console.log(`[WA] Bot disconnect! Alasan: ${reason}`));

client.on('message', async message => {
    await handleMessage(message, client);
});

console.log('[INIT] Memulai inisialisasi WhatsApp Client...');
client.initialize();

process.on('unhandledRejection', (reason, promise) => {
    console.error('[FATAL] Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
    console.error('[FATAL] Uncaught Exception:', error);
    process.exit(1);
});
