ARA Hunter Auto Updater Add-on

Tujuan:
File ini menambah sistem update otomatis agar data tidak perlu input manual.

Isi penting:
- netlify/functions/update-stockbit.js
- netlify/functions/scheduled-update-stockbit.js
- package.json
- netlify.toml
- supabase-setup-auto-update.sql

Langkah 1 - Supabase:
Jalankan supabase-setup-auto-update.sql di Supabase SQL Editor.
Catatan: script ini akan drop ulang table stockbit_screener_live. Jalankan hanya jika kamu siap menghapus data dummy/manual.

Langkah 2 - Gabungkan ke project web:
Copy folder netlify, file package.json, dan netlify.toml ke folder project web kamu.
Kalau sudah ada netlify.toml, gabungkan bagian ini:

[functions."scheduled-update-stockbit"]
  schedule = "*/5 2-3 * * 1-5"

Langkah 3 - Environment Variables di Netlify:
SUPABASE_URL=https://bsgbtgtlznjkajwzbmre.supabase.co
SUPABASE_SERVICE_ROLE_KEY=isi secret key Supabase
SUPABASE_TABLE=stockbit_screener_live

Tambahan untuk Stockbit:
STOCKBIT_API_URL=endpoint API Stockbit legal/resmi yang kamu punya
STOCKBIT_TOKEN=token jika endpoint butuh token
STOCKBIT_AUTH_HEADER=Authorization
STOCKBIT_AUTH_PREFIX=Bearer

Langkah 4 - Test:
Buka:
https://domain-kamu.netlify.app/.netlify/functions/update-stockbit

Kalau berhasil:
{
  "ok": true,
  "message": "Update data berhasil."
}

Kalau belum berhasil:
Baca field "message". Biasanya karena STOCKBIT_API_URL belum diisi atau format response endpoint berbeda.

Jadwal auto update:
"*/5 2-3 * * 1-5"
Artinya setiap 5 menit, Senin sampai Jumat, pukul 02:00 sampai 03:59 UTC.
Kira-kira 09:00 sampai 10:59 WIB.

Penting:
Sistem ini tidak scraping. Sistem hanya membaca endpoint/API yang kamu isi sendiri secara legal.
