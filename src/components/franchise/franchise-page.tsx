"use client";

import { useState } from "react";
import { AdminPage } from "@/components/layout/admin-page";
import { STATUS } from "@/components/settlement/batch-parts";
import { PlacePicker } from "@/components/stock/place-picker";
import { Facts, Goods, PlaceHeading } from "@/components/supply/parts";
import { Button } from "@/components/ui/button";
import { Field, FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { Skeleton } from "@/components/ui/skeleton";
import { useAction } from "@/hooks/use-action";
import { useGet, usePage } from "@/hooks/use-page";
import { useIsAdmin } from "@/hooks/use-session";
import { toQuery } from "@/lib/catalog";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { send } from "@/lib/supply";
import type {
  AgreementResponse,
  FranchiseStoreResponse,
  LocationResponse,
  SettlementResponse,
} from "@/types/api";

export function FranchisePage() {
  return (
    <AdminPage
      title="Waralaba"
      intro="Penjualan toko waralaba, uang yang menunggu dicairkan, dan perjanjian royaltinya. Angkanya langsung dari ledger."
      className="max-w-4xl"
      roles={["FRANCHISE_OWNER"]}
    >
      <PlacePicker
        label="Pilih toko waralaba"
        everywhere={["ADMIN"]}
        roles={["FRANCHISE_OWNER"]}
        type="STORE"
      >
        {(place, change) => <Store key={place.id} place={place} onChange={change} />}
      </PlacePicker>
    </AdminPage>
  );
}

function Store({ place, onChange }: { place: LocationResponse; onChange?: () => void }) {
  const admin = useIsAdmin();
  const [page, setPage] = useState(0);
  const [agreeing, setAgreeing] = useState(false);
  const franchise = place.ownership === "FRANCHISE";
  const { data, error, reload } = useGet<FranchiseStoreResponse>(
    franchise ? `/franchise/stores/${place.id}` : null,
  );
  const money = (amount: number) => formatMoney(amount, "IDR");

  return (
    <section aria-labelledby="place-heading" className="mt-6">
      <PlaceHeading title={place.name} detail={place.city}>
        {onChange ? (
          <Button variant="outline" onClick={onChange}>
            Ganti toko
          </Button>
        ) : null}
        {admin && franchise ? (
          <Button aria-haspopup="dialog" onClick={() => setAgreeing(true)}>
            Buat perjanjian
          </Button>
        ) : null}
      </PlaceHeading>
      {!franchise ? (
        <p className="mt-5 rounded-md bg-surface-muted px-4 py-5">
          {place.name} milik sendiri, jadi tidak punya bagi hasil. Pilih toko
          waralaba.
        </p>
      ) : error ? (
        <Notice tone="danger" className="mt-5">
          <p>Data toko tidak dapat dimuat. {error.detail ?? error.title}</p>
          <Button variant="outline" className="mt-3" onClick={reload}>
            Coba lagi
          </Button>
        </Notice>
      ) : !data ? (
        <Skeleton className="mt-5 h-48" />
      ) : (
        <>
          <div className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-[auto_minmax(0,1fr)]">
            <div>
              <p className="text-ink-700">Menunggu dicairkan</p>
              <p className="text-4xl font-extrabold tracking-tight tabular-nums">
                {money(data.unsettled)}
              </p>
            </div>
            <Facts
              rows={[
                [`Penjualan sejak ${formatDate(data.since)}`, money(data.sales.gross)],
                ["Pengembalian", money(data.sales.refund)],
                [
                  "Transaksi",
                  `${formatNumber(data.sales.payments)} pembayaran, ${formatNumber(data.sales.refunds)} pengembalian`,
                ],
              ]}
            />
          </div>
          <div className="mt-8">
            {data.agreements.length ? (
              <Goods
                title="Perjanjian"
                rows={data.agreements.map((item) => ({
                  key: item.id,
                  name: item.endsOn
                    ? `${formatDate(item.startsOn)} sampai sebelum ${formatDate(item.endsOn)}`
                    : `Sejak ${formatDate(item.startsOn)}`,
                  detail: item.note ?? undefined,
                  value: `Royalti ${formatNumber(item.royaltyPercent)}%`,
                }))}
              />
            ) : (
              <>
                <h3 className="text-lg font-bold">Perjanjian</h3>
                <p className="mt-2">
                  Belum ada perjanjian. Pencairan memakai fee bawaan sampai
                  perjanjiannya dibuat.
                </p>
              </>
            )}
          </div>
          <Payouts place={place} page={page} onPage={setPage} />
        </>
      )}
      {agreeing ? (
        <AgreementDialog
          place={place}
          onDone={() => {
            setAgreeing(false);
            reload();
          }}
          onClose={() => setAgreeing(false)}
        />
      ) : null}
    </section>
  );
}

function Payouts({
  place,
  page,
  onPage,
}: {
  place: LocationResponse;
  page: number;
  onPage: (page: number) => void;
}) {
  const { data, error, reload } = usePage<SettlementResponse>(
    `/franchise/stores/${place.id}/settlements?${toQuery({ page, size: 10 })}`,
  );
  return (
    <>
      <h3 className="mt-8 text-lg font-bold">Pencairan</h3>
      <PagedList
        name="pencairan"
        data={data}
        error={error}
        empty="Belum ada pencairan. Pusat menghitungnya per periode."
        onRetry={reload}
        onPage={onPage}
      >
        {(batch) => (
          <div className="flex min-h-18 items-center justify-between gap-4 px-3 py-2.5">
            <span className="min-w-0">
              <span className="block font-semibold">{STATUS[batch.status].label}</span>
              <span className="block text-xs">
                {formatDateTime(batch.periodStart)} sampai{" "}
                {formatDateTime(batch.periodEnd)}
              </span>
              <span className="block text-xs tabular-nums">
                Penjualan bersih{" "}
                {formatMoney(batch.grossAmount - batch.refundAmount, batch.currency)},
                royalti atau fee {formatMoney(batch.feeAmount, batch.currency)}
              </span>
            </span>
            <span className="shrink-0 text-lg font-bold tabular-nums">
              {formatMoney(batch.netAmount, batch.currency)}
            </span>
          </div>
        )}
      </PagedList>
    </>
  );
}

function AgreementDialog({
  place,
  onDone,
  onClose,
}: {
  place: LocationResponse;
  onDone: () => void;
  onClose: () => void;
}) {
  const [percent, setPercent] = useState("");
  const [startsOn, setStartsOn] = useState("");
  const [note, setNote] = useState("");
  const { busy, error, setError, run } = useAction();

  async function save() {
    const royalty = Number(percent.replace(",", "."));
    if (!percent || !(royalty >= 0 && royalty <= 100) || !startsOn) {
      setError("Isi royalti 0 sampai 100 persen dan tanggal mulainya.");
      return;
    }
    await run(async () => {
      await send<AgreementResponse[]>("/franchise/agreements", {
        locationId: place.id,
        royaltyPercent: royalty,
        startsOn,
        note: note.trim(),
      });
      onDone();
    });
  }

  return (
    <FormDialog
      title="Buat perjanjian"
      error={error}
      busy={busy}
      submit="Simpan perjanjian"
      onSubmit={save}
      onClose={onClose}
    >
      <p className="text-sm text-ink-700">
        Perjanjian {place.name} yang sekarang berakhir pada hari yang baru mulai
        berlaku. Yang sudah tersimpan tidak bisa diubah.
      </p>
      <div className="grid grid-cols-2 gap-4">
        <Field id="royalty" label="Royalti (%)">
          {(props) => (
            <Input
              {...props}
              inputMode="decimal"
              autoComplete="off"
              maxLength={7}
              value={percent}
              onChange={(event) => setPercent(event.target.value.replace(/[^\d.,]/g, ""))}
            />
          )}
        </Field>
        <Field id="royalty-start" label="Mulai berlaku">
          {(props) => (
            <Input
              {...props}
              type="date"
              value={startsOn}
              onChange={(event) => setStartsOn(event.target.value)}
            />
          )}
        </Field>
      </div>
      <Field id="royalty-note" label="Catatan" optional>
        {(props) => (
          <Input
            {...props}
            maxLength={255}
            autoComplete="off"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        )}
      </Field>
    </FormDialog>
  );
}
