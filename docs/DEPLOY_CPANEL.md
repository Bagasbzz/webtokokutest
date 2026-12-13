# Deploy webtokoku ke cPanel (Setup Node.js App)

Panduan untuk tim hosting. Aplikasinya **Next.js 14 (Node.js)**, bukan PHP.
Database, login, dan storage tetap di **Supabase** (tidak ikut dipindah).
Yang di-deploy ke cPanel hanya aplikasi web-nya.

Repo: `Bagasbzz/webtokokutest`, branch `research-baseline`.

## 1. Buat aplikasi Node.js di cPanel

Menu **Setup Node.js App → Create Application**:

| Isian | Nilai |
|---|---|
| Node.js version | **20.x** (minimal 18.17) |
| Application mode | Production |
| Application root | folder repo, misal `webtokoku` |
| Application URL | `webtokoku.com` |
| Application startup file | **`server.js`** |

`server.js` sudah ada di root repo. Isinya menjalankan Next.js lewat
`next()` dan membaca `PORT` dari Passenger. Jangan pakai `next start` sebagai
startup file.

## 2. Environment variable: file `.env.production`

**Penting:** variabel `NEXT_PUBLIC_*` ditanam ke kode saat `npm run build`.
Kalau hanya diisi di form "Environment variables" cPanel, nilainya sering
tidak terbaca saat build lewat terminal/CI. Jadi simpan semua variabel di file
**`.env.production`** di Application root (file ini sudah di-`.gitignore`,
jangan di-commit). Next.js membacanya saat build dan saat jalan.

Daftar nama variabel lengkap ada di `.env.example`. Nilainya salin dari
Vercel → Project → Settings → Environment Variables (Production). Minimal:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_PRIMARY_DOMAIN=webtokoku.com
NEXT_PUBLIC_TENANT_SUBDOMAINS=true
NEXT_PUBLIC_WEBTOKOKU_ADMIN_WA=
RAJAONGKIR_API_KEY=
APICOID_API_KEY=
AI_PROVIDER=
AI_API_KEY=
AI_API_BASE_URL=
AI_MODEL=
BEHIND_CLOUDFLARE=
```

`BEHIND_CLOUDFLARE=true` hanya kalau domain diproksi Cloudflare.

### Foto upload disimpan di disk hosting

Di cPanel, foto produk/toko, QRIS, dan bukti bayar disimpan di disk server,
bukan di Supabase Storage:

```
STORAGE_DRIVER=local
UPLOAD_DIR=/home/USER/webtokoku-uploads
UPLOAD_SIGNING_SECRET=<string acak panjang>
```

- `UPLOAD_DIR` **harus di luar** Application root, supaya tidak ikut terhapus
  atau tertimpa saat deploy. Buat foldernya sekali:
  `mkdir -p /home/USER/webtokoku-uploads`.
- File disajikan aplikasi lewat `https://www.webtokoku.com/uploads/...`.
  Bukti bayar bersifat privat dan hanya bisa dibuka lewat link bertanda tangan
  dari dashboard seller.
- Masukkan folder `UPLOAD_DIR` ke backup rutin cPanel.
- Foto lama yang sudah ada di Supabase tetap tampil (URL-nya tidak berubah).

## 3. Build & deploy (manual atau CI/CD)

Lewat SSH di Application root:

```bash
source /home/USER/nodevenv/webtokoku/20/bin/activate   # path persis ada di halaman Node.js App
bash scripts/deploy-cpanel.sh
```

Script itu menjalankan: `git pull` → `npm install --include=dev` →
`npm run build` → `touch tmp/restart.txt` (restart Passenger).
Untuk CI/CD, cukup jalankan script yang sama setelah kode ter-update.
Variabel `CPANEL_NODEVENV` bisa diisi path nodevenv kalau CI tidak
mengaktifkannya sendiri.

Catatan:
- Pakai `npm install`, **bukan** `npm ci` (di CloudLinux `node_modules`
  adalah symlink ke nodevenv; `npm ci` menghapusnya).
- Build butuh ±2–3 GB RAM. Script memasang
  `NODE_OPTIONS=--max-old-space-size=3072`.
- `devDependencies` (TypeScript, Tailwind) wajib terpasang saat build.

## 4. Domain, subdomain toko, dan SSL

Setiap toko tampil di subdomain, misal `rotiren.webtokoku.com`, jadi butuh:

1. **DNS**: record `A` untuk `webtokoku.com`, `www`, dan **`*`** (wildcard)
   ke IP server cPanel.
2. **Wildcard subdomain** `*.webtokoku.com` di cPanel diarahkan ke aplikasi
   Node.js yang sama (document root/Application URL yang sama).
3. **SSL wildcard** untuk `*.webtokoku.com` + `webtokoku.com` + `www`.
   AutoSSL biasa tidak menerbitkan wildcard; perlu Let's Encrypt via DNS
   (DNS-01) atau sertifikat wildcard.
4. **Custom domain seller** (misal `tokoroti.com`): tambahkan sebagai
   addon/alias domain yang mengarah ke aplikasi yang sama + SSL-nya. Aplikasi
   otomatis mengenali domain itu (lihat `middleware.ts`).

`www.webtokoku.com` adalah domain utama aplikasi (dashboard, admin, login).

## 5. Pindah dari Vercel tanpa downtime

1. Deploy & tes dulu di cPanel memakai domain sementara / edit file `hosts`
   (`webtokoku.com`, `www.webtokoku.com`, satu subdomain toko).
2. Turunkan TTL DNS ke 300 detik sehari sebelumnya.
3. Ubah record DNS (`@`, `www`, `*`) ke IP cPanel.
4. Biarkan project Vercel tetap hidup 1–2 hari sebagai cadangan, lalu
   hapus domain dari Vercel.

Pengaturan yang **tidak perlu diubah** selama domain tetap `webtokoku.com`:
Supabase Auth (Site URL & Redirect URLs), Google OAuth, RajaOngkir.

## 6. Cek setelah live

- `https://www.webtokoku.com` → landing tampil.
- Login seller → `/dashboard` bisa dibuka.
- `https://<slug-toko>.webtokoku.com` → toko tampil dengan gembok SSL.
- Checkout toko dengan ongkir otomatis → tarif kurir keluar.
- Chat AI di toko → membalas.
- Upload foto produk di dashboard → tersimpan.

Log aplikasi: di halaman Setup Node.js App atau file `stderr.log` di
Application root.
