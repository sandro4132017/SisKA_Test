const { kirimPesan } = require('../utils');
const { helpdeskQueue } = require('./state');
const { HELPDESK_GROUP_ID } = require('../config');
const { findPegawaiByWa } = require('../../db/pegawaiRepo');

module.exports = async function helpdeskHandler(message, client) {
    const sender = message.from;
    const userMsg = message.body.trim();
    const pegawai = findPegawaiByWa(sender);

    // ---------------------------
    // Cek apakah pesan datang dari grup Helpdesk
    // ---------------------------
    if (message.from.endsWith('@g.us') && message.hasQuotedMsg) {
        try {
            const quoted = await message.getQuotedMessage();

            // Cek apakah quoted message ini adalah pertanyaan user
            const targetUser = Object.keys(helpdeskQueue).find(
                nomor => helpdeskQueue[nomor].forwardId === quoted.id._serialized
            );

            if (targetUser) {
                const jawaban = userMsg;
                const identitas = helpdeskQueue[targetUser].identitas;

                // Kirim jawaban ke user
                const balasan = `Halo, berikut jawaban dari Helpdesk:\n\n${jawaban}`;
                await kirimPesan(client, targetUser, balasan, client);

                // Follow-up
                const followupMsg = `Apakah jawaban dari Helpdesk sudah cukup membantu?\n\n` +
                    `Jika sudah, silakan ketik *selesai*.\n` +
                    `Jika belum, pilih:\n` +
                    `1. Ajukan pertanyaan lanjutan\n` +
                    `2. Jadwalkan konsultasi di Biro Keuangan dan BMN`;

                await kirimPesan(client, targetUser, followupMsg, client);

                // Update state
                helpdeskQueue[targetUser].step = 'followup';

                // Konfirmasi ke grup
                await kirimPesan(client, HELPDESK_GROUP_ID, `✅ Jawaban sudah dikirim ke ${identitas}`, client);
                return true;
            }
        } catch (err) {
            console.error('[HELPDESK ERROR] Gagal proses reply di grup:', err);
        }
    }

    // ---------------------------
    // Flow EKSTERNAL (tidak ada di DB)
    // ---------------------------
    if (!pegawai) {
        if (!helpdeskQueue[sender]) {
            await kirimPesan(client, sender,
                "Halo, terima kasih sudah menghubungi Helpdesk Biro Keuangan & BMN 🙏\n\n" +
                "Mohon sebutkan:\n1. Nama Lengkap\n2. Jabatan\n3. Unit Kerja",
                client
            );
            helpdeskQueue[sender] = { step: 'identitas' };
            return true;
        }

        if (helpdeskQueue[sender].step === 'identitas') {
            helpdeskQueue[sender].identitas = userMsg;
            await kirimPesan(client, sender,
                "Terima kasih. Silakan tuliskan pertanyaan Anda, tim Helpdesk akan segera menanggapi 🙌",
                client
            );
            helpdeskQueue[sender].step = 'pertanyaan-eksternal';
            return true;
        }

        if (helpdeskQueue[sender].step === 'pertanyaan-eksternal') {
            // Teruskan pertanyaan ke grup
            const pertanyaan = `❓ Pertanyaan dari user EKSTERNAL:\nIdentitas: ${helpdeskQueue[sender].identitas}\n` +
                `Nomor: ${sender}\n\n${userMsg}`;

            const instruksi = "👉 Balas pesan ini dengan *reply* untuk menjawab pertanyaan user.";

            const sentMsg = await kirimPesan(client, HELPDESK_GROUP_ID, pertanyaan, client);
            await kirimPesan(client, HELPDESK_GROUP_ID, instruksi, client);

            helpdeskQueue[sender].step = 'menunggu-jawaban';
            helpdeskQueue[sender].forwardId = sentMsg.id._serialized;

            await kirimPesan(client, sender, "Pertanyaan Anda sudah diteruskan ke tim Helpdesk. Mohon tunggu 🙏", client);
            return true;
        }
    }

    // ---------------------------
    // Flow INTERNAL (pegawai pilih "Chat Helpdesk")
    // ---------------------------
    if (pegawai) {
        if (helpdeskQueue[sender]?.step === 'pertanyaan') {
            const pertanyaan = `❓ Pertanyaan dari *${pegawai.nama}* (INTERNAL)\nNomor: ${sender}\n\n${userMsg}`;
            const instruksi = "👉 Balas pesan ini dengan *reply* untuk menjawab pertanyaan pegawai.";

            const sentMsg = await kirimPesan(client, HELPDESK_GROUP_ID, pertanyaan, client);
            await kirimPesan(client, HELPDESK_GROUP_ID, instruksi, client);

            helpdeskQueue[sender].step = 'menunggu-jawaban';
            helpdeskQueue[sender].forwardId = sentMsg.id._serialized;
            helpdeskQueue[sender].identitas = pegawai.nama;

            await kirimPesan(client, sender, "Pertanyaan Anda sudah diteruskan ke tim Helpdesk. Mohon tunggu 🙏", client);
            return true;
        }
    }

    // ---------------------------
    // Follow-up setelah user dapat jawaban
    // ---------------------------
    if (helpdeskQueue[sender]?.step === 'followup') {
        if (userMsg.toLowerCase() === 'selesai') {
            await kirimPesan(client, sender, "Terima kasih telah menggunakan layanan Helpdesk 🙏", client);
            delete helpdeskQueue[sender];
            return true;
        }
        if (userMsg === '1') {
            await kirimPesan(client, sender, "Silakan tuliskan pertanyaan lanjutan Anda untuk Helpdesk.", client);
            helpdeskQueue[sender].step = 'pertanyaan';
            return true;
        }
        if (userMsg === '2') {
            await kirimPesan(client, sender,
                "Silakan tuliskan waktu/jadwal yang Anda inginkan untuk konsultasi. Tim kami akan segera menghubungi Anda.",
                client
            );
            helpdeskQueue[sender].step = 'jadwal';
            return true;
        }

        await kirimPesan(client, sender,
            "Pilihan tidak valid. Balas dengan:\n1. Ajukan pertanyaan lanjutan\n2. Jadwalkan konsultasi\nAtau ketik *selesai* jika sudah cukup.",
            client
        );
        return true;
    }

    if (helpdeskQueue[sender]?.step === 'jadwal') {
        await kirimPesan(client, sender,
            "Terima kasih, permintaan jadwal Anda sudah kami terima. Tim kami akan segera menghubungi Anda 🙌",
            client
        );

        const notif = `📅 Permintaan jadwal konsultasi dari ${helpdeskQueue[sender].identitas} (${sender}):\n${userMsg}`;
        await kirimPesan(client,HELPDESK_GROUP_ID, notif, client);

        delete helpdeskQueue[sender];
        return true;
    }

    return false;
};
