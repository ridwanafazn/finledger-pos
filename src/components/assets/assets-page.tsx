"use client";

import { useState } from "react";
import { AdminPage } from "@/components/layout/admin-page";
import { PlacePicker } from "@/components/stock/place-picker";
import { DetailDialog, Facts, Filter, Goods, PlaceHeading, RowButton } from "@/components/supply/parts";
import { Button } from "@/components/ui/button";
import { Field, FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { useDebounced } from "@/hooks/use-debounced";
import { useGet, usePage } from "@/hooks/use-page";
import { useHasRole } from "@/hooks/use-session";
import { toQuery } from "@/lib/catalog";
import { formatDateTime, formatNumber } from "@/lib/format";
import { newIdempotencyKey } from "@/lib/idempotency";
import { send } from "@/lib/supply";
import type {
  AssetKind,
  AssetResponse,
  AssetStatus,
  AssetSummary,
  LocationResponse,
} from "@/types/api";

const KIND: Record<AssetKind, string> = {
  LPG_3KG: "LPG 3 kg",
  LPG_5KG: "LPG 5 kg",
  LPG_12KG: "LPG 12 kg",
  GALON_19L: "Galon 19 liter",
};
const STATUS: Record<AssetStatus, string> = {
  FILLED: "Isi",
  EMPTY: "Kosong",
  WITH_CUSTOMER: "Di pelanggan",
  RETIRED: "Pensiun",
};
const EVENT: Record<string, string> = {
  REGISTERED: "Didaftarkan",
  HANDED_OUT: "Diserahkan ke pelanggan",
  TAKEN_IN: "Diterima kembali",
  MOVED: "Dipindahkan",
  REFILLED: "Diisi ulang",
  RETIRED: "Dipensiunkan",
};
const VIEWS = { "": "Semua di sini", FILLED: STATUS.FILLED, EMPTY: STATUS.EMPTY };

export function AssetsPage() {
  return (
    <AdminPage
      title="Tabung dan galon"
      intro="Setiap tabung punya nomor seri, jadi selalu diketahui ada di mana dan siapa yang memegangnya."
      className="max-w-4xl"
      roles={["STORE_STAFF", "DC_STAFF", "PROCUREMENT"]}
    >
      <PlacePicker
        label="Pilih toko atau gudang"
        everywhere={["ADMIN", "PROCUREMENT"]}
        roles={["STORE_STAFF", "DC_STAFF"]}
      >
        {(place, change) => <Assets key={place.id} place={place} onChange={change} />}
      </PlacePicker>
    </AdminPage>
  );
}

type Action = "swap" | "return" | "refill" | "move" | "register";

function Assets({ place, onChange }: { place: LocationResponse; onChange?: () => void }) {
  const [status, setStatus] = useState("");
  const [text, setText] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const staff = useHasRole("STORE_STAFF", "DC_STAFF", "ADMIN");
  const store = place.type === "STORE";
  const q = useDebounced(text.trim());
  const summary = useGet<AssetSummary[]>(
    `/assets/summary?${toQuery({ locationId: place.id })}`,
  );
  const { data, error, reload } = usePage<AssetResponse>(
    `/assets?${toQuery({ locationId: place.id, status, q, page, size: 12 })}`,
  );
  const count = (kind: string, of: AssetStatus) =>
    summary.data?.find((row) => row.kind === kind && row.status === of)?.count ?? 0;
  const kinds = [...new Set(summary.data?.map((row) => row.kind))];

  function start(next: Action) {
    setSaved(null);
    setAction(next);
  }

  function refresh() {
    reload();
    summary.reload();
  }

  return (
    <section aria-labelledby="place-heading" className="mt-6">
      <PlaceHeading title={place.name} detail={place.city}>
        {onChange ? (
          <Button variant="outline" onClick={onChange}>
            Ganti lokasi
          </Button>
        ) : null}
        {staff && store ? (
          <>
            <Button variant="outline" onClick={() => start("return")}>
              Terima kembali
            </Button>
            <Button onClick={() => start("swap")}>Tukar tabung</Button>
          </>
        ) : null}
      </PlaceHeading>
      {saved ? (
        <Notice tone="ok" className="mt-4">
          {saved}
        </Notice>
      ) : null}

      {kinds.length ? (
        <table className="mt-5 w-full max-w-lg border-t border-border text-left tabular-nums">
          <caption className="sr-only">Jumlah tabung di {place.name}</caption>
          <thead>
            <tr className="border-b border-border text-sm">
              <th scope="col" className="py-2 font-normal">Jenis</th>
              <th scope="col" className="py-2 text-right font-normal">Isi</th>
              <th scope="col" className="py-2 text-right font-normal">Kosong</th>
            </tr>
          </thead>
          <tbody>
            {kinds.map((kind) => (
              <tr key={kind} className="border-b border-border">
                <th scope="row" className="py-2.5 font-semibold">{KIND[kind]}</th>
                <td className="py-2.5 text-right text-xl font-bold">
                  {formatNumber(count(kind, "FILLED"))}
                </td>
                <td className="py-2.5 text-right text-xl font-bold">
                  {formatNumber(count(kind, "EMPTY"))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_15rem]">
        <SearchField
          id="asset-search"
          label="Nomor seri"
          value={text}
          onChange={(value) => {
            setText(value);
            setPage(0);
          }}
        />
        <Filter
          id="asset-status"
          value={status}
          options={VIEWS}
          onChange={(value) => {
            setStatus(value);
            setPage(0);
          }}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {q ? (
          <Button variant="outline" onClick={() => setOpen(q.toUpperCase())}>
            Lacak {q.toUpperCase()}
          </Button>
        ) : null}
        {staff ? (
          <>
            <Button variant="outline" onClick={() => start("refill")}>
              Tandai terisi
            </Button>
            <Button variant="outline" onClick={() => start("move")}>
              Pindahkan
            </Button>
          </>
        ) : null}
        <Button variant="outline" onClick={() => start("register")}>
          Daftarkan tabung
        </Button>
      </div>

      <PagedList
        name="tabung"
        data={data && { ...data, content: data.content.map((item) => ({ ...item, id: item.serial })) }}
        error={error}
        empty={
          q
            ? "Tidak ada di lokasi ini. Pakai tombol Lacak untuk mencari yang sedang dipegang pelanggan."
            : "Belum ada tabung di sini."
        }
        onRetry={refresh}
        onPage={setPage}
      >
        {(asset) => (
          <RowButton
            title={asset.serial}
            detail={KIND[asset.kind]}
            value={STATUS[asset.status]}
            onClick={() => setOpen(asset.serial)}
          />
        )}
      </PagedList>

      {open ? (
        <AssetDialog
          serial={open}
          onClose={() => {
            setOpen(null);
            refresh();
          }}
        />
      ) : null}
      {action ? (
        <ActionDialog
          action={action}
          place={place}
          onDone={(message) => {
            setAction(null);
            setSaved(message);
            refresh();
          }}
          onClose={() => setAction(null)}
        />
      ) : null}
    </section>
  );
}

function AssetDialog({ serial, onClose }: { serial: string; onClose: () => void }) {
  const { data, error: loadError, reload } = useGet<AssetResponse>(
    `/assets/${encodeURIComponent(serial)}`,
  );
  const central = useHasRole("PROCUREMENT", "ADMIN");
  const { busy, error, setError, run } = useAction();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const here = data?.status === "FILLED" || data?.status === "EMPTY";

  async function retire() {
    if (!note.trim()) {
      setError("Tulis alasannya, misalnya bocor atau berkarat.");
      document.getElementById("retire-note")?.focus();
      return;
    }
    await run(() =>
      send("/assets/retirements", {
        locationId: data?.locationId,
        serial,
        note: note.trim(),
      }),
    );
    setAsking(false);
    reload();
  }

  return (
    <DetailDialog
      title={serial}
      busy={busy}
      error={error}
      loadError={loadError}
      loading={!data}
      onClose={onClose}
      footer={
        !central || !here ? null : asking ? (
          <>
            <Button variant="outline" disabled={busy} onClick={() => setAsking(false)}>
              Kembali
            </Button>
            <Button aria-busy={busy} onClick={() => void retire()}>
              Pensiunkan selamanya
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => setAsking(true)}>
            Pensiunkan
          </Button>
        )
      }
    >
      {data ? (
        <>
          <Facts
            rows={[
              ["Jenis", KIND[data.kind]],
              ["Status", STATUS[data.status]],
              ["Lokasi", data.locationName],
              ["Dipegang", data.holder],
            ]}
          />
          {asking ? (
            <div className="grid gap-1.5">
              <Label htmlFor="retire-note">Alasan. Tabung tidak bisa dipakai lagi.</Label>
              <Input
                id="retire-note"
                autoFocus
                maxLength={255}
                autoComplete="off"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
          ) : null}
          <Goods
            title="Riwayat"
            rows={data.events.map((event, index) => ({
              key: String(index),
              name: EVENT[event.type] ?? event.type,
              detail: [
                event.holder,
                event.from && event.to && event.from !== event.to
                  ? `${event.from} ke ${event.to}`
                  : (event.to ?? event.from),
                event.note,
                `oleh ${event.actor}`,
              ]
                .filter(Boolean)
                .join(", "),
              value: formatDateTime(event.at),
            }))}
          />
        </>
      ) : null}
    </DetailDialog>
  );
}

const COPY: Record<Action, { title: string; submit: string; url: string }> = {
  swap: { title: "Tukar tabung", submit: "Catat penukaran", url: "/assets/swaps" },
  return: { title: "Terima kembali", submit: "Terima tabung", url: "/assets/returns" },
  refill: { title: "Tandai terisi", submit: "Tandai terisi", url: "/assets/refills" },
  move: { title: "Pindahkan tabung", submit: "Pindahkan", url: "/assets/moves" },
  register: { title: "Daftarkan tabung", submit: "Daftarkan", url: "/assets" },
};

const split = (text: string) => [
  ...new Set(text.toUpperCase().split(/[\s,;]+/).filter(Boolean)),
];

function ActionDialog({
  action,
  place,
  onDone,
  onClose,
}: {
  action: Action;
  place: LocationResponse;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const [key] = useState(newIdempotencyKey);
  const [customer, setCustomer] = useState("");
  const [serials, setSerials] = useState("");
  const [back, setBack] = useState("");
  const [kind, setKind] = useState<AssetKind>("LPG_3KG");
  const [filled, setFilled] = useState("true");
  const [to, setTo] = useState("");
  const { busy, error, setError, run } = useAction();
  const places = useGet<LocationResponse[]>(action === "move" ? "/locations" : null);
  const others = places.data?.filter((item) => item.id !== place.id);
  const target = to || others?.[0]?.id;
  const list = split(serials);
  const one = action === "swap" || action === "return";
  const copy = COPY[action];

  async function save() {
    if (!list.length || (one && list.length > 1)) {
      setError(one ? "Isi satu nomor seri." : "Isi paling tidak satu nomor seri.");
      return;
    }
    if (action === "swap" && !customer.trim()) {
      setError("Isi nama pelanggan, supaya tabungnya bisa dilacak.");
      return;
    }
    const body = {
      swap: {
        locationId: place.id,
        customer: customer.trim(),
        outSerial: list[0],
        inSerial: split(back)[0] ?? null,
      },
      return: { locationId: place.id, serial: list[0] },
      refill: { locationId: place.id, serials: list },
      move: { fromId: place.id, toId: target, serials: list },
      register: { locationId: place.id, kind, filled: filled === "true", serials: list },
    }[action];
    await run(async () => {
      await send(copy.url, body, action === "swap" ? { key } : {});
      onDone(
        {
          swap: `${list[0]} sekarang dipegang ${customer.trim()}.`,
          return: `${list[0]} sudah kembali ke ${place.name}.`,
          refill: `${formatNumber(list.length)} tabung sudah terisi.`,
          move: `${formatNumber(list.length)} tabung dipindahkan.`,
          register: `${formatNumber(list.length)} tabung terdaftar.`,
        }[action],
      );
    });
  }

  const serialInput = (props: object, value: string, set: (value: string) => void) => (
    <Input
      {...props}
      autoComplete="off"
      autoCapitalize="characters"
      spellCheck={false}
      value={value}
      onChange={(event) => set(event.target.value.toUpperCase())}
    />
  );

  return (
    <FormDialog
      title={copy.title}
      error={error}
      busy={busy}
      submit={copy.submit}
      onSubmit={save}
      onClose={onClose}
    >
      {action === "swap" ? (
        <Field id="asset-customer" label="Nama pelanggan">
          {(props) => (
            <Input
              {...props}
              maxLength={64}
              autoComplete="off"
              value={customer}
              onChange={(event) => setCustomer(event.target.value)}
            />
          )}
        </Field>
      ) : null}
      {action === "register" ? (
        <div className="grid grid-cols-2 gap-4">
          <Field id="asset-kind" label="Jenis">
            {(props) => (
              <Select
                {...props}
                value={kind}
                onChange={(event) => setKind(event.target.value as AssetKind)}
              >
                {Object.entries(KIND).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field id="asset-filled" label="Keadaan">
            {(props) => (
              <Select {...props} value={filled} onChange={(event) => setFilled(event.target.value)}>
                <option value="true">Isi</option>
                <option value="false">Kosong</option>
              </Select>
            )}
          </Field>
        </div>
      ) : null}
      <Field
        id="asset-serials"
        label={
          action === "swap"
            ? "Tabung isi yang diserahkan"
            : one
              ? "Nomor seri"
              : "Nomor seri tabung"
        }
        hint={one ? undefined : "Pisahkan dengan spasi atau koma, paling banyak 100."}
      >
        {(props) => serialInput(props, serials, setSerials)}
      </Field>
      {action === "swap" ? (
        <Field
          id="asset-back"
          label="Tabung kosong yang diterima"
          optional
          hint="Kosongkan bila pelanggan belum punya tabung."
        >
          {(props) => serialInput(props, back, setBack)}
        </Field>
      ) : null}
      {action === "move" ? (
        <Field id="asset-to" label="Ke lokasi">
          {(props) => (
            <Select {...props} value={target ?? ""} onChange={(event) => setTo(event.target.value)}>
              {others?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}, {item.city}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : null}
    </FormDialog>
  );
}
