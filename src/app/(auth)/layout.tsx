import { JournalView } from "@/components/journal/journal-view";
import { ProductPhoto } from "@/components/kiosk/product-photo";
import { BrandMark } from "@/components/layout/brand-mark";
import { SAMPLE_PRODUCTS } from "@/lib/catalog";
import type { JournalEntry } from "@/lib/journal";

/** The same four entries the backend writes for a two-tender payment. */
const SAMPLE: JournalEntry[] = (
  [
    ["IDR", 137_500],
    ["A_POIN", 1_000],
  ] as const
).flatMap(([currency, amount]) => [
  {
    id: `${currency}-out`,
    ownerId: "contoh",
    accountType: "LIABILITY",
    currency,
    entryType: "DEBIT",
    amount,
  },
  {
    id: `${currency}-in`,
    ownerId: "merch-001",
    accountType: "REVENUE",
    currency,
    entryType: "CREDIT",
    amount,
  },
]);

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="bg-label px-4 pb-7 pt-5 sm:px-10 lg:flex lg:flex-col lg:px-14 lg:py-8">
        <BrandMark />
        <div className="mt-7 max-w-xl lg:my-auto lg:py-4">
          <h1 className="text-4xl font-extrabold leading-[1.02] tracking-tight [font-stretch:85%] sm:text-5xl tall:lg:text-6xl">
            Belanja hemat, poin tetap utuh.
          </h1>
          <p className="mt-3 max-w-md max-sm:hidden tall:lg:mt-5 lg:text-lg">
            Bayar dengan saldo dan A-Poin sekaligus, lalu lihat ke mana setiap
            rupiah dan poin berpindah.
          </p>
          <figure className="mt-6 hidden max-w-md rounded-lg bg-surface p-5 lg:block squat:lg:hidden tall:lg:mt-10 tall:lg:p-6">
            <div className="mb-3 flex items-center justify-between gap-4 tall:mb-5 tall:block">
              <figcaption className="text-lg font-bold tall:mb-3">
                Contoh belanja Rp138.500
              </figcaption>
              <div className="grid w-40 shrink-0 grid-cols-3 gap-2 tall:w-auto">
                {SAMPLE_PRODUCTS.map((product) => (
                  <ProductPhoto
                    key={product.imageUrl}
                    product={product}
                    eager
                    sizes="130px"
                    className="aspect-square rounded-md"
                  />
                ))}
              </div>
            </div>
            <JournalView
              entries={SAMPLE}
              ownerId="contoh"
              caption="Contoh jurnal belanja dengan saldo dan A-Poin"
            />
          </figure>
        </div>
      </div>
      <div className="px-4 py-7 sm:px-10 lg:grid lg:place-items-center lg:px-14 lg:py-5">
        <div className="mx-auto w-full max-w-md">
          {children}
          <p className="mt-4 text-sm text-ink-500">
            Semua data di sini data demo. Sesi tersimpan di perangkat ini.
          </p>
        </div>
      </div>
    </main>
  );
}
