import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { WalletProvider } from "@/components/providers/wallet-provider";
import { FakeBackend } from "@/test/backend";
import type { VoucherResponse } from "@/types/api";
import { VoucherSection } from "./voucher-section";

it("keeps the code on screen after redeeming", async () => {
  const backend = new FakeBackend().install();
  backend.vouchers = [
    { id: "v", code: "KOPI-1", name: "Kopi", pointsCost: 500, totalQuota: 9, remainingQuota: 9, status: "ACTIVE" } as VoucherResponse,
  ];
  render(
    <WalletProvider>
      <VoucherSection />
    </WalletProvider>,
  );
  const redeem = await screen.findByRole("button", { name: "Tukar, Kopi" });
  await userEvent.click(redeem);
  expect(await screen.findByText("Kode Anda: KOPI-1")).toBeVisible();
  expect(screen.getByRole("button", { name: "Sudah ditukar, Kopi" })).toBeDisabled();
  expect(backend.balances.A_POIN).toBe(4_500);
});
