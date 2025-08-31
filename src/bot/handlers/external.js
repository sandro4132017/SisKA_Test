const { kirimPesan } = require('../utils');
const { helpdeskQueue } = require('./state');
const HELPDESK_GROUP_ID = process.env.HELPDESK_GROUP_ID;

module.exports = async function externalHandler(message, client) {
    const sender = message.from;
    const userMsg = message.body.trim();

    if (!helpdeskQueue[sender]) {
        await kirimPesan(client, sender,
            "Halo, terima kasih sudah menghubungi Helpdesk Biro Keuangan & BMN 🙏\n\n" +
            "Mohon sebutkan:\n1. Nama Lengkap\n2. Jabatan\n3. Unit Kerja"
        );
        helpdeskQueue[sender] = { step: 'identitas' };
        return true;
    }

    if (helpdeskQueue[sender].step === 'identitas') {
        await kirimPesan(client,sender, "Terima kasih. Silakan tuliskan pertanyaan Anda 🙌");
        helpdeskQueue[sender].step = 'pertanyaan-eksternal';
        return true;
    }

    if (helpdeskQueue[sender].step === 'pertanyaan-eksternal') {
        const pertanyaan = `📩 Pertanyaan dari *User Eksternal* (${sender}):\n${userMsg}`;
        const sentMsg = await kirimPesan(cclient, HELPDESK_GROUP_ID, pertanyaan);

        // simpan ID pesan forward
        helpdeskQueue[sender].lastForwardId = sentMsg.id._serialized;
        helpdeskQueue[sender].step = 'menunggu-jawaban';

        await kirimPesan(client, sender, "Pertanyaan Anda sudah kami teruskan ke tim Helpdesk. Mohon tunggu jawaban 🙏");
        return true;
    }

    return false;
};
