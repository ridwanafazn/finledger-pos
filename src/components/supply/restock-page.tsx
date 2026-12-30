"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import { PlacePicker } from "@/components/stock/place-picker";
import { Button } from "@/components/ui/button";
import { Field, FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { useGet, usePage } from "@/hooks/use-page";
import { toQuery } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { digits, onePage, removeRule, send } from "@/lib/supply";
import type {
  LocationResponse,
  PageResponse,
  ReorderRuleResponse,
  SuggestionResponse,
  SupplierResponse,
} from "@/types/api";
import { Filter, PlaceHeading, RowButton, SkuOptions } from "./parts";

const VIEWS = { OPEN: "Usulan terbuka", RULES: "Batas stok per lokasi" };

export function RestockPage() {
  const [view, setView] = useState("OPEN");
  return (
    <AdminPage
      title="Isi ulang stok"
      intro="Usulan muncul sendiri saat stok menyentuh batasnya. Untuk toko dikirim dari gudang, untuk gudang dipesan ke supplier."
      className="max-w-4xl"
      roles={["PROCUREMENT"]}
    >
      <div className="mt-5">
        <Filter id="restock-view" value={view} options={VIEWS} onChange={setView} />
      </div>
      {view === "OPEN" ? (
        <Suggestions />
      ) : (
        <PlacePicker
          label="Pilih toko atau gudang"
          everywhere={["PROCUREMENT", "ADMIN"]}
        >
          {(place, change) => <Rules key={place.id} place={place} onChange={change} />}
        </PlacePicker>
      )}
    </AdminPage>
  );
}

function Suggestions() {
  const [page, setPage] = useState(0);
  const [saved, setSaved] = useState<string | null>(null);
  const { data, error, reload } = usePage<SuggestionResponse>(
    `/replenishment/suggestions?${toQuery({ page, size: 12 })}`,
    30_000,
  );
  return (
    <>
      {saved ? (
        <Notice tone="ok" className="mt-4">
          {saved}
        </Notice>
      ) : null}
      <PagedList
        name="usulan"
        data={data}
        error={error}
        empty="Tidak ada yang perlu diisi ulang. Usulan muncul saat stok menyentuh batas yang diatur di Batas stok per lokasi."
        onRetry={reload}
        onPage={setPage}
      >
        {(item) => (
          <Suggestion
            item={item}
            onDone={(message) => {
              setSaved(message);
              reload();
            }}
          />
        )}
      </PagedList>
    </>
  );
}

function Suggestion({
  item,
  onDone,
}: {
  item: SuggestionResponse;
  onDone: (message: string) => void;
}) {
  const [quantity, setQuantity] = useState(String(item.quantity));
  const { busy, error, setError, run } = useAction();
  const store = item.locationType === "STORE";

  async function decide(accept: boolean) {
    if (accept && !(Number(quantity) > 0)) {
      setError("Isi jumlah lebih dari 0.");
      return;
    }
    await run(async () => {
      await send(
        `/replenishment/suggestions/${item.id}/${accept ? "accept" : "dismiss"}`,
        accept ? { quantity: Number(quantity) } : {},
      );
      onDone(
        !accept
          ? `Usulan ${item.name} diabaikan. Usulan ini muncul lagi bila stoknya masih kurang.`
          : store
            ? `${item.sourceName} diminta mengirim ${item.name} ke ${item.locationName}.`
            : `Draf pesanan ${item.name} ke ${item.sourceName} dibuat. Periksa harganya di Pembelian.`,
      );
    });
  }

  return (
    <article
      aria-label={`${item.name} untuk ${item.locationName}`}
      className="grid gap-3 px-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-3"
    >
      <div className="min-w-0">
        <h2 className="break-words text-lg font-bold">{item.name}</h2>
        <p className="break-words">
          {item.locationName}, dari {item.sourceName}
        </p>
        <p className="text-sm tabular-nums text-ink-700">
          Sisa {formatNumber(item.available)}
          {item.incoming ? `, sedang datang ${formatNumber(item.incoming)}` : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label={`Jumlah ${item.name}`}
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          value={quantity}
          onChange={(event) => setQuantity(digits(event.target.value))}
          className="w-24 text-right tabular-nums"
        />
        <Button aria-busy={busy} onClick={() => void decide(true)}>
          {store ? "Kirim ke toko" : "Buat pesanan"}
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => void decide(false)}>
          Abaikan
        </Button>
      </div>
      {error ? (
        <Notice tone="danger" className="sm:col-span-2">
          {error}
        </Notice>
      ) : null}
    </article>
  );
}

function Rules({
  place,
  onChange,
}: {
  place: LocationResponse;
  onChange?: () => void;
}) {
  const { data, error, reload } = useGet<ReorderRuleResponse[]>(
    `/replenishment/rules?${toQuery({ locationId: place.id })}`,
  );
  const [open, setOpen] = useState<ReorderRuleResponse | "new" | null>(null);

  return (
    <section aria-labelledby="place-heading" className="mt-6">
      <PlaceHeading
        title={place.name}
        detail={data ? `${formatNumber(data.length)} barang diatur` : "Memuat"}
      >
        <Button variant="outline" onClick={onChange}>
          Ganti lokasi
        </Button>
        <Button aria-haspopup="dialog" onClick={() => setOpen("new")}>
          <Plus aria-hidden="true" />
          Atur barang
        </Button>
      </PlaceHeading>
      <PagedList
        name="batas stok"
        data={onePage(data && data.map((rule) => ({ ...rule, id: rule.sku })))}
        error={error}
        empty="Belum ada batas stok di lokasi ini, jadi belum ada usulan yang dihitung."
        onRetry={reload}
        onPage={() => undefined}
      >
        {(rule) => (
          <RowButton
            title={rule.name}
            detail={`Dari ${rule.sourceName}`}
            value={`Isi sampai ${formatNumber(rule.target)}`}
            note={`saat sisa ${formatNumber(rule.min)}`}
            onClick={() => setOpen(rule)}
          />
        )}
      </PagedList>
      {open ? (
        <RuleDialog
          place={place}
          rule={open === "new" ? undefined : open}
          onDone={() => {
            setOpen(null);
            reload();
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </section>
  );
}

function RuleDialog({
  place,
  rule,
  onDone,
  onClose,
}: {
  place: LocationResponse;
  rule?: ReorderRuleResponse;
  onDone: () => void;
  onClose: () => void;
}) {
  const store = place.type === "STORE";
  const dcs = useGet<PageResponse<LocationResponse>>(
    store ? "/locations/search?type=DC&status=ACTIVE&size=100" : null,
  );
  const suppliers = useGet<SupplierResponse[]>(
    store ? null : "/suppliers?activeOnly=true",
  );
  const sources = store ? dcs.data?.content : suppliers.data;
  const [sku, setSku] = useState(rule?.sku ?? "");
  const [min, setMin] = useState(String(rule?.min ?? ""));
  const [target, setTarget] = useState(String(rule?.target ?? ""));
  const [source, setSource] = useState(rule?.sourceDcId ?? rule?.supplierId ?? "");
  const { busy, error, setError, run } = useAction();
  const chosen = source || sources?.[0]?.id;

  async function save() {
    if (!sku.trim() || !min || !(Number(target) > Number(min))) {
      setError("Isi SKU, lalu batas dan target. Target harus lebih besar dari batas.");
      return;
    }
    await run(async () => {
      await send(
        "/replenishment/rules",
        {
          locationId: place.id,
          sku: sku.trim(),
          min: Number(min),
          target: Number(target),
          [store ? "sourceDcId" : "supplierId"]: chosen,
        },
        { method: "put" },
      );
      onDone();
    });
  }

  return (
    <FormDialog
      title={rule?.name ?? "Atur barang"}
      error={
        error ??
        (sources?.length === 0
          ? store
            ? "Belum ada gudang untuk mengirim ke toko ini."
            : "Belum ada supplier aktif."
          : undefined)
      }
      busy={busy}
      submit="Simpan"
      onSubmit={save}
      onClose={onClose}
    >
      {rule ? null : (
        <Field id="rule-sku" label="SKU" hint="Paket tidak punya stok sendiri.">
          {(props) => (
            <>
              <Input
                {...props}
                list="rule-skus"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={sku}
                onChange={(event) => setSku(event.target.value.toLowerCase())}
              />
              <SkuOptions id="rule-skus" />
            </>
          )}
        </Field>
      )}
      <div className="grid grid-cols-2 gap-4">
        <Field id="rule-min" label="Batas" hint="Usulan dibuat saat sisa segini.">
          {(props) => (
            <Input
              {...props}
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={min}
              onChange={(event) => setMin(digits(event.target.value))}
            />
          )}
        </Field>
        <Field id="rule-target" label="Isi sampai">
          {(props) => (
            <Input
              {...props}
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={target}
              onChange={(event) => setTarget(digits(event.target.value))}
            />
          )}
        </Field>
      </div>
      <Field id="rule-source" label={store ? "Dikirim dari" : "Dipesan ke"}>
        {(props) => (
          <Select
            {...props}
            value={chosen ?? ""}
            onChange={(event) => setSource(event.target.value)}
          >
            {sources?.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {rule ? (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await removeRule(place.id, rule.sku);
              onDone();
            })
          }
        >
          Hapus batas ini
        </Button>
      ) : null}
    </FormDialog>
  );
}
