const db = require('./connection');

function insertPegawai(data) {
    const stmt = db.prepare(`
        INSERT OR IGNORE INTO pegawai
        (nip, nama, subunit, jabatan, no_wa, email, atasan, no_wa_atasan, email_atasan)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
        data.nip,
        data["Nama Pegawai"],
        data.SUBUNIT,
        data.Jabatan,
        data["No. HP (WA) aktif"],
        data["E-mail aktif"],
        data.ATASAN,
        data["NO HP ATASAN"],
        data["EMAIL ATASAN"]
    );
}

function findPegawaiByWa(wa) {
    const no_wa = wa.replace('@c.us', '');
    return db.prepare('SELECT * FROM pegawai WHERE no_wa = ?').get(no_wa);
}

function findAtasan(pegawai) {
    if (!pegawai) return null;
    return db.prepare('SELECT * FROM pegawai WHERE no_wa = ?').get(pegawai.no_wa_atasan);
}

module.exports = { insertPegawai, findPegawaiByWa, findAtasan };
