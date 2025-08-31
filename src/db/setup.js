const db = require('./connection');

function initDB() {
    db.prepare(`
        CREATE TABLE IF NOT EXISTS pegawai (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nip TEXT,
            nama TEXT,
            subunit TEXT,
            jabatan TEXT,
            no_wa TEXT UNIQUE,
            email TEXT,
            atasan TEXT,
            no_wa_atasan TEXT,
            email_atasan TEXT
        )
    `).run();
}

module.exports = initDB;
