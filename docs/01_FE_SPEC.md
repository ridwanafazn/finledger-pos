# 01. Frontend Specification — zLedger

> Dokumen ini adalah **single source of truth** untuk UI/UX dan integrasi API.
> Jika ada konflik dengan `README.md` atau instruksi lain, dokumen ini yang menang.
> Jangan menambah endpoint, field response, atau fitur di luar dokumen ini.

---

## 1. Konteks & Tujuan

Web kiosk **zLedger** di atas **FinLedger Engine** (backend double-entry ledger berkonkurensi tinggi).
Tujuan utama: **demonstrasi ke tech recruiter** bahwa backend sanggup menangani idempotency,
multi-tender, dan konkurensi, lewat kiosk belanja yang memperlihatkan jurnal dua sisi.

Arah visual: **Label Rak**, yaitu label harga di rak supermarket. Harga dibaca lebih dulu, dan
kuning label dipakai untuk harga, header, serta pilihan yang sedang aktif.

---

## 2. Prinsip Desain

1. **Punya wajah sendiri.** Tanpa gradient, kartu berikon seragam, atau promo palsu. Yang menonjol hanya harga dan jurnal.
2. **Mobile-first.** Layout disusun dari 375px ke atas, bukan hasil mengecilkan desktop.
3. **Selalu light mode.** Tidak ada panel gelap, gradient, emoji, atau simbol dekoratif seperti `&`, `%`, `#`, `:` di dalam copy. Gunakan kata: "dan", "persen".
4. **Minimal noise.** Tanpa badge dekoratif yang tidak informatif.
5. **Jujur pada data.** Jangan mengklaim sesuatu (mis. "cached response") yang tidak dikirim backend.
6. **State lengkap.** Setiap data punya 4 kondisi: `loading` (skeleton), `empty`, `error`, `success`.

---

## 3. Tipografi

- Font tunggal: **Archivo** lewat `next/font/google` (`display: swap`, subset `latin`, axis `wdth`),
  diekspos sebagai `--font-archivo`. ID transaksi memakai `ui-monospace`.
- Harga rak memakai lebar 75% dan weight 800, dengan "Rp" dan tiga digit terakhir lebih kecil.
- Teks terkecil 13px (`text-xs`); teks bantu 15px (`text-sm`); isi dan input 16px.
- Semua angka uang memakai `tabular-nums` dan selalu menyebut satuannya (`Rp` atau `poin`).

---

## 4. Warna & Token

Semua nilai ada di `@theme` pada `src/app/globals.css`. Komponen hanya memakai token.

| Token | Nilai | Pemakaian |
|---|---|---|
| `label` / `label-hover` | `#FFCF1A` / `#F5C000` | Header, harga rak, pilihan aktif |
| `ink-900` / `ink-700` | `#1B1A17` / `#3B392F` | Teks utama, tombol utama dan hover |
| `ink-500` | `#5D5A50` | Teks sekunder |
| `surface` / `surface-muted` | `#FFFFFF` / `#F5F4EF` | Latar |
| `border` | `#DEDBD0` | Garis pemisah |
| `control` | `#8A8678` | Tepi input dan tombol (kontras 3:1) |
| `idr` / `poin` | `#00696B` / `#B53A12` | Satu warna per mata uang di semua layar |
| `ok` / `danger` | `#1D6B3A` / `#B3141A` | Status, selalu disertai ikon atau kata |
| `focus` | `#1557FF` | Garis fokus keyboard 3px |

Aturan:
- Semua halaman terang. Tidak ada theme toggle.
- Warna mengikuti mata uang, bukan debit/kredit. Debit dan kredit dibedakan oleh sisi dan kata.
- Kontras teks minimum WCAG AA (4.5:1). Warna tidak pernah menjadi satu-satunya penanda.

---

## 5. Bentuk

