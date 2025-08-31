const fs = require('fs');
const path = require('path');
const initDB = require('./setup');
const { insertPegawai } = require('./pegawaiRepo');

initDB();

const jsonPath = path.join(__dirname, '../../database Pegawai Biro keuangan.json');
const rawData = fs.readFileSync(jsonPath, 'utf8');
const data = JSON.parse(rawData);

data.Internal.forEach(p => {
    insertPegawai(p);
});

console.log(`✅ Migrasi selesai! ${data.Internal.length} data pegawai berhasil dimasukkan ke SQLite.`);
