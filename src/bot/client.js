const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
require('dotenv').config();

console.log('[INIT] Menyiapkan WhatsApp Client...');
const client = new Client({
    authStrategy: new LocalAuth({
        clientId: process.env.BOT_CLIENT_ID || "SisKA-BOT",
    }),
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

client.on('qr', qr => qrcode.generate(qr, { small: true }));
client.on('ready', () => console.log(`✅ [READY] Bot WA siap jalan (${process.env.BOT_CLIENT_ID}) 🚀`));

module.exports = client;