- Radius 4px untuk kontrol dan 8px untuk panel. Tanpa shadow dan tanpa glass.
- Kartu hanya untuk label produk, panel keranjang, dan panel jurnal. Daftar lain memakai garis pemisah.
- Logo: huruf Z dari satu keping yang dipakai dua kali, keping kedua diputar setengah lingkaran: debit dan kredit yang selalu sama besar (`brand-mark.tsx`, `icon.svg`).
- Splash: sekitar 1,2 detik, sekali per tab, dari CSS saja (`splash.tsx`). Ketukan atau tombol apa pun mengakhirinya, dan tidak diputar bila pengguna meminta gerak dikurangi. Saat pindah halaman hanya logo di header yang menyatu lagi (260 ms), tanpa menahan halaman.
- Ikon `lucide-react` di navigasi, kategori, saldo, jenis transaksi, dan tab bukti. Selalu ditemani teks.
- Foto produk asli dimuat lewat URL dengan `next/image`; bila gagal, tampil ikon. Sumber dan lisensi ada di `README.md`.
- Target sentuh minimal 44px.

---

## 6. Responsif

| Lebar | Layout |
|---|---|
| `< 1024px` | Navigasi bawah (`Belanja` / `Riwayat` / `Akun`), bar keranjang, checkout dalam bottom sheet, jurnal terbuka di dalam daftar |
| `≥ 1024px` | Navigasi di header, keranjang menetap di kanan rak, jurnal di panel samping |

Larangan:
- Jangan menampilkan dua kolom yang di-squash di mobile.
- Jangan ada horizontal scroll pada halaman.
- Navigasi bawah wajib memberi `padding-bottom: env(safe-area-inset-bottom)`.

---

## 7. Motion & Kursor

Hanya CSS, tanpa library animasi.

| Interaksi | Perilaku |
|---|---|
| Jurnal muncul | Bar sisi keluar lalu sisi masuk, `550ms` |
| Sheet dibuka | Naik dan muncul, `220ms` |
| Hover / tekan | Perubahan warna `150ms`; label produk sedikit mengecil saat ditekan |
| Skeleton | Pulse, tanpa layout shift |

`prefers-reduced-motion` mematikan semua gerakan di atas.

Kursor: `pointer` pada yang bisa diklik, `text` pada input, `not-allowed` pada yang nonaktif,
`progress` selama proses berjalan (`aria-busy`).

---

## 8. Struktur Halaman

Semua halaman selain `/login` dan `/daftar` berbagi satu kerangka: header kuning dengan saldo dan A-Poin,
navigasi Belanja / Riwayat / Akun, dan satu `WalletProvider`.

### 8.1 Belanja `/`

1. **Pencarian dan kategori**, menempel di atas saat digulir.
2. **Rak**: grid foto dan label harga dari katalog statis. Seluruh label adalah tombol tambah.
3. **Tukar A-Poin**: voucher aktif; tidak ditampilkan bila kosong.
4. **Keranjang dan checkout**: isi keranjang bertahan saat berpindah halaman, tetapi hilang saat reload.
5. **Struk**: jurnal asli dari `GET /ledger/transactions/{id}` dan status poin.

### 8.1a Daftar `/daftar`

Tiga isian: username, password, dan nama (boleh kosong). Batasnya sama dengan backend dan kesalahan muncul
di bawah isiannya. Setelah berhasil, pengguna langsung masuk. Bila jawaban backend hilang, layar mengatakan
akun mungkin sudah dibuat, bukan gagal.

### 8.1b Pencairan ke toko `/settlement`

Khusus admin, dibuka dari halaman Akun. Alurnya hitung, buat batch, lalu bayar dengan konfirmasi. Periode
yang disarankan adalah rentang tertua yang belum masuk batch dan ada penjualannya, dihitung sejak akun toko dibuka
sampai satu menit lalu. Periode batch yang dibatalkan ikut ditawarkan lagi. Satu batch memakai satu key bayar; bila jawabannya
hilang, layar membaca ulang status batch sebelum menampilkan hasil. Bila saldo toko kurang karena pengembalian yang
datang belakangan, layar menyarankan batch dibatalkan lalu dihitung lagi.

### 8.1c Pengembalian `/pengembalian`

Khusus admin. Daftar belanja (`referenceType=PAYMENT`) dengan pencarian username lengkap. Dialognya menampilkan
jurnal belanja, meminta alasan, lalu konfirmasi. Yang dikembalikan selalu seluruh pembayaran, dan poinnya ikut
ditarik. Bila jawabannya hilang, layar membaca `reversedById` sebelum menampilkan hasil. Jenis jurnal lain
sengaja tidak ditawarkan.

