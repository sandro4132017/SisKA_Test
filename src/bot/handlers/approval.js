const { kirimPesan } = require('../utils');
const { findAtasan } = require('../../db/pegawaiRepo');
const { pengajuanMap } = require('./state');

module.exports = async function approvalHandler(message, client) {
    const sender = message.from;
    const userMsg = message.body.trim();

    // Cek apakah ada pengajuan yang menunggu alasan
    if (pengajuanMap[sender] && pengajuanMap[sender].step === 'alasan') {
        const alasan = userMsg;
        const jenis = pengajuanMap[sender].jenis;
        const pegawai = pengajuanMap[sender].pegawai;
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
            atasan
        };

        const pesanAtasan =
            `📢 *Pengajuan ${jenis}*\n` +
            `Dari: ${pegawai.nama}\n` +
            `Alasan: ${alasan}\n\n` +
            `Balas dengan angka:\n` +
            `1. Setuju ✅\n` +
            `2. Tidak Setuju ❌`;

        await kirimPesan(client, atasan.no_wa + "@c.us", pesanAtasan);
        await kirimPesan(client, sender, `Pengajuan ${jenis} Anda sudah diteruskan ke atasan untuk persetujuan 🙏`);
        return true;
    }

    // Cek apakah pesan ini balasan dari atasan
    const pengajuanDariBawahan = Object.values(pengajuanMap).find(
        p => p.atasan && (p.atasan.no_wa + "@c.us") === sender
    );

    if (pengajuanDariBawahan && ['1', '2'].includes(userMsg)) {
        const { pegawai, jenis } = pengajuanDariBawahan;
        const bawahanWa = pegawai.no_wa + "@c.us";

        if (userMsg === '1') {
            let pesanPegawai = `✅ Pengajuan ${jenis} Anda telah *DISETUJUI* oleh atasan.`;

            if (jenis === 'Lembur') {
                pesanPegawai += `\n\nSilakan isi form laporan lembur:\nhttps://docs.google.com/forms/d/e/1FAIpQLSdBIb4_YafMBUo-RWMfgl9oY_xRKr6E3_A3egH28emysYujKA/viewform`;
            } else if (jenis === 'Cuti') {
                pesanPegawai += `\n\nSilakan isi form cuti:\nhttps://forms.gle/1JJLAFTGCN1McEUJ7`;
            }

            await kirimPesan(client, bawahanWa, pesanPegawai);
            await kirimPesan(client, sender, `[APPROVAL] ✅ Anda menyetujui ${jenis} dari ${pegawai.nama}`);
        } else {
            await kirimPesan(client, bawahanWa, `❌ Pengajuan ${jenis} Anda *DITOLAK* oleh atasan.`);
            await kirimPesan(client, sender, `[APPROVAL] ❌ Anda menolak ${jenis} dari ${pegawai.nama}`);
        }

        delete pengajuanMap[bawahanWa];
        return true;
    }

    return false;
};
