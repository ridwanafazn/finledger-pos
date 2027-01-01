"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { SearchField } from "@/components/ui/search-field";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounced } from "@/hooks/use-debounced";
import { usePage } from "@/hooks/use-page";
import { useProfile } from "@/hooks/use-profile";
import { useHasRole } from "@/hooks/use-session";
import { toQuery } from "@/lib/catalog";
import { TYPE_LABEL } from "@/lib/locations";
import { placesOf } from "@/lib/stock";
import type { LocationResponse } from "@/types/api";

interface Props {
  label: string;
  /** Roles that work with every place; others only see where they are assigned. */
  everywhere: string[];
  /** Only the places assigned for these roles. */
  roles?: string[];
  type?: "STORE" | "DC";
  /** `change` goes back to the search; absent for assigned staff. */
  children: (place: LocationResponse, change?: () => void) => React.ReactNode;
}

export function PlacePicker(props: Props) {
  const everywhere = useHasRole(...props.everywhere);
  return everywhere ? <AnyPlace {...props} /> : <AssignedPlaces {...props} />;
}

function AssignedPlaces({ roles, children }: Props) {
  const { profile, loading, error, refresh } = useProfile();
  const [chosen, setChosen] = useState<string | null>(null);
  if (loading) return <Skeleton className="mt-6 h-12 max-w-md" />;
  if (!profile) {
    return (
      <Notice tone="danger" className="mt-5">
        <p>Lokasi Anda tidak dapat dimuat. {error?.detail ?? error?.title}</p>
        <Button
          variant="outline"
          className="mt-3"
          onClick={() => void refresh()}
        >
          Coba lagi
        </Button>
      </Notice>
    );
  }
  const places = placesOf(profile, roles);
  const place = places.find((item) => item.id === chosen) ?? places[0];
  if (!place) {
    return (
      <p className="mt-5 rounded-md bg-surface-muted px-4 py-5">
        Akun ini belum ditempatkan di lokasi mana pun. Minta admin mengaturnya.
      </p>
    );
  }
  return (
    <>
      {places.length > 1 ? (
        <div className="mt-5 grid max-w-md gap-1.5">
          <Label htmlFor="place">Lokasi</Label>
          <Select
            id="place"
            value={place.id}
            onChange={(event) => setChosen(event.target.value)}
          >
            {places.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}, {item.city}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      {children(place)}
    </>
  );
}

/** The head office works with every place, so it looks one up first. */
function AnyPlace({ label, type, children }: Props) {
  const [place, setPlace] = useState<LocationResponse | null>(null);
  const [text, setText] = useState("");
  const [page, setPage] = useState(0);
  const q = useDebounced(text.trim());
  const { data, error, reload } = usePage<LocationResponse>(
    `/locations/search?${toQuery({ q, type, page, size: 10 })}`,
  );

  if (place) return children(place, () => setPlace(null));
  return (
    <div className="mt-5">
      <SearchField
        id="place-search"
        label={label}
        placeholder="Nama, kode, atau kota"
        value={text}
        onChange={(value) => {
          setText(value);
          setPage(0);
        }}
      />
      <PagedList
        name="lokasi"
        data={data}
        error={error}
        empty="Tidak ada lokasi yang cocok."
        onRetry={reload}
        onPage={setPage}
      >
        {(item) => (
          <button
            type="button"
            onClick={() => setPlace(item)}
            className="flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-label"
          >
            <span className="min-w-0 flex-1">
              <span className="block break-words font-semibold">
                {item.name}
              </span>
              <span className="block text-xs">
                {TYPE_LABEL[item.type]}, {item.city}
              </span>
            </span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
          </button>
        )}
      </PagedList>
    </div>
  );
}