### 8.1d Pengguna `/pengguna`

Khusus admin. Daftar akun dengan pencarian, filter peran, dan filter status; tambah akun; aktifkan atau nonaktifkan
dengan konfirmasi. Akun sendiri tidak bisa dinonaktifkan.

Reset password menampilkan password sementara satu kali, dengan tombol salin. Bila jawabannya hilang, layar meminta
admin me-reset sekali lagi. Saat masuk dengan password sementara, `/login` langsung berganti ke form password baru;
password sementaranya hanya disimpan di memori halaman.

### 8.1e Voucher `/voucher`

Khusus admin. Voucher baru disimpan sebagai draf, lalu diaktifkan dari dialognya; penukaran bisa dihentikan dan
diaktifkan lagi. Status yang ditampilkan dihitung dari status, kuota, dan periode, karena backend tetap menyebut `ACTIVE`
setelah kuota habis atau periode lewat. Bila jawaban backend hilang, layar mencari voucher itu atau membaca ulang
statusnya sebelum menampilkan hasil. Voucher adalah hadiah barang, belum bisa dipakai sebagai potongan harga saat checkout.

### 8.2 Akun `/akun`

Profil dari `GET /auth/me`, tautan ke riwayat dan pusat bukti, serta tombol keluar. Ganti password meminta password sekarang dan yang
baru; perangkat ini tetap masuk, perangkat lain keluar. Bila jawabannya hilang, layar mencoba masuk dengan password baru.
Alamat lama `/?panel=akun` dialihkan ke sini.

### 8.3 Riwayat `/ledger`

1. Daftar dari `GET /ledger/transactions`, terbaru di atas. "Muat lebih banyak" sampai 100 transaksi.
2. Jurnal dua sisi: **Keluar (debit)** dan **Masuk (kredit)**, dikelompokkan per mata uang,
   dengan selisih yang dihitung dari entri.
3. `?tx={id}` membuka transaksi tertentu, termasuk yang belum ada di daftar.
4. Admin melihat transaksi semua akun, jadi tiap baris dan detailnya menyebut pemilik dompet (`ownerId`).
5. Nominal `REFUND` tidak ditulis di daftar karena ringkasan backend tidak menyebut mata uangnya.

### 8.4 Halaman `/proof` (terpisah, light)

Halaman bukti teknis dengan empat tab:

1. **Idempotency** — lima request identik dengan satu key, ditambah satu replay
   setelah burst. Menampilkan status tiap request, jumlah transaksi unik, delta saldo,
   dan isi cache Redis lewat `GET /admin/idempotency`.
2. **Concurrency** — dua puluh pemilik menukar voucher berkuota lima secara bersamaan.
   Menampilkan jumlah berhasil, ditolak, dan sisa kuota.
3. **Integrity** — `POST /reconciliation/runs`, menampilkan `BALANCED`,
   jumlah akun, temuan saldo, jurnal tidak seimbang, dan total selisih.
4. **System** — metrik dari `/actuator/prometheus` lewat BFF `GET /api/metrics`:
   checkout, HTTP, connection pool, heap JVM, Kafka, dan selisih rekonsiliasi.

---

## 9. Integrasi API

Base URL: `process.env.NEXT_PUBLIC_API_URL` (fallback `http://localhost:8080/api/v1`).
Semua path di bawah **relatif terhadap base URL**. Sumber: `GET /v3/api-docs` (OpenAPI 3.0.1).

Transport: browser memanggil **same-origin** `/api/backend/*`, lalu route handler
`src/app/api/backend/[...path]/route.ts` meneruskan ke upstream. Ini menghindari CORS
(backend hanya mengizinkan origin tertentu) dan membuat app jalan di port berapa pun.
`NEXT_PUBLIC_API_DIRECT=true` memaksa panggilan langsung ke upstream.

Autentikasi: **JWT Bearer wajib** (`components.securitySchemes.bearerAuth`, global).
Token disimpan di `localStorage` dan dipasang oleh request interceptor.

