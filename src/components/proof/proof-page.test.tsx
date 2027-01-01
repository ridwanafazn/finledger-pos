import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { ProofPage } from "./proof-page";

it("shows recorded test results without calling the backend", async () => {
  const user = userEvent.setup();
  render(<ProofPage />);
  await user.click(screen.getByRole("tab", { name: "Idempotency" }));
  await user.keyboard("{End}");
  expect(screen.getByRole("tab", { name: "Hasil uji" })).toHaveFocus();
  expect(screen.getAllByRole("row")).toHaveLength(8);
  expect(screen.getByText(/bukan di server/)).toBeVisible();
});
