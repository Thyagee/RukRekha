import AxeBuilder from "@axe-core/playwright";
import { MeshWallet, YaciProvider } from "@meshsdk/core";
import { expect, test as base, type Page } from "@playwright/test";
import sharp from "sharp";

const CHAIN = process.env.E2E_CHAIN === "1";
const PASSWORD = "a-long-test-password";

/** Every test is a visitor with an address of its own, since limits are counted by address. */
const test = base.extend({
  extraHTTPHeaders: async ({}, provide, info) => {
    await provide({ "x-real-ip": `test-${info.testId}-${info.retry}` });
  },
});

test.beforeEach(({ context }) => context.route("https://tile.openstreetmap.org/**", (r) => r.fulfill({ status: 204 })));

const accessible = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};

/** Puts a CIP-30 wallet in the page that is backed by real keys in the test. */
async function installWallet(page: Page, networkId = 0) {
  const provider = CHAIN ? new YaciProvider("http://localhost:8080/api/v1") : undefined;
  const wallet = new MeshWallet({ networkId: 0, key: { type: "mnemonic", words: MeshWallet.brew(false, 256) as string[] }, fetcher: provider });
  const [stake] = await wallet.getRewardAddresses();
  const calls: Record<string, (...args: never[]) => Promise<unknown>> = {
    getRewardAddresses: async () => [stake],
    getChangeAddress: () => wallet.getChangeAddress(),
    getUtxos: () => wallet.getUtxosHex(),
    signData: async (_address: string, payload: string) => wallet.signData(Buffer.from(payload, "hex").toString(), stake),
    signTx: (tx: string) => wallet.signTx(tx, true, false),
  };
  await page.exposeFunction("walletCall", (name: string, args: never[]) => calls[name](...args));
  await page.addInitScript((id) => {
    const w = window as unknown as { walletCall(n: string, a: unknown[]): Promise<unknown>; cardano: unknown };
    const call = (name: string) => (...args: unknown[]) => w.walletCall(name, args);
    const names = ["getRewardAddresses", "getChangeAddress", "getUtxos", "signData", "signTx"];
    w.cardano = { testwallet: { name: "Testwallet", apiVersion: "0.1.0", enable: async () => ({ getNetworkId: async () => id, ...Object.fromEntries(names.map((n) => [n, call(n)])) }) } };
  }, networkId);
  return wallet;
}

async function signUp(page: Page, name: string) {
  const email = `${name.toLowerCase().replace(/\W/g, "")}-${Date.now()}@example.com`;
  await page.goto("/signup");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "My trees" })).toBeVisible();
  return email;
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "My trees" })).toBeVisible();
}

const photo = (color: string) => sharp({ create: { width: 900, height: 600, channels: 3, background: color } }).jpeg().toBuffer();

async function logPlanting(page: Page, purpose?: RegExp) {
  await page.goto("/plant");
  await page.getByLabel("Species").selectOption("mangrove");
  await page.getByLabel("Number of trees").fill("5");
  await page.getByLabel("District").selectOption("Puttalam");
  await page.getByLabel("Latitude").fill("8.2360");
  await page.getByLabel("Longitude").fill("79.7680");
  await page.getByLabel("Photo of the planted trees").setInputFiles({ name: "trees.jpg", mimeType: "image/jpeg", buffer: await photo("#2f6b4f") });
  if (purpose) {
    const option = page.getByLabel("Is this for a pledge or programme?").locator("option").filter({ hasText: purpose });
    await page.getByLabel("Is this for a pledge or programme?").selectOption((await option.first().getAttribute("value"))!);
  }
  await page.getByLabel("These details are true").check();
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("Your planting was sent for review")).toBeVisible();
  return page.url().match(/RR-\w{6}/)![0];
}

test("a planting goes from the form, through review, to a public record with check-ins", async ({ page, browser }) => {
  test.slow();
  await signUp(page, "Nimal");
  await accessible(page);
  await page.goto("/plant");
  await accessible(page);
  const code = await logPlanting(page);
  expect((await page.request.get(`/trees/${code}`)).status()).toBe(404);

  const review = await (await browser.newContext()).newPage();
  await signIn(review, "reviewer@example.com", "reviewer-password");
  await review.goto("/review");
  await accessible(review);
  const item = review.locator("article").filter({ hasText: code });
  await item.getByLabel("Send back").check();
  await item.getByRole("button", { name: "Send back" }).click();
  await expect(item.getByText("Tell the planter what to fix.").first()).toBeVisible();
  await item.getByLabel("Approve").check();
  await item.getByRole("button", { name: "Approve planting" }).click();
  await expect(item).toHaveCount(0);

  await page.reload();
  await page.getByLabel("Average height in cm").fill("62");
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page).toHaveURL(new RegExp(`/trees/${code}$`));
  await expect(page.getByRole("heading", { name: "5 trees, Red mangrove" })).toBeVisible();
  await expect(page.getByText("62 cm")).toBeVisible();
  await expect(page.getByText("by Nimal")).toBeVisible();
  await accessible(page);

  const { record, blake2b256 } = await (await page.request.get(`/api/trees/${code}/record`)).json();
  expect(record).toMatchObject({ code, quantity: "5", latitude: "8.2360" });
  await page.getByText("Technical details").click();
  await expect(page.getByText(blake2b256)).toBeVisible();
});