| Method | Path | Idempotency Key | Fungsi |
|---|---|---|---|
| `POST` | `/auth/register` | tidak | Buat akun CUSTOMER beserta dompetnya |
| `POST` | `/auth/login` | tidak | Tukar username/password → access + refresh token |
| `POST` | `/auth/refresh` | tidak | Perpanjang sesi (§9.4) |
| `POST` | `/auth/logout` | tidak | Cabut refresh token |
| `GET` | `/settlements`, `/settlements/{id}`, `/settlements/preview` | tidak | Daftar, detail, dan hitungan batch toko (ADMIN) |
| `POST` | `/settlements`, `/settlements/{id}/pay`, `/settlements/{id}/cancel` | ya | Buat, bayar, atau batalkan batch (ADMIN) |
| `POST` | `/auth/change-password` | tidak | Ganti password, dapat sesi baru |
| `GET` | `/auth/me` | tidak | Profil user aktif |
| `GET` | `/ledger/accounts` | tidak | Daftar akun (paginated, `page`/`size`/`sort`) |
| `POST` | `/ledger/accounts` | **header** | Buat akun |
| `GET` | `/ledger/accounts/{accountId}/balance` | tidak | Saldo terkini (lightweight) |
| `GET` | `/ledger/accounts/{accountId}/mutations` | tidak | Mutasi per akun (paginated) |
| `POST` | `/ledger/checkout` | **header + body** | Checkout multi-tender |
| `GET` | `/ledger/transactions` | tidak | Daftar transaksi jurnal (paginated) |
| `GET` | `/ledger/transactions/{id}` | tidak | Jurnal lengkap, kedua sisi |
| `GET` | `/vouchers` | tidak | Daftar voucher (`activeOnly`, `status`) |
| `POST` | `/vouchers/{voucherId}/redeem` | **header** | Redeem voucher atomik (kuota + poin) |
| `POST` | `/vouchers`, `PATCH /vouchers/{id}/status` | **header** | Kelola voucher di `/voucher`; voucher uji untuk `/proof` |
| `POST` / `GET` | `/reconciliation/runs` | header untuk `POST` | Rekonsiliasi di `/proof` |
| `POST` | `/ledger/transactions/{id}/reverse` | ya | Kembalikan satu belanja (ADMIN) |
| `GET` | `/users`, `/users/{id}` | tidak | Daftar dan detail akun (ADMIN) |
| `POST`, `PATCH` | `/users`, `/users/{id}/status` | ya | Tambah akun, aktifkan, atau nonaktifkan (ADMIN) |
| `POST` | `/users/{id}/password-reset` | tidak | Password sementara; tiap panggilan membuat yang baru (ADMIN) |
| `GET` | `/admin/outbox`, `/admin/outbox/summary`, `/admin/idempotency` | tidak | Inspeksi di `/proof` |

Catatan kontrak yang **wajib** diikuti:

- `POST /ledger/checkout` membutuhkan `idempotencyKey` **di dalam body** (required) **dan**
  header `X-Idempotency-Key`. Kirim UUID yang sama di keduanya.
- `POST /vouchers/{voucherId}/redeem` memakai body `{ ownerId }` + header `X-Idempotency-Key`.
- Pagination: `page` (0-based), `size` (maks 100), `sort` (`field,direction`).
  Response: `{ content, page, sort, filters }`.
- `GET /ledger/transactions` mendukung filter `referenceType`, `accountId`, `from`, `to`.

### 9.1 Idempotency

- Setiap `POST`/`PATCH` di luar `/auth/*` **wajib** mengirim header `X-Idempotency-Key` berisi UUID v4.
- Generator: `crypto.randomUUID()`.
- Key dibuat **sekali per aksi bisnis**, bukan per request. Pembayaran yang belum jelas hasilnya
  memakai key lama saat dikirim ulang (§10.2). Untuk stress test 5x, kelima request memakai key yang sama.
- Key yang sudah terpakai tidak boleh dipakai ulang untuk aksi berbeda.

### 9.2 Error Handling (RFC 7807)

- Response error: `Content-Type: application/problem+json` (sesuai deskripsi API).
  Sebagian handler masih mengirim `application/json`, jadi interceptor **menerima keduanya**.
