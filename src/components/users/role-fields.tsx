"use client";

import { useEffect, useState } from "react";
import { Hint } from "@/components/ui/hint";
import { Input } from "@/components/ui/input";
import { fetchLocations, ROLE_HINT, ROLE_LABEL, rolePlace } from "@/lib/users";
import type { LocationResponse, UserRolesRequest } from "@/types/api";

/** Roles, with the stores or DCs each one applies to. */
export function RoleFields({
  value,
  onChange,
  error,
}: {
  value: UserRolesRequest;
  onChange: (value: UserRolesRequest) => void;
  error?: string;
}) {
  const [places, setPlaces] = useState<LocationResponse[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stale = false;
    fetchLocations().then(
      (next) => !stale && setPlaces(next),
      () => !stale && setFailed(true),
    );
    return () => {
      stale = true;
    };
  }, []);

  function toggleRole(role: string, checked: boolean) {
    const locations = { ...value.locations };
    if (!checked) delete locations[role];
    onChange({
      roles: checked
        ? [...value.roles, role]
        : value.roles.filter((item) => item !== role),
      locations,
    });
  }

  function togglePlace(role: string, id: string, checked: boolean) {
    const current = value.locations?.[role] ?? [];
    onChange({
      ...value,
      locations: {
        ...value.locations,
        [role]: checked
          ? [...current, id]
          : current.filter((item) => item !== id),
      },
    });
  }

  return (
    <fieldset aria-describedby={error ? "roles-error" : undefined}>
      <legend className="text-sm font-bold">Peran</legend>
      <ul className="mt-1.5 border-t border-border">
        {Object.entries(ROLE_LABEL).map(([role, label]) => {
          const checked = value.roles.includes(role);
          const options =
            places?.filter((place) => rolePlace(role, place)) ?? [];
          return (
            <li key={role} className="border-b border-border py-1">
              <Check
                label={label}
                hint={ROLE_HINT[role]}
                checked={checked}
                onChange={(next) => toggleRole(role, next)}
              />
              {checked && ROLE_NEEDS_PLACE.has(role) ? (
                <div
                  role="group"
                  aria-label={`Lokasi ${label}`}
                  className="mb-2 ml-8"
                >
                  <Places
                    options={options}
                    chosen={value.locations?.[role] ?? []}
                    label={label}
                    onToggle={(id, next) => togglePlace(role, id, next)}
                  />
                  {options.length ? null : (
                    <p className="py-1.5 text-sm">
                      {failed
                        ? "Daftar lokasi tidak dapat dimuat. Tutup lalu buka lagi."
                        : places
                          ? "Belum ada lokasi yang cocok, jadi peran ini belum bisa diberikan."
                          : "Memuat lokasi"}
                    </p>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {error ? (
        <div role="alert" className="mt-1.5">
          <Hint id="roles-error" error={error}>
            {null}
          </Hint>
        </div>
      ) : null}
    </fieldset>
  );
}

const ROLE_NEEDS_PLACE = new Set(["STORE_STAFF", "DC_STAFF", "FRANCHISE_OWNER"]);

/** Beyond this a list is searched instead of read. */
const SHOWN = 8;

function Places({
  options,
  chosen,
  label,
  onToggle,
}: {
  options: LocationResponse[];
  chosen: string[];
  label: string;
  onToggle: (id: string, checked: boolean) => void;
}) {
  const [text, setText] = useState("");
  const long = options.length > SHOWN;
  const needle = text.trim().toLowerCase();
  const matches = options.filter(
    (place) =>
      !long ||
      chosen.includes(place.id) ||
      `${place.name} ${place.city} ${place.code}`
        .toLowerCase()
        .includes(needle),
  );
  // Chosen places never drop out of sight while searching.
  const rows = long
    ? [
        ...matches.filter((place) => chosen.includes(place.id)),
        ...matches
          .filter((place) => !chosen.includes(place.id))
          .slice(0, SHOWN),
      ]
    : matches;

  return (
    <>
      {long ? (
        <Input
          type="search"
          aria-label={`Cari lokasi ${label}`}
          placeholder="Cari nama, kota, atau kode"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="my-1.5"
        />
      ) : null}
      {rows.map((place) => (
        <Check
          key={place.id}
          label={place.name}
          hint={`${place.city}, ${place.code}`}
          checked={chosen.includes(place.id)}
          onChange={(next) => onToggle(place.id, next)}
        />
      ))}
      {rows.length < matches.length ? (
        <p className="py-1.5 text-sm text-ink-500">
          {matches.length - rows.length} lokasi lain tidak ditampilkan. Persempit
          pencarian.
        </p>
      ) : null}
      {long && !rows.length ? (
        <p className="py-1.5 text-sm">Tidak ada lokasi yang cocok.</p>
      ) : null}
    </>
  );
}

function Check({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5">
      <input
        type="checkbox"
        className="size-5 shrink-0 accent-ink-900"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        {hint ? (
          <span className="block break-words text-sm text-ink-500">{hint}</span>
        ) : null}
      </span>
    </label>
  );
}
