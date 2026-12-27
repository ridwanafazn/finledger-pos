"use client";

import { useState } from "react";
import { ChevronRight, UserPlus, UserRound, UserRoundX } from "lucide-react";
import { AdminPage } from "@/components/layout/admin-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { Select } from "@/components/ui/select";
import { usePage } from "@/hooks/use-page";
import { ROLE_LABEL, roleNames } from "@/lib/users";
import type { UserResponse } from "@/types/api";
import { NewUserDialog } from "./new-user-dialog";
import { UserDialog } from "./user-dialog";

const NO_FILTER = { q: "", role: "", enabled: "" };

export function UsersPage() {
  return (
    <AdminPage
      title="Pengguna"
      intro="Tambah akun, atau nonaktifkan akun yang tidak boleh masuk lagi."
      className="max-w-4xl"
    >
      <Users />
    </AdminPage>
  );
}

function Users() {
  const [text, setText] = useState("");
  const [filter, setFilter] = useState(NO_FILTER);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<UserResponse | null>(null);
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState<string | null>(null);
  const query = new URLSearchParams({ size: "12", page: String(page) });
  for (const [name, value] of Object.entries(filter)) {
    if (value) query.set(name, value);
  }
  const { data, error, reload } = usePage<UserResponse>(`/users?${query}`);

  function change(next: Partial<typeof NO_FILTER>) {
    setFilter((current) => ({ ...current, ...next }));
    setPage(0);
  }

  return (
    <>
      <Button
        className="mt-5"
        aria-haspopup="dialog"
        onClick={() => {
          setCreated(null);
          setAdding(true);
        }}
      >
        <UserPlus aria-hidden="true" />
        Tambah pengguna
      </Button>
      {created ? (
        <Notice tone="ok" className="mt-4">
          Akun {created} sudah dibuat dan bisa langsung dipakai masuk.
        </Notice>
      ) : null}

      <form
        role="search"
        className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem] sm:gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          change({ q: text.trim() });
        }}
      >
        <div className="col-span-2 grid gap-1.5 sm:col-span-1">
          <Label htmlFor="q">Nama atau username</Label>
          <div className="flex gap-2">
            <Input
              id="q"
              type="search"
              autoCapitalize="none"
              spellCheck={false}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <Button type="submit" variant="outline" className="h-12">
              Cari
            </Button>
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="role">Peran</Label>
          <Select
            id="role"
            value={filter.role}
            onChange={(event) => change({ role: event.target.value })}
          >
            <option value="">Semua</option>
            {Object.entries(ROLE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="status">Status</Label>
          <Select
            id="status"
            value={filter.enabled}
            onChange={(event) => change({ enabled: event.target.value })}
          >
            <option value="">Semua</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </Select>
        </div>
      </form>

      <PagedList
        name="pengguna"
        data={data}
        error={error}
        empty="Tidak ada pengguna yang cocok. Ubah kata pencarian atau pilihannya."
        onRetry={reload}
        onPage={setPage}
      >
        {(user) => {
          const Icon = user.enabled ? UserRound : UserRoundX;
          return (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpen(user)}
              className="flex min-h-18 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-label"
            >
              <Icon aria-hidden="true" className="size-6 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">
                  {user.username}
                </span>
                {user.fullName && user.fullName !== user.username ? (
                  <span className="block break-words text-xs">
                    {user.fullName}
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm font-semibold">
                  {roleNames(user.roles)}
                </span>
                <span className="block text-xs">
                  {user.enabled ? "Aktif" : "Nonaktif"}
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
            </button>
          );
        }}
      </PagedList>

      {open ? (
        <UserDialog
          key={open.id}
          user={open}
          onChange={(user) => {
            setOpen(user);
            reload();
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {adding ? (
        <NewUserDialog
          onCreated={(user) => {
            setAdding(false);
            setCreated(user.username);
            setText("");
            change(NO_FILTER);
            reload();
          }}
          onClose={() => setAdding(false)}
        />
      ) : null}
    </>
  );
}
