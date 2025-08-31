const { kirimPesan } = require('../utils');
const { pengajuanMap } = require('./state');
const { findPegawaiByWa, findAtasan } = require('../../db/pegawaiRepo');

module.exports = async function internalHandler(message, client) {
    const sender = message.from;
    const userMsg = message.body.trim();
    const pegawai = findPegawaiByWa(sender);

    if (!pegawai) return false;

    // Menu utama
    if (!pengajuanMap[sender] || userMsg.toLowerCase() === 'menu') {
        await kirimPesan(client,sender,
            `Halo ${pegawai.nama}! 👋\n` +
            `Silakan pilih menu:\n` +
            `1. Pengajuan Lembur\n` +
            `2. Pengajuan Cuti\n` +
            `3. Chat Helpdesk`
        );
        pengajuanMap[sender] = { step: 'menu', pegawai };
        return true;
    }

    // Pilihan menu
    if (pengajuanMap[sender].step === 'menu') {
        if (userMsg === '1') {
            await kirimPesan(client,sender, 'Silakan tuliskan alasan pengajuan lembur Anda.');
            pengajuanMap[sender] = { ...pengajuanMap[sender], step: 'alasan', jenis: 'Lembur' };
            return true;
        }
        if (userMsg === '2') {
            await kirimPesan(client, sender, 'Silakan tuliskan alasan pengajuan cuti Anda.');
            pengajuanMap[sender] = { ...pengajuanMap[sender], step: 'alasan', jenis: 'Cuti' };
            return true;
        }
        if (userMsg === '3') {
            await kirimPesan(client, sender, 'Silakan tuliskan pertanyaan Anda untuk Helpdesk.');
            return true; // dilempar ke helpdeskHandler
        }
    }

    // Isi alasan cuti/lembur
    if (pengajuanMap[sender].step === 'alasan') {
        const alasan = userMsg;
        const jenis = pengajuanMap[sender].jenis;
        const atasan = findAtasan(pegawai);

        if (!atasan) {
            await kirimPesan(client, sender, "❌ Maaf, data atasan Anda tidak ditemukan. Hubungi admin.");
            delete pengajuanMap[sender];
            return true;
        }

        pengajuanMap[sender] = {
            ...pengajuanMap[sender],
            step: 'menunggu-approval',
            alasan,
            atasan,
            jenis
        };

        const pesanAtasan =
            `📢 *Pengajuan ${jenis}*\n` +
            `Dari: ${pegawai.nama}\n` +
            `Alasan: ${alasan}\n\n` +
            `Balas pesan ini dengan:\n` +
            `1. Setuju ✅\n` +
            `2. Tidak Setuju ❌`;

        const sentMsg = await kirimPesan(client, atasan.no_wa + "@c.us", pesanAtasan);
        pengajuanMap[sender].forwardId = sentMsg.id._serialized;

        await kirimPesan(client, sender, `Pengajuan ${jenis} Anda sudah diteruskan ke atasan untuk persetujuan 🙏`);
        return true;
    }

    // --- Atasan balas pengajuan (pakai reply) ---
    if (message.hasQuotedMsg) {
        try {
            const quoted = await message.getQuotedMessage();

            const targetPengajuanKey = Object.keys(pengajuanMap).find(
                nomor => pengajuanMap[nomor].forwardId === quoted.id._serialized
            );

            if (targetPengajuanKey) {
                const pengajuan = pengajuanMap[targetPengajuanKey];
                const bawahanWa = pengajuan.pegawai.no_wa + "@c.us";

                if (userMsg === '1') {
                    let pesanPegawai = `✅ Pengajuan ${pengajuan.jenis} Anda telah *DISETUJUI* oleh atasan.`;

                    // tambahin link sesuai jenis
                    if (pengajuan.jenis === 'Lembur') {
                        pesanPegawai += `\n\nSilakan lanjutkan mengisi form laporan lembur di link berikut:\nhttps://docs.google.com/forms/d/e/1FAIpQLSdBIb4_YafMBUo-RWMfgl9oY_xRKr6E3_A3egH28emysYujKA/viewform`;
                    } else if (pengajuan.jenis === 'Cuti') {
                        pesanPegawai += `\n\nSilakan lanjutkan mengisi form pengajuan cuti di link berikut:\nhttps://forms.gle/1JJLAFTGCN1McEUJ7`;
                    }

                    await kirimPesan(client,bawahanWa, pesanPegawai);
                    await kirimPesan(client, sender, `[APPROVAL] Anda menyetujui ${pengajuan.jenis} dari ${pengajuan.pegawai.nama}`);
                } else if (userMsg === '2') {
                    await kirimPesan(client, bawahanWa, `❌ Pengajuan ${pengajuan.jenis} Anda *DITOLAK* oleh atasan.`);
                    await kirimPesan(client, sender, `[APPROVAL] Anda menolak ${pengajuan.jenis} dari ${pengajuan.pegawai.nama}`);
                } else {
                    await kirimPesan(client, sender, "Balas dengan *1* (setuju) atau *2* (tidak setuju).");
                    return true;
                }

                delete pengajuanMap[targetPengajuanKey];
                return true;
            }
        } catch (err) {
            console.error("[APPROVAL ERROR] Gagal proses reply atasan:", err);
        }
    }

    return false;
};
