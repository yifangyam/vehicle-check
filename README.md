# Vehicle Checking — GitHub Pages + Cloudflare Workers + Lark Base

Project lookup sederhana: halaman publik statis di GitHub Pages, backend Worker untuk menjaga kredensial Lark, dan data dibaca langsung dari satu tabel Lark Base. Tidak ada database salinan.

## Isi project

- `index.html`, `style.css`, `script.js`: website publik.
- `config.js`: URL Worker (bukan secret).
- `worker/index.js`: API lookup ke Lark Base.
- `worker/wrangler.toml`: konfigurasi Worker.
- `.github/workflows/pages.yml`: deploy otomatis GitHub Pages setiap push ke `main`.

## 1. Siapkan Custom App Lark

1. Buka Lark Developer Console: https://open.larksuite.com/app
2. Buat Custom App, misalnya `Vehicle Checking`.
3. Di Permissions, aktifkan permission baca Bitable/Base records (read-only, misalnya `bitable:app:readonly`, sesuai opsi yang tersedia pada console).
4. Minta admin/owner melakukan approval jika diminta.
5. Tambahkan aplikasi sebagai collaborator pada Base yang berisi daftar kendaraan, dengan akses baca saja.
6. Catat App ID dan App Secret. Jangan commit atau mengirim App Secret ke GitHub/chat.

Pastikan aplikasi memiliki akses ke Base dan tabel yang benar.

## 2. Siapkan GitHub Pages

1. Buat repository GitHub, misalnya `vehicle-check`.
2. Upload semua isi folder project ini ke root repository.
3. Pastikan branch utama bernama `main`.
4. Buka Settings → Pages.
5. Pada Build and deployment, pilih **GitHub Actions**.
6. Push ke `main`; workflow `Deploy GitHub Pages` akan menerbitkan website.
7. URL umumnya `https://USERNAME.github.io/vehicle-check/` (atau `https://USERNAME.github.io/` untuk repository khusus username.github.io).

## 3. Deploy Cloudflare Worker

Install Node.js dan Wrangler pada komputer:

```bash
npm install -g wrangler
wrangler login
```

Masuk ke folder `worker`:

```bash
cd worker
```

Edit `wrangler.toml`:
- `ALLOWED_ORIGIN`: isi origin GitHub Pages tanpa path, contoh `https://USERNAME.github.io`.
- Sesuaikan semua `FIELD_*` agar sama persis dengan nama kolom/header di Lark Base.
- `SHOW_PHONE_PUBLICLY` tetap `false` kecuali organisasi secara sah menyetujui publikasi nomor telepon.

Masukkan kredensial sebagai secret (jangan taruh dalam wrangler.toml):

```bash
wrangler secret put LARK_APP_ID
wrangler secret put LARK_APP_SECRET
wrangler secret put LARK_APP_TOKEN
wrangler secret put LARK_TABLE_ID
```

Deploy:

```bash
wrangler deploy
```

Wrangler akan menampilkan URL Worker, misalnya `https://vehicle-check-api.NAMA_AKUN.workers.dev`.

## 4. Hubungkan frontend ke Worker

Edit `config.js` di root repository:

```js
window.APP_CONFIG = {
  API_BASE_URL: "https://vehicle-check-api.NAMA_AKUN.workers.dev"
};
```

Commit dan push perubahan. GitHub Actions akan deploy ulang website.

## 5. Uji

Cari nomor polisi yang diketahui ada di Base, misalnya `A-3266-HT`.

Jika gagal:
- `401/403`: periksa App ID/Secret, permission, approval, dan akses collaborator Base.
- `NOT_FOUND`: periksa app token, table ID, nama field, dan format nomor polisi.
- `Lark record search failed`: lihat logs Worker dengan `wrangler tail`.
- Cek region API. Default di project ini adalah `https://open.larksuite.com`. Ganti `LARK_API_BASE` jika tenant Anda menggunakan host/region lain.

## Catatan penting tentang nama kolom

File data contoh yang dikirim sebelumnya tidak menyertakan header kolom secara eksplisit. Maka nama default dalam `wrangler.toml` adalah asumsi berdasarkan label yang terlihat. Ubah ke nama kolom persis di Lark Base, termasuk spasi dan kapitalisasi.

## Privasi dan keamanan

- Jangan pernah menyimpan App Secret di file frontend, GitHub, atau `config.js`.
- Simpan secret hanya melalui `wrangler secret put`.
- Website ini dapat diakses publik. Nama pemegang dan divisi juga merupakan informasi personel; pastikan organisasi menyetujui field yang dipublikasikan.
- Nomor telepon dinonaktifkan secara default (`SHOW_PHONE_PUBLICLY = "false"`). Aktifkan hanya jika ada persetujuan dan dasar pemrosesan data yang sesuai.
- Endpoint contoh ini memiliki CORS allowlist, tetapi CORS bukan autentikasi dan tidak mencegah semua bot/penyalahgunaan. Untuk pemakaian luas, tambahkan Cloudflare rate limiting/WAF atau Turnstile.
- Gunakan permission read-only dan batasi akses app hanya ke Base yang diperlukan.
- API Base global default: `open.larksuite.com`; pastikan sesuai region akun.

## Cara kerja lookup

Browser mengirim nomor polisi ke Worker. Worker mengambil/caches tenant access token, menjalankan Records Search API dengan filter exact pada field nomor polisi, lalu mengembalikan field yang diizinkan. Jika ada lebih dari satu record cocok, sistem meminta pemeriksaan admin alih-alih memilih data secara acak.
