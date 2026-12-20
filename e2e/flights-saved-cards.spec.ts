import { expect, test, type Page, type Route } from "@playwright/test";

// Saved cards (saved_cards_plan.md S4): pay with a saved card after confirming
// it's you, "Save this card" for a new one, and Account → Saved cards. Flights
// run on the recorded data; the saved cards API is answered here.
const RESULTS =
  "/flights/results?trip=RETURN&legs=LOS.LON.2026-12-15_LON.LOS.2026-12-28&adults=1&cabin=ECONOMY&currency=USD";

const VISA = {
  id: "card-1", brand: "Visa", last4: "4242", expiryMonth: 8, expiryYear: 2028, label: "Visa •••• 4242",
  isDefault: true, lastUsedAt: "2026-12-17T10:00:00Z", createdAt: "2026-12-01T10:00:00Z",
};
const MC = { ...VISA, id: "card-2", brand: "Mastercard", last4: "8812", expiryMonth: 3, expiryYear: 2027, label: "Mastercard •••• 8812", isDefault: false, lastUsedAt: null };

const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

const answerSavedCards = async (page: Page, cards = [VISA, MC]) => {
  const calls: { url: string; body: unknown }[] = [];
  await page.route("**/v2/payments/**", async (route) => {
    const url = route.request().url();
    const body = route.request().postDataJSON?.() ?? null;
    calls.push({ url, body });
    if (url.includes("/cards/")) return json(route, { cards, hasPasskey: false, confirmWith: ["password"] });
    if (url.includes("/passkeys/")) return json(route, { passkeys: [] });
    if (url.includes("/approvals/confirm")) {
      return (body as { password?: string }).password === "Right-pass-1"
        ? json(route, { approvalId: "ap-1", expiresAt: "2026-12-18T10:05:00Z", method: "password" })
        : json(route, { code: "WRONG_PASSWORD", message: "That password isn't right." }, 400);
    }
    return json(route, {});
  });
  return calls;
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const auth = {
      email: "adaeze@example.com", accessToken: "access-token", refreshToken: "refresh-token",
      user: { profileImage: "", id: 7, email: "adaeze@example.com", name: "Adaeze Okafor" }, registrationComplete: true,
    };
    const profile = {
      profile: { id: 7, email: "adaeze@example.com", first_name: "Adaeze", last_name: "Okafor", gender: "female", date_of_birth: "1990-04-12", address: null, mobile_number: "+2348012345678", profile_pics: null },
    };
    window.localStorage.setItem(
      "persist:root",
      JSON.stringify({ auth: JSON.stringify(auth), profile: JSON.stringify(profile), stays: "null", cars: "null", _persist: JSON.stringify({ version: -1, rehydrated: true }) })
    );
  });
});

const toReview = async (page: Page) => {
  await page.goto(RESULTS);
  await page.getByRole("tab", { name: /Cheapest/ }).click();
  await page.getByRole("article").first().getByRole("button", { name: "See fares" }).click();
  await page.getByRole("button", { name: "Continue to traveller details" }).click();
  await page.getByRole("button", { name: "Use my profile details" }).click();
  await page.getByRole("button", { name: "Continue to extras" }).click();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByRole("heading", { name: "Review and pay" })).toBeVisible();
};

test("pays with a saved card after confirming with the password", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const calls = await answerSavedCards(page);
  await toReview(page);

  const payWith = page.getByRole("radiogroup", { name: "Pay with" });
  await expect(payWith.getByRole("radio", { name: /Visa •••• 4242/ })).toHaveAttribute("aria-checked", "true"); // the default
  await expect(page.getByText("Save this card for next time")).toHaveCount(0);
  await page.getByRole("checkbox", { name: /traveller names match/ }).check();
  await page.getByRole("button", { name: /Pay \$787\.70 with •••• 4242/ }).click();

  const dialog = page.getByRole("dialog", { name: "Confirm it's you" });
  await expect(dialog).toContainText("pay $787.70 with Visa •••• 4242");
  await dialog.getByLabel("Password").fill("wrong");
  await dialog.getByRole("button", { name: "Confirm and pay $787.70" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("That password isn't right.");
  await dialog.getByLabel("Password").fill("Right-pass-1");
  await dialog.getByRole("button", { name: "Confirm and pay $787.70" }).click();

  await expect(page).toHaveURL(/\/flights\/bookings\/mock-bk-[a-z0-9]+\/status$/);
  const approval = calls.find((c) => c.url.endsWith("/approvals/confirm") && (c.body as { password: string }).password === "Right-pass-1");
  expect(approval?.body).toMatchObject({ cardId: "card-1", currency: "USD" });
});

test("a new card can be saved: 'Pay another way' shows the unticked box", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await answerSavedCards(page);
  await toReview(page);
  await page.getByRole("radio", { name: /Pay another way/ }).click();
  const tick = page.getByRole("checkbox", { name: "Save this card for next time" });
  await expect(tick).not.toBeChecked();
  await expect(page.getByRole("button", { name: /Pay \$787\.70 securely/ })).toBeVisible();
});

test("no saved cards: only the 'Save this card' box", async ({ page }) => {
  await answerSavedCards(page, []);
  await toReview(page);
  await expect(page.getByRole("radiogroup", { name: "Pay with" })).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Save this card for next time" })).toBeVisible();
});

test("Account → Saved cards: make default and remove", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1000 });
  const calls = await answerSavedCards(page);
  await page.goto("/account/saved-cards");
  await expect(page.getByRole("heading", { name: "Saved cards", level: 2 })).toBeVisible();
  const cards = page.getByRole("region", { name: "Saved cards" });
  await expect(cards.getByText("Visa •••• 4242")).toBeVisible();
  await expect(cards.getByText("Default", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Make default" }).click();
  await expect.poll(() => calls.some((c) => c.url.includes("/cards/card-2") && c.body && (c.body as { isDefault?: boolean }).isDefault)).toBe(true);
  await page.getByRole("button", { name: "Remove" }).first().click();
  await expect(page.getByRole("dialog", { name: "Remove Visa •••• 4242?" })).toBeVisible();
});
