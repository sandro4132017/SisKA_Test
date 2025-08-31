require('dotenv').config();
const { kirimPesan, logToFile } = require('./utils');
const { findPegawaiByWa, findAtasan } = require('../db/pegawaiRepo');

const pengajuanMap = {};
const helpdeskQueue = {};
const HELPDESK_GROUP_ID = process.env.HELPDESK_GROUP_ID; // ✅ configurable lewat .env

async function handleMessage(message, client) {
    const userMsg = message.body.trim();
    const sender = message.from;

    logToFile(sender, 'MASUK', userMsg);
    console.log(`[MASUK] Dari: ${sender} | Pesan: ${userMsg}`);

    const pegawai = findPegawaiByWa(sender);

    // =============================
    // FLOW INTERNAL
    // =============================
    if (pegawai) {
        // Menu utama
        if (!pengajuanMap[sender] || userMsg.toLowerCase() === 'menu') {
            await kirimPesan(sender, 
                `Halo ${pegawai.nama}! 👋\n` +
                `Silakan pilih menu:\n` +
                `1. Pengajuan Lembur\n` +
                `2. Pengajuan Cuti\n` +
                `3. Chat Helpdesk`
            );
            pengajuanMap[sender] = { step: 'menu', pegawai };
            return;
        }

        // Pilihan menu
        if (pengajuanMap[sender].step === 'menu') {
            if (userMsg === '1') {
                await kirimPesan(sender, 'Silakan tuliskan alasan pengajuan lembur Anda.');
                pengajuanMap[sender] = { ...pengajuanMap[sender], step: 'alasan', jenis: 'Lembur' };
                return;
            }
            if (userMsg === '2') {
                await kirimPesan(sender, 'Silakan tuliskan alasan pengajuan cuti Anda.');
                pengajuanMap[sender] = { ...pengajuanMap[sender], step: 'alasan', jenis: 'Cuti' };
                return;
            }
            if (userMsg === '3') {
                await kirimPesan(sender, 'Silakan tuliskan pertanyaan Anda untuk Helpdesk.');
                helpdeskQueue[sender] = { step: 'pertanyaan', pegawai };
                delete pengajuanMap[sender];
                return;
            }
        }

        // Isi alasan cuti/lembur
        if (pengajuanMap[sender].step === 'alasan') {
            const alasan = userMsg;
            const jenis = pengajuanMap[sender].jenis;
            const atasan = findAtasan(pegawai);

            if (!atasan) {
                await kirimPesan(sender, "❌ Maaf, data atasan Anda tidak ditemukan. Hubungi admin.");
                delete pengajuanMap[sender];
                return;
            }

            // Simpan state
            pengajuanMap[sender] = {
                ...pengajuanMap[sender],
                step: 'menunggu-approval',
                alasan,
                atasan
            };

            // Kirim ke atasan
            const pesanAtasan = 
                `📢 *Pengajuan ${jenis}*\n` +
                `Dari: ${pegawai.nama}\n` +
                `Alasan: ${alasan}\n\n` +
                `Balas dengan angka:\n` +
                `1. Setuju ✅\n` +
                `2. Tidak Setuju ❌`;

            await kirimPesan(atasan.no_wa + "@c.us", pesanAtasan);
            await kirimPesan(sender, `Pengajuan ${jenis} Anda sudah diteruskan ke atasan untuk persetujuan 🙏`);
            return;
        }

        // Cek apakah pesan datang dari ATASAN untuk approval
        const pengajuanDariBawahan = Object.values(pengajuanMap).find(
            p => p.atasan && (p.atasan.no_wa + "@c.us") === sender
        );

        if (pengajuanDariBawahan && ['1','2'].includes(userMsg)) {
            const { pegawai: bawahan, jenis } = pengajuanDariBawahan;
            const bawahanWa = bawahan.no_wa + "@c.us";

            if (userMsg === '1') {
                let pesanPegawai = `✅ Pengajuan ${jenis} Anda telah *DISETUJUI* oleh atasan.`;

                if (jenis === 'Lembur') {
                    pesanPegawai += `\n\nSilakan lanjutkan dengan mengisi form laporan hasil lembur di link berikut:\nhttps://docs.google.com/forms/d/e/1FAIpQLSdBIb4_YafMBUo-RWMfgl9oY_xRKr6E3_A3egH28emysYujKA/viewform`;
                } else if (jenis === 'Cuti') {
                    pesanPegawai += `\n\nSilakan lanjutkan dengan mengisi form pengajuan cuti di link berikut:\nhttps://forms.gle/1JJLAFTGCN1McEUJ7`;
                }

                await kirimPesan(bawahanWa, pesanPegawai);
                await kirimPesan(sender, `[APPROVAL] ✅ Anda menyetujui ${jenis} dari ${bawahan.nama}`);
            } else {
                await kirimPesan(bawahanWa, `❌ Pengajuan ${jenis} Anda *DITOLAK* oleh atasan.`);
                await kirimPesan(sender, `[APPROVAL] ❌ Anda menolak ${jenis} dari ${bawahan.nama}`);
            }

            // Hapus dari map
            delete pengajuanMap[bawahanWa];
            return;
        }
    }

    // =============================
    // FLOW EKSTERNAL (tidak ada di DB)
    // =============================
    if (!pegawai) {
        if (!helpdeskQueue[sender]) {
            await kirimPesan(sender, 
                "Halo, terima kasih sudah menghubungi Helpdesk Biro Keuangan & BMN 🙏\n\n" +
                "Mohon sebutkan:\n1. Nama Lengkap\n2. Jabatan\n3. Unit Kerja"
            );
            helpdeskQueue[sender] = { step: 'identitas' };
            return;
        }

        if (helpdeskQueue[sender].step === 'identitas') {
            await kirimPesan(sender, 
                "Terima kasih. Silakan tuliskan pertanyaan Anda, tim Helpdesk akan segera menanggapi 🙌"
            );
            helpdeskQueue[sender].step = 'pertanyaan-eksternal';
            return;
        }
    }

    // =============================
    // FLOW PESAN DARI GRUP HELPDESK
    // =============================
    if (sender.endsWith('@g.us') && sender === HELPDESK_GROUP_ID) {
        console.log(`[HELPDESK] Pesan dari grup helpdesk: ${userMsg}`);
        // TODO: bisa tambahin command @reply di sini
        return;
    }

    // =============================
    // Fallback
    // =============================
    await kirimPesan(sender, 'Perintah tidak dikenali. Ketik *menu* untuk kembali ke menu utama.');
}

module.exports = { handleMessage };
