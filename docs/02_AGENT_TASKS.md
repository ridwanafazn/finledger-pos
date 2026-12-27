# 02. Agent Execution Roadmap — Kiosq

**Dear Frontend Agent,**

Kerjakan **satu fase per turn**. Setelah satu fase selesai, berhenti, laporkan hasilnya, dan
tunggu approval Architect sebelum lanjut ke fase berikutnya. Jangan pernah mengerjakan dua fase sekaligus.

Aturan tetap:
- Baca `docs/01_FE_SPEC.md` sebelum mulai. Dokumen itu menang atas file lain.
- **Jangan menambah endpoint** di luar daftar di `01_FE_SPEC.md §9`.
- **Jangan menebak** nama field response. Verifikasi dulu.
- Tanpa emoji di UI, tanpa `alert()`, tanpa `any` yang tidak perlu.
- Setiap akhir fase: `npm run lint` + `npm run build` harus bersih.

---

## Ringkasan Fase

| # | Fase | Fokus | Status |
|---|---|---|---|
| 1 | Fondasi & API Layer | Scaffold Next.js, font, token, `axios`, auth JWT, idempotency, toast | Selesai |
| 2 | Layout Shell & Design System | Split-screen, bottom tab, primitives | Selesai |
| 3 | Kiosk — Wallet & Checkout | Katalog, keranjang, saldo, checkout multi-tender | Selesai |
| 4 | Idempotency Stress Test | Fire 5x dengan satu key | Selesai (di `/proof`) |
| 5 | Ledger Audit | Tabel light, flash, refresh | Selesai |
| 6 | Redeem, Polish & QA | Redeem, state, responsif, README | Selesai, kecuali uji offline |
| 7 | Rombak "Label Rak" | Sistem desain, checkout, jurnal dua sisi, aksesibilitas, performa | Selesai (2026-12-27) |

> Fase 1–6 mencatat pekerjaan awal. Berkas dan gaya yang disebut di sana sebagian sudah diganti
> oleh Fase 7; keadaan sekarang ada di `01_FE_SPEC.md`.

**Total: 7 fase.** Auth JWT sudah termasuk di Fase 1 karena seluruh endpoint ledger dilindungi `bearerAuth`.

---

## Fase 1 — Fondasi & API Layer

**Tujuan:** proyek bisa dijalankan, font & token terpasang, semua aturan HTTP terkunci di satu tempat.

