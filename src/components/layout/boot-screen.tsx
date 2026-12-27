import { BrandLogo } from "./brand-mark";

export function BootScreen() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center px-6">
      <p className="grid justify-items-center gap-4 text-base font-semibold">
        <BrandLogo className="size-14" />
        Menyiapkan sesi
      </p>
    </div>
  );
}