- Bentuk: `{ type, title, status, detail, instance, errorCode }`.
- Interceptor Axios wajib menormalkan error menjadi:
  ```ts
  type ApiProblem = {
    status: number;
    title: string;
    detail?: string;
    errorCode?: string;
    instance?: string;
  };
  ```
- Ditampilkan lewat **Sonner toast** (bukan `alert()`), dengan judul = `title`, deskripsi = `detail`,
  dan `errorCode` ditampilkan kecil/mono bila ada.
- Pemetaan pesan manusiawi per `errorCode` disimpan di `src/lib/error-copy.ts`.
  **Jangan mengarang kode**; tambahkan entri hanya setelah kode tersebut benar-benar muncul dari backend.
- Fallback bila body bukan problem+json: `title` = "Terjadi kesalahan", `detail` = pesan jaringan/status.
- `401` (selain dari `/auth/*`) → perpanjang sesi lalu ulangi request (§9.4). Bila ditolak, hapus sesi dan arahkan ke `/login`.
- Setiap response membawa `X-Request-ID`; boleh ditampilkan di detail error untuk penelusuran.

### 9.3 Kontrak Data

- Waktu dari backend adalah **UTC tanpa offset**. Uraikan lewat `src/lib/format.ts`, jangan `new Date()` langsung.
- Nama field mengikuti response backend apa adanya. **Jangan menebak.**
- Tipe didefinisikan di `src/types/api.ts`, diverifikasi lewat Swagger dan tab Network.
- Bila field opsional tidak ada, UI harus tetap aman (opsional chaining + fallback `—`).

Tipe inti yang sudah terverifikasi:

| Schema | Field |
|---|---|
| `AccountResponse` | `id, ownerId, accountName, accountType, currency, balance, openingBalance, status, version, createdAt, updatedAt` |
| `BalanceResponse` | `accountId, ownerId, currency, balance, status, asOf` |
| `MutationResponse` | `id, transactionId, accountId, entryType, amount, description, createdAt` |
| `TransactionSummaryResponse` | `id, idempotencyKey, referenceType, description, createdAt, entryCount, totalAmount` |
| `CheckoutRequest` | `ownerId, merchantId, totalAmount, tenders[], idempotencyKey, currency` |
| `TenderDetail` | `currency, amount, description` |
| `CheckoutResponse` | `transactionId, ownerId, merchantId, currency, totalAmount, balanceRemaining, pointsEarned, processedAt, status` |
| `VoucherResponse` | `id, code, name, description, pointsCost, totalQuota, remainingQuota, startsAt, endsAt, status, version` |
| `VoucherRedemptionResponse` | `voucherId, voucherCode, ownerId, transactionId, pointsSpent, remainingQuota, redeemedAt, status` |
| `AuthLoginResponse` | `accessToken, tokenType, expiresInSeconds, refreshToken, username, roles[]` |

Enum: `currency` = `IDR | A_POIN`; `entryType` = `DEBIT | CREDIT`;
`referenceType` = `PAYMENT | REDEMPTION | REFUND | REWARD | SETTLEMENT`;
`accountType` = `ASSET | LIABILITY | REVENUE | EXPENSE`;
`status` akun = `ACTIVE | SUSPENDED | CLOSED`.

### 9.4 Perpanjangan Sesi

- Refresh token hanya berlaku sekali, jadi perpanjangan berjalan satu per satu, juga antar-tab
  (`navigator.locks`). Request lain yang gagal bersamaan memakai sesi baru yang sama.
- Request diulang satu kali dengan header yang sama, termasuk `X-Idempotency-Key`.
- Bila backend tidak menjawab saat perpanjangan, sesi tetap disimpan dan error ditampilkan.
- Keluar memanggil `POST /auth/logout` untuk mencabut refresh token.

---

## 10. Spesifikasi Fitur Kunci

### 10.1 Wallet Balances
- Fetch awal saat mount, refetch setelah checkout/redeem sukses.
- Skeleton kartu saat loading; jangan menampilkan `0` palsu sebelum data datang.
- Sumber: `GET /ledger/accounts?ownerId=` dengan username sendiri; sesi `ADMIN` memakai
  `NEXT_PUBLIC_OWNER_ID`.