test("a wallet can be linked and then used to sign in", async ({ page }) => {
  await installWallet(page);
  await signUp(page, "Kamala");
  await page.goto("/account");
  await accessible(page);
  await page.getByRole("button", { name: "Link Testwallet" }).click();
  await expect(page.getByText("Linked", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  await page.goto("/login");
  await page.getByRole("button", { name: "Sign in with Testwallet" }).click();
  await expect(page.getByRole("heading", { name: "My trees" })).toBeVisible();
});

test("a mainnet wallet is refused in plain words", async ({ page }) => {
  await installWallet(page, 1);
  await signUp(page, "Ruwan");
  await page.goto("/account");
  await page.getByRole("button", { name: "Link Testwallet" }).click();
  await expect(page.getByText("Your wallet is on mainnet")).toBeVisible();
});

test("a new password ends other sessions, and deleting the account works", async ({ page, browser }) => {
  const email = await signUp(page, "Sita");
  const other = await (await browser.newContext()).newPage();
  await signIn(other, email, PASSWORD);
  await page.goto("/account");
  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByLabel("New password").fill("another-long-password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Password changed.")).toBeVisible();
  await other.goto("/dashboard");
  await expect(other).toHaveURL(/login/);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByLabel("Enter your password to confirm").fill("another-long-password");
  await page.getByRole("button", { name: "Delete my account for good" }).click();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
});

test("closed doors stay closed", async ({ page, request }) => {
  const post = (path: string, origin: string) => request.post(path, { data: { email: "a@example.com", password: "x" }, headers: { origin } });
  expect((await post("/api/auth/login", "https://evil.example")).status()).toBe(403);
  expect((await request.post("/api/auth/login", { data: {} })).status()).toBe(403); // no origin at all
  expect((await post("/api/auth/login", "null")).status()).toBe(403); // a sandboxed frame
  expect((await post("/api/auth/login", "http://localhost:3201")).status()).toBe(401);
  expect((await post("/api/plantings", "http://localhost:3201")).status()).toBe(401);
  await signUp(page, "Visitor");
  expect((await page.goto("/review"))!.status()).toBe(404);
  const asUser = await page.request.post("/api/admin/plantings/RR-000000", { data: { decision: "approve" }, headers: { origin: "http://localhost:3201" } });
  expect(asUser.status()).toBe(403);
  await page.goto("/login?next=https://evil.example");
  await expect(page).toHaveURL("http://localhost:3201/dashboard");
});

test("one address can only create five accounts an hour", async ({ request }) => {
  const seen: number[] = [];
  for (let i = 0; i < 6; i++) {
    const data = { name: "Many", email: `many-${i}-${Date.now()}@example.com`, password: PASSWORD, intent: "plant" };
    seen.push((await request.post("/api/auth/signup", { data, headers: { origin: "http://localhost:3201" } })).status());
  }
  expect(seen).toEqual([200, 200, 200, 200, 200, 429]);
});

test("a pledge ends as a certificate in the donor's wallet", async ({ page, browser }) => {
  test.skip(!CHAIN, "needs the devnet: npm run devnet, then E2E_CHAIN=1");
  test.setTimeout(180_000);
  const wallet = await installWallet(page);
  await fetch("http://localhost:10000/local-cluster/api/addresses/topup", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: await wallet.getChangeAddress(), adaAmount: 100 }),
  });
  await signUp(page, "Donor Dilani");
  await page.goto("/account");
  await page.getByRole("button", { name: "Link Testwallet" }).click();
  await expect(page.getByText("Linked", { exact: true })).toBeVisible();
  await page.goto("/programs");
  await page.getByRole("link", { name: "Lagoon edge" }).click();
  await expect(page.getByText("You will pay 20 test ADA")).toBeVisible();
  await page.getByRole("button", { name: "Pay with Testwallet" }).click();
  await expect(page.getByText("Your pledge was sent")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Paid", { exact: true })).toBeVisible({ timeout: 45_000 });

  const planter = await (await browser.newContext()).newPage();
  await signUp(planter, "Planter Priya");
  const code = await logPlanting(planter, /Donor Dilani/);

  const review = await (await browser.newContext()).newPage();
  await signIn(review, "reviewer@example.com", "reviewer-password");
  await review.goto("/review");
  await review.locator("article").filter({ hasText: code }).getByRole("button", { name: "Approve planting" }).click();
  const row = review.locator("li").filter({ hasText: code });
  await row.getByRole("button", { name: "Issue certificate" }).click();
  await expect(row.getByText(/^(Waiting for a block|Issued)$/)).toBeVisible({ timeout: 45_000 }); // blocks here take a second

  await expect(async () => {
    await page.goto(`/trees/${code}`);
    await page.getByRole("button", { name: "Check against Cardano" }).click();
    await expect(page.getByText("The record on this page matches the one that was certified.")).toBeVisible({ timeout: 4000 });
  }).toPass({ timeout: 60_000 });
  await expect(page.getByText("Exactly one certificate exists.")).toBeVisible();
  await page.screenshot({ path: "test-results/certified.png", fullPage: true });
});
