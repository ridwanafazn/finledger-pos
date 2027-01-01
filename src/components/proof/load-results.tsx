import { ProofSection, ResultTable, StatBox, StatList } from "./proof-ui";

const NOTES =
  "https://github.com/ridwanafazn/zLedger/blob/main/docs/05_LOAD_TEST_PROOFS.md";

/** Skenario 15 in the engine's docs/05. */
const OUTAGES = [
  {
    what: "Aplikasi dimatikan paksa",
    effect: "Tidak terhubung. Melayani lagi 15,5 detik setelah dinyalakan.",
    orders: "671",
  },
  {
    what: "PostgreSQL mati 15 detik",
    effect:
      "Diminta mencoba lagi dalam 5 detik. Melayani lagi 6 sampai 10 detik setelah database menyala.",
    orders: "722",
  },
  {
    what: "PostgreSQL macet 20 detik",
    effect: "Menunggu, sebagian diminta mencoba lagi. Lalu langsung normal.",
    orders: "788",
  },
  {
    what: "Redis mati 20 detik",
    effect: "Tetap bisa belanja, sekitar 2 detik per permintaan.",
    orders: "861",
  },
  {
    what: "Redis macet 20 detik",
    effect: "Tetap bisa belanja, sekitar 2 detik per permintaan.",
    orders: "873",
  },
  {
    what: "Isi Redis hilang",
    effect: "Belanja tidak terganggu.",
    orders: "827",
  },
  {
    what: "Kafka mati 30 detik",
    effect: "Belanja tidak terganggu. Poin menyusul.",
    orders: "1.931",
  },
];

export function LoadResults() {
  return (
    <div className="grid gap-12">
      <ProofSection
        title="Komponen dimatikan saat orang membayar"
        description="Dua puluh pembeli memesan dan membayar tanpa henti, lalu satu komponen dimatikan. Setelahnya setiap akun dicocokkan di database. Tidak ada yang tertagih dua kali, dan tidak ada poin atau stok yang hilang."
      >
        <div className="mt-6 [&_td]:align-top">
          <ResultTable
            caption="Tujuh gangguan"
            columns={["Gangguan", "Yang dirasakan pembeli", "Pesanan cocok"]}
          >
            {OUTAGES.map((outage) => (
              <tr key={outage.what}>
                <td className="font-semibold">{outage.what}</td>
                <td>{outage.effect}</td>
                <td>{outage.orders}</td>
              </tr>
            ))}
          </ResultTable>
        </div>
      </ProofSection>

      <ProofSection
        title="Seribu pembeli berebut seratus barang"
        description="Setiap pembeli memakai akunnya sendiri, 200 permintaan berjalan bersamaan. Stok tidak pernah terjual lebih."
      >
        <div className="mt-6">
          <StatList>
            <StatBox label="Pembeli" value="1.000" />
            <StatBox label="Lunas" value="100" />
            <StatBox label="Ditolak, stok habis" value="900" />
            <StatBox label="Gagal karena sebab lain" value="0" />
          </StatList>
        </div>
      </ProofSection>

      <ProofSection
        title="Lama menunggu saat membayar"
        description="Dua puluh pesanan per detik selama 40 detik, diulang lima kali, dengan 500 toko dan 5.000 produk. Aplikasi mendapat 2 inti prosesor dan memori 1 GB."
      >
        <div className="mt-6">
          <StatList>
            <StatBox label="Separuh pembayaran selesai dalam" value="20 ms" />
            <StatBox label="95 persen selesai dalam" value="27 ms" />
          </StatList>
        </div>
      </ProofSection>

      <div className="max-w-prose space-y-3 border-t border-border pt-5 text-sm text-ink-700">
        <p>
          Hasil ini diukur di laptop pada 30 Desember 2026, bukan di server
          publik yang lebih kecil. Disk penuh dan kehilangan server belum diuji.
        </p>
        <p>
          <a
            href={NOTES}
            target="_blank"
            rel="noreferrer"
            className="font-bold text-ink-900 underline underline-offset-4"
          >
            Cara mengulang dan hasil lengkapnya (GitHub)
          </a>
        </p>
      </div>
    </div>
  );
}