- [x] Inisialisasi Next.js App Router + TypeScript + Tailwind CSS + ESLint, folder `src/`, alias `@/*`.
- [x] Pasang `Plus Jakarta Sans` via `next/font/google`, ekspos `--font-sans`, terapkan di `<html lang="id">`.
- [x] Tulis token desain di `src/app/globals.css` (warna, radius, shadow) sesuai `01_FE_SPEC.md §4–5`.
- [x] Install: `axios`, `sonner`, `framer-motion`, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`.
- [x] `.env.local` berisi `NEXT_PUBLIC_API_URL`; buat `.env.example`; pastikan `.env.local` masuk `.gitignore`.
- [x] `src/lib/utils.ts` — helper `cn()`.
- [x] `src/lib/idempotency.ts` — `newIdempotencyKey()` berbasis `crypto.randomUUID()`.
- [x] `src/lib/api.ts`:
  - instance `axios` dengan `baseURL` same-origin `/api/backend` (proxy) + fallback upstream,
  - request interceptor: auto-inject `X-Idempotency-Key` untuk `POST`/`PATCH` (bisa di-override agar 5 request stress test memakai key yang sama),
  - response interceptor: parse `application/problem+json` **dan** `application/json` → `ApiProblem` → toast Sonner,
  - `timeout` 15s.
- [x] `src/lib/error-copy.ts` — peta `errorCode` → pesan manusiawi (diisi saat kode ditemukan).
- [x] `src/lib/auth.ts` — simpan/ambil/hapus sesi (`accessToken`, `refreshToken`, `username`) di `localStorage`.
- [x] `src/app/login/page.tsx` — form login premium, memanggil `POST /auth/login`, redirect ke `/` saat sukses.
- [x] Guard sesi di shell: tanpa token → `/login`; `401` dari endpoint lain → hapus sesi + redirect.
- [x] `src/types/api.ts` — tipe **berdasarkan schema OpenAPI nyata**, bukan tebakan.
- [x] `<Toaster />` Sonner terpasang di root layout.
- [x] Proxy same-origin `src/app/api/backend/[...path]/route.ts` untuk melewati CORS backend.

**Deliverable:** `package.json`, `src/app/layout.tsx`, `src/app/login/page.tsx`, `src/lib/api.ts`, `src/lib/auth.ts`, `src/lib/idempotency.ts`, `.env.example`.
**DoD:** `npm run dev` jalan, tidak ada error TS, login berhasil menyimpan token, `GET /ledger/accounts` mengembalikan `200`, dan error buatan memunculkan toast RFC 7807.

---

## Fase 2 — Layout Shell & Design System

**Tujuan:** kerangka responsif selesai sebelum isi data masuk.

- [x] `src/app/page.tsx` dengan state panel dari URL (`?panel=belanja|akun`).
- [x] Desktop: kiosk satu kolom di tengah; audit dipindah ke halaman `/ledger` terpisah.
- [x] Mobile: bottom tab bar glassmorphism (2 tab) + safe-area padding.
- [x] Primitives shadcn-style: `Button`, `Card`, `Input`, `Label`, `Badge`, `Skeleton`, `Separator`, `Dialog`.
- [x] State kosong/loading/error dasar untuk semua panel.
- [x] Metadata halaman, favicon, dan `viewport` yang benar.

**Deliverable:** `src/components/layout/*`, `src/components/ui/*`, `src/app/page.tsx`.
**DoD:** 375 / 768 / 1024 / 1440px rapi tanpa horizontal scroll, tab bisa di-share via URL, navigasi keyboard jalan.

---

## Fase 3 — Kiosk: Wallet & Checkout (Alfagift flow)

**Tujuan:** alur belanja utama bisa dipakai end-to-end.

- [x] `GET /ledger/accounts?ownerId=` → kartu saldo `IDR` & `A_POIN` dengan skeleton loader.
- [x] Header kiosk: brand, lokasi, avatar, pencarian produk.
- [x] Banner promo + chip kategori + grid produk (katalog statis).
- [x] Keranjang: tambah/kurangi/hapus item, bar total mengambang.
- [x] Checkout bottom sheet: input A-Poin, IDR otomatis, validasi saldo.
- [x] Submit `POST /ledger/checkout` dengan `idempotencyKey` di body **dan** header `X-Idempotency-Key` (UUID sama).
- [x] Sukses: toast, kosongkan keranjang, refresh saldo, picu refresh ledger.
- [x] Gagal: pesan inline dari RFC 7807, sheet tetap terbuka.
- [x] Panel Akun: profil `GET /auth/me`, saldo, konfigurasi, logout.

**Deliverable:** `src/components/kiosk/*`, `src/components/account/*`, `src/components/providers/wallet-provider.tsx`, `src/hooks/use-profile.ts`.
**DoD:** checkout sukses mengubah saldo; checkout gagal menampilkan `title`/`detail`/`errorCode`; double-submit tidak mungkin terjadi.

---

## Fase 4 — Idempotency Stress Test

**Tujuan:** membuktikan backend tidak double-charge.

> Dibangun sebagai tab Idempotency di `/proof`, bukan panel di kiosk.

- [x] Tombol untuk mengirim lima request identik.
- [x] Satu `X-Idempotency-Key` dibuat sekali, dipakai untuk 5 request identik via `Promise.allSettled`.
- [x] Panel hasil: index, status, durasi (ms), `errorCode` bila gagal.
- [x] Tombol terkunci selama proses; tidak bisa di-spam.
- [ ] Setelah selesai: refetch saldo **sekali**, refetch audit **sekali**, verifikasi tidak ada duplikat.
- [ ] Tidak ada klaim "cached" kecuali backend memberi penanda replay.

**Deliverable:** `src/components/proof/idempotency-lab.tsx`, `src/lib/proof.ts`.
**DoD:** 5 request terkirim, saldo berubah tepat satu kali, audit tidak duplikat, UI menampilkan kelima hasil.

---

## Fase 5 — Ledger Audit (halaman terpisah)

**Tujuan:** audit trail yang meyakinkan secara visual, tanpa mengganggu alur belanja.

- [x] Halaman `/ledger` terpisah, tidak muncul di bottom nav.
- [x] `GET /ledger/accounts/{accountId}/mutations` untuk akun pelanggan + merchant, difilter ke transaksi yang sama.
- [x] Angka `tabular-nums`; debit merah, kredit emerald; ID transaksi mono.
- [x] Flash baris baru (`1400ms`) sesuai tipe; hormati `prefers-reduced-motion`.
- [x] Mobile: list kartu, bukan tabel ter-squash.
- [x] Refresh setelah checkout + tombol refresh manual.
- [ ] Pagination/filter **hanya jika** query param didukung backend.
- [ ] Polling opsional yang bisa di-pause.

**Deliverable:** `src/app/ledger/page.tsx`, `src/components/audit/*`, `src/hooks/use-mutations.ts`.
**DoD:** data tampil akurat, baris baru ter-flash, layout mobile terbaca, tidak ada horizontal scroll.

---

## Fase 6 — Redeem, Polish & QA

**Tujuan:** menutup sisa fitur dan merapikan kualitas.

- [x] `GET /vouchers?activeOnly=true` → daftar voucher dengan `remainingQuota`.
- [x] `POST /vouchers/{voucherId}/redeem` (body `{ ownerId }` + header key).
- [x] Hasil redeem jelas (sukses/gagal), saldo & audit ikut refresh.
- [x] Audit state: skeleton, empty, dan error.
- [ ] Uji perilaku offline.
- [x] Responsif final + cek `prefers-reduced-motion` + fokus keyboard + kontras.
- [x] Hapus `console.log`, pastikan tidak ada emoji/`alert()`.
- [x] Update `README.md` (cara run, env, fase) dan pastikan tidak menyebut endpoint fiktif.
- [x] `npm run lint` & `npm run build` bersih.

**Deliverable:** komponen redeem, `README.md` final.
**DoD:** seluruh fitur di `01_FE_SPEC.md` bisa didemokan tanpa error konsol; build produksi sukses.

---

## Fase 7 — Rombak "Label Rak"

- [x] Token, font, kursor, dan fokus di satu tempat; Framer Motion dilepas.
- [x] Promo, lokasi, ikon produk, dan label "Live" yang tidak punya dasar data dihapus.
- [x] Checkout, struk dengan jurnal asli, dan status poin yang jujur.
- [x] Riwayat transaksi dengan jurnal dua sisi per mata uang.
- [x] Waktu dari backend dibaca sebagai UTC.
- [x] Test otomatis frontend (Vitest) dan CI (`.github/workflows/ci.yml`).
- [x] Pembayaran tanpa jawaban dikirim ulang dengan key yang sama, jadi tidak tertagih dua kali (§10.2).
- [x] Sesi diperpanjang dengan refresh token (§9.4).
- [x] Logo, ikon, dan foto produk asli.
- [x] Logo dua keping dengan splash, layar daftar akun, dan layar pencairan ke toko.
- [x] Layar admin untuk pengembalian dan pengguna.
- [x] Reset password oleh admin dan ganti password di halaman Akun.
- [x] Akun demo di `/login` hanya mengisi form; masuk tetap lewat tombol Masuk.
- [x] Layar `/voucher` untuk admin, dan nama pemilik di Riwayat admin.
- [x] `/login` dan `/daftar` muat satu layar tanpa digulir pada laptop, desktop, dan ponsel 390x844.
- [x] Aplikasi bernama Kiosq, dengan logo q berbentuk keranjang.

Hasil ukur lokal (390px, CPU 4x lebih lambat, slow 4G, median dari 3):

| Ukuran | Kiosk sebelum | Kiosk sesudah | Login sebelum | Login sesudah |
|---|---|---|---|---|
| LCP | 2,42 s | 0,82 s | 1,1 s | 0,72 s |
| CLS | 0,025 | 0,01 | 0 | 0 |
| TBT | 118 ms | 59 ms | 49 ms | 38 ms |
| JavaScript | 251 KB | 218 KB | 183 KB | 221 KB |
| Font | 27 KB | 88 KB | 27 KB | 88 KB |

Splash menutup layar sekitar 1,3 detik pada kunjungan pertama di sebuah tab (1,5 detik pada CPU 6x lebih lambat),
dan bisa dilewati dengan ketukan. Angka di atas diukur tanpa splash.

axe-core (WCAG 2.2 AA): tidak ada temuan di semua halaman pada 390px dan 1440px.

---

## Format Laporan Akhir Fase

Setiap selesai fase, laporkan:

1. File yang dibuat/diubah.
2. Perilaku yang sudah terbukti (dengan bukti request/response bila ada).
3. Yang belum dikerjakan / butuh keputusan Architect.
4. Status `lint` dan `build`.
