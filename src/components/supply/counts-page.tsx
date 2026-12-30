"use client";

import { useState } from "react";
import { AdminPage } from "@/components/layout/admin-page";
import { PlacePicker } from "@/components/stock/place-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { useAction } from "@/hooks/use-action";
import { useGet, usePage } from "@/hooks/use-page";
import { useHasRole } from "@/hooks/use-session";
import { toQuery } from "@/lib/catalog";
import { formatDateTime, formatNumber } from "@/lib/format";
import { COUNT_LABEL, digits, send } from "@/lib/supply";
import type { LocationResponse, StockCountResponse } from "@/types/api";
import { DetailDialog, Facts, Filter, Goods, PlaceHeading, RowButton, SkuOptions } from "./parts";

const VIEWS = {
  SUBMITTED: COUNT_LABEL.SUBMITTED,
  COUNTING: COUNT_LABEL.COUNTING,
  APPROVED: COUNT_LABEL.APPROVED,
  REJECTED: COUNT_LABEL.REJECTED,
  "": "Semua",
};

/** Staff count at their own place; the head office decides on what differs. */
export function CountsPage({ role }: { role: "STORE_STAFF" | "DC_STAFF" }) {
  const central = useHasRole("PROCUREMENT", "ADMIN");
  return (
    <AdminPage
      title="Opname"
      intro="Hitung barang yang ada di rak. Bila berbeda dengan catatan, stok baru berubah setelah pusat menyetujuinya."
      className="max-w-4xl"
      roles={[role, "PROCUREMENT"]}
    >
      {central ? (
        <Counts />
      ) : (
        <PlacePicker
          label="Pilih lokasi"
          everywhere={[]}
          roles={[role]}
          type={role === "DC_STAFF" ? "DC" : "STORE"}
        >
          {(place) => <Counts key={place.id} place={place} />}
        </PlacePicker>
      )}
    </AdminPage>
  );
}

function Counts({ place }: { place?: LocationResponse }) {
  const [status, setStatus] = useState(place ? "" : "SUBMITTED");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const { data, error: loadError, reload } = usePage<StockCountResponse>(
    `/stock-counts?${toQuery({ locationId: place?.id, status, page, size: 12 })}`,
  );
  const { busy, error, run } = useAction();

  return (
    <section aria-labelledby="place-heading" className="mt-6">
      <PlaceHeading
        title={place?.name ?? "Semua lokasi"}
        detail={data ? `${formatNumber(data.page.totalElements)} opname` : "Memuat"}
      >
        <Filter
          id="count-status"
          value={status}
          options={VIEWS}
          onChange={(value) => {
            setStatus(value);
            setPage(0);
          }}
        />
        {place ? (
          <Button
            aria-busy={busy}
            onClick={() =>
              void run(async () => {
                const made = await send<StockCountResponse>("/stock-counts", {
                  locationId: place.id,
                });
                setOpen(made.id);
                reload();
              })
            }
          >
            Mulai opname
          </Button>
        ) : null}
      </PlaceHeading>
      {error ? (
        <Notice tone="danger" className="mt-4">
          {error}
        </Notice>
      ) : null}
      <PagedList
        name="opname"
        data={data}
        error={loadError}
        empty={
          place
            ? "Belum ada opname di sini."
            : "Tidak ada opname dengan status ini."
        }
        onRetry={reload}
        onPage={setPage}
      >
        {(count) => (
          <RowButton
            title={place ? count.countNumber : count.locationName}
            detail={`${place ? "" : `${count.countNumber}, `}${formatDateTime(count.createdAt)}, ${count.createdBy}`}
            value={COUNT_LABEL[count.status]}
            note={
              count.differences === null
                ? `${formatNumber(count.counted)} barang dihitung`
                : `${formatNumber(count.differences)} dari ${formatNumber(count.counted)} selisih`
            }
            onClick={() => setOpen(count.id)}
          />
        )}
      </PagedList>
      {open ? (
        <CountDialog
          id={open}
          staff={Boolean(place)}
          onClose={() => {
            setOpen(null);
            reload();
          }}
        />
      ) : null}
    </section>
  );
}