### 10.2 Multi-Tender Checkout
- Keranjang berisi produk statis; total dihitung dari harga × qty.
- Pilihan A-Poin: Tidak, Separuh, Semua, atau Atur. Batasnya `min(total, saldo poin)`; IDR dihitung otomatis `total - poin`.
- Payload: `ownerId`, `merchantId`, `totalAmount`, `currency`, `tenders[]`, `idempotencyKey`.
- `currency` = mata uang tender terbesar; header `X-Idempotency-Key` = `idempotencyKey` body.
- Setelah sukses: struk dengan jurnal, barang yang dibayar keluar dari keranjang, saldo di-refresh.
- Setelah ditolak (`4xx`): sheet tetap terbuka, pesan error inline, percobaan berikutnya memakai key baru.
- Tanpa jawaban pasti (timeout, `5xx`, `IDEMPOTENCY_REJECTED`): panel "Pembayaran belum pasti" menggantikan
  keranjang. Request disimpan di `localStorage` sebelum dikirim, jadi tetap ada setelah halaman dimuat ulang.
  - **Selesaikan pembayaran** mengirim ulang request dan key yang sama. Backend menagih satu key paling banyak sekali.
  - **Batalkan pembayaran** baru bisa dua menit setelah percobaan terakhir, dan hanya bila key tidak ada di ledger.
  - Selama panel ini terbuka, pembayaran baru tidak bisa dimulai.

> Catatan backend: setiap mata uang di `tenders[]` didebit dari akunnya masing-masing dan
> dikreditkan ke akun merchant dengan mata uang yang sama, dalam satu transaksi.

### 10.2b A-Poin dari Belanja
- Sheet checkout menampilkan perkiraan `floor(IDR / 1000)` poin.
- `pointsEarned` dikreditkan asinkron: struk menampilkan "sedang dikirim",
  mencari jurnal `REWARD` transaksi itu beberapa kali selama sekitar 22 detik, lalu menulis "sudah masuk" atau "belum masuk" apa adanya.

### 10.3 Stress Test "Simulate Bad Network (Fire 5x)"
- Satu key dibuat sekali; 5 request `POST /ledger/checkout` identik dikirim via `Promise.allSettled`.
- Panel hasil menampilkan per request: index, status, durasi, dan `errorCode` bila gagal.
- Verifikasi akhir: saldo hanya berubah **sekali** dan audit tidak menampilkan duplikat.
- Jangan menulis klaim "response di-cache" kecuali backend memang mengirim penanda replay.

### 10.4 Riwayat
- Lihat §8.3. Daftar dimuat ulang setiap kali dompet di-refresh.

### 10.5 Redeem
- Tombol "Tukar" dengan status proses dan toast hasil. Satu akun hanya bisa menukar satu kali per voucher.
- Bila tidak bisa ditukar, tombol menyebut alasannya: kurang berapa poin, habis, atau sudah ditukar.
- Alur utama: `GET /vouchers?activeOnly=true` → pilih voucher → `POST /vouchers/{voucherId}/redeem`
  dengan body `{ ownerId }` dan header `X-Idempotency-Key`.
- Tampilkan `remainingQuota` setelah redeem agar efek kuota terlihat.

---

## 11. Kualitas & Definition of Done

- `npm run build` dan `npm run lint` bersih (tanpa `any` yang tidak perlu, tanpa warning hydration).
- Tidak ada emoji di UI, tidak ada `alert()`, tidak ada `console.log` di kode produksi.
- Semua angka uang terformat (`Intl.NumberFormat("id-ID")`).
- Semua tombol punya state `disabled`, dan `aria-busy` dengan teks proses.
- Fokus keyboard terlihat; semua kontrol punya label/`aria-label`.
- Layout diuji pada 375px, 768px, 1024px, 1440px tanpa horizontal scroll.
- `prefers-reduced-motion` dihormati.

---

## 12. Di Luar Scope

- Payment gateway nyata, kartu kredit, atau integrasi pihak ketiga.
- Multi-role / RBAC (role hanya ditampilkan, tidak dipakai untuk gating UI).
- Theme toggle (semua halaman terang).
- i18n multi-bahasa (copy UI: Bahasa Indonesia).
- Modul di luar kiosk & audit: payment proof.
  Endpoint tersebut ada di backend tetapi tidak dipakai di dashboard ini.