function CountDialog({
  id,
  staff,
  onClose,
}: {
  id: string;
  staff: boolean;
  onClose: () => void;
}) {
  const { data, error: loadError, reload } = useGet<StockCountResponse>(
    `/stock-counts/${id}`,
  );
  const { busy, error, setError, run } = useAction();
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const counting = staff && data?.status === "COUNTING";
  const deciding = !staff && data?.status === "SUBMITTED";

  async function take(step: string, body: unknown = {}) {
    await run(() => send(`/stock-counts/${id}/${step}`, body));
    setAsking(false);
    reload();
  }

  function decide(step: "approve" | "reject") {
    if (step === "reject" && !note.trim()) {
      setError("Tulis alasannya, supaya petugas tahu apa yang harus dihitung ulang.");
      document.getElementById("count-note")?.focus();
      return;
    }
    void take(step, { note: note.trim() });
  }

  return (
    <DetailDialog
      title={data?.countNumber ?? "Opname"}
      busy={busy}
      error={error}
      loadError={loadError}
      loading={!data}
      onClose={onClose}
      footer={
        counting && asking ? (
          <>
            <p id="confirm" className="font-semibold sm:col-span-full">
              Setelah diserahkan, hitungan tidak bisa diubah lagi. Lanjutkan?
            </p>
            <Button variant="outline" disabled={busy} onClick={() => setAsking(false)}>
              Kembali
            </Button>
            <Button
              autoFocus
              aria-busy={busy}
              aria-describedby="confirm"
              onClick={() => void take("submit")}
            >
              Ya, serahkan
            </Button>
          </>
        ) : counting ? (
          <>
            <Button variant="outline" disabled={busy} onClick={() => void take("cancel")}>
              Batalkan opname
            </Button>
            <Button disabled={!data?.items.length} onClick={() => setAsking(true)}>
              Serahkan hitungan
            </Button>
          </>
        ) : deciding ? (
          <>
            <Button variant="outline" aria-busy={busy} onClick={() => decide("reject")}>
              Tolak, hitung ulang
            </Button>
            <Button aria-busy={busy} onClick={() => decide("approve")}>
              Setujui dan ubah stok
            </Button>
          </>
        ) : null
      }
    >
      {data ? (
        <>
          <Facts
            rows={[
              ["Lokasi", data.locationName],
              ["Status", COUNT_LABEL[data.status]],
              ["Diserahkan", data.submittedAt && `${formatDateTime(data.submittedAt)}, ${data.submittedBy}`],
              ["Diputuskan", data.decidedAt && `${formatDateTime(data.decidedAt)}, ${data.decidedBy}`],
              ["Catatan", data.note],
            ]}
          />
          {counting ? <CountForm id={id} onCounted={reload} /> : null}
          {data.items.length ? <Counted data={data} /> : null}
          {deciding ? (
            <div className="grid gap-1.5">
              <Label htmlFor="count-note">Catatan (wajib bila ditolak)</Label>
              <Input
                id="count-note"
                maxLength={255}
                autoComplete="off"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
          ) : null}
        </>
      ) : null}
    </DetailDialog>
  );
}

/** What differs comes first, since that is what gets decided on. */
function Counted({ data }: { data: StockCountResponse }) {
  const gap = (item: StockCountResponse["items"][number]) =>
    item.system === null ? 0 : item.counted - item.system;
  return (
    <Goods
      title="Hasil hitungan"
      rows={[...data.items]
        .sort((a, b) => Math.abs(gap(b)) - Math.abs(gap(a)))
        .map((item) => ({
          key: item.sku,
          name: item.name,
          detail:
            item.system === null
              ? `${item.unit}, dihitung ${item.countedBy}`
              : `Tercatat ${formatNumber(item.system)}, dihitung ${formatNumber(item.counted)} oleh ${item.countedBy}`,
          value:
            item.system === null
              ? formatNumber(item.counted)
              : gap(item) === 0
                ? "Cocok"
                : `${gap(item) > 0 ? "+" : "−"}${formatNumber(Math.abs(gap(item)))}`,
        }))}
    />
  );
}

function CountForm({ id, onCounted }: { id: string; onCounted: () => void }) {
  const [sku, setSku] = useState("");
  const [counted, setCounted] = useState("");
  const { busy, error, setError, run } = useAction();

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!sku.trim() || counted === "") {
      setError("Isi SKU dan jumlahnya. Tulis 0 bila raknya kosong.");
      return;
    }
    const saved = await run(() =>
      send(`/stock-counts/${id}/items`, { sku: sku.trim(), counted: Number(counted) }),
    );
    if (saved) {
      setSku("");
      setCounted("");
      onCounted();
      document.getElementById("count-sku")?.focus();
    }
  }

  return (
    <form noValidate className="grid gap-3" onSubmit={(event) => void save(event)}>
      <SkuOptions id="count-skus" />
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="count-sku">SKU barang</Label>
          <Input
            id="count-sku"
            list="count-skus"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={sku}
            onChange={(event) => setSku(event.target.value.toLowerCase())}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="count-quantity">Jumlah</Label>
          <Input
            id="count-quantity"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            value={counted}
            onChange={(event) => setCounted(digits(event.target.value))}
          />
        </div>
      </div>
      <p className="text-sm text-ink-700">
        Hitung barang di rak, termasuk yang sudah disiapkan untuk pesanan. Jumlah
        di catatan baru terlihat setelah diserahkan.
      </p>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button type="submit" variant="outline" aria-busy={busy}>
        {busy ? "Menyimpan" : "Catat hitungan"}
      </Button>
    </form>
  );
}
