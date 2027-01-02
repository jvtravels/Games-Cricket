import { expect, test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { readFileSync } from "node:fs";

const seed = JSON.parse(readFileSync(process.env.E2E_SEED ?? "e2e-seed.json", "utf8")) as {
  alice_club: string; bid_auction: string; buy_auction: string; live_fixture?: string; trade_give?: string; league_name?: string; scouting?: boolean; bob_club_id?: string;
};
const noHorizontalScroll = (p: import("@playwright/test").Page) =>
  p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  (page as unknown as { __errors: string[] }).__errors = errors;
  // Demo auth (no Supabase env): any email plus 123456. The build's dev token becomes the session.
  await page.goto("/");
  await page.getByRole("checkbox", { name: /I am 13 or older/i }).check();
  await page.getByLabel("Email address").fill("e2e@example.test");
  await page.getByRole("button", { name: /Email me a code/i }).click();
  await page.locator("input:visible").first().fill("123456");
  await page.getByRole("button", { name: /Verify and continue/i }).click();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible({ timeout: 15_000 });
});
test.afterEach(async ({ page }) => {
  expect((page as unknown as { __errors: string[] }).__errors).toEqual([]);
});

test("signed in: home and squad show the club and its players", async ({ page }) => {
  await page.goto("/squad");
  await expect(page.getByText(/Squad/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /open profile$/i }).first()).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
});

test("tapping a squad row opens that player's profile", async ({ page }) => {
  await page.goto("/squad");
  const row = page.getByRole("button", { name: /open profile$/i }).first();
  const name = (await row.innerText()).split("\n")[0].trim();
  await row.click();
  await expect(page.getByText("Player profile").first()).toBeVisible();
  await expect(page.getByText(name).filter({ visible: true }).first()).toBeVisible();
});

test("player profile shows the career record, and club history has the retired archive", async ({ page }) => {
  await page.goto("/squad");
  await page.getByRole("button", { name: /open profile$/i }).first().click();
  const career = page.getByRole("region", { name: "Career" });
  await expect(career).toBeVisible({ timeout: 15_000 });
  await expect(career.getByText(/No competitive matches yet|Matches/).first()).toBeVisible();
  await expect(career.getByText("Franchises")).toBeVisible();  // every player has joined a club
  // Career phase (development, prime or decline) and the shared ageing date, from the server.
  await expect(career.getByRole("list", { name: /^Career phase: (Development|Prime|Decline), age \d+$/ })).toBeVisible();
  await expect(career.getByText(/Every player in the game ages together; next on/)).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
  await page.goto("/s39");
  const archive = page.getByRole("region", { name: "Retired players" });
  await expect(archive).toBeVisible({ timeout: 15_000 });
  await archive.getByLabel("Search retired players by name").fill("zz");
  await archive.getByRole("button", { name: "Search" }).click();
  await expect(archive.getByText(/No retired player matches that name|retired/).first()).toBeVisible();
});

test("market lists live auctions with Crore prices", async ({ page }) => {
  await page.goto("/market");
  await expect(page.getByText(/^\d+\+? auctions? live$/)).toBeVisible();
  await expect(page.getByText(/₹\d/).first()).toBeVisible();
});

test("place a private maximum bid", async ({ page }) => {
  await page.goto(`/bid?l=${seed.bid_auction}`);
  await page.getByRole("button", { name: "Place bid" }).click();
  await expect(page.getByText("Bid placed.")).toBeVisible();
  await expect(page.getByText("You are leading").first()).toBeVisible();
});

test("buy now needs a confirmation and can be backed out of", async ({ page }) => {
  await page.goto(`/bid?l=${seed.buy_auction}`);
  await page.getByRole("button", { name: /Buy now for/ }).click();
  await expect(page.getByText(/This cannot be undone/)).toBeVisible();
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(page.getByRole("button", { name: /Buy now for/ })).toBeVisible();
  await page.getByRole("button", { name: /Buy now for/ }).click();
  await page.getByRole("button", { name: "Yes, buy now" }).click();
  await expect(page.getByText(/is yours/)).toBeVisible();
});

test("offline: cached squad stays readable with the banner", async ({ page, context }) => {
  await page.goto("/squad");
  await expect(page.getByRole("img", { name: /^Portrait of / }).first()).toBeVisible();
  await page.goto("/club");
  await context.setOffline(true);
  await page.getByRole("button", { name: /Squad/ }).last().click();
  await expect(page.getByRole("status").filter({ hasText: /Offline/ })).toBeVisible({ timeout: 15_000 });
  await context.setOffline(false);
});

test("a live match opens from the match screens with its score and decision state", async ({ page }) => {
  test.skip(!seed.live_fixture, "seed was made without --live");
  for (const id of ["s30", "s55"]) {
    await page.goto(`/${id}`);
    await expect(page.getByText(/Live, innings \d/).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Decision window|Toss|You are (bowling|batting)|The toss/).first()).toBeVisible();
    expect(await noHorizontalScroll(page)).toBe(true);
  }
});

test("spectator screen opens a live match without crashing and shows the public scoreboard", async ({ page }) => {
  // Regression (live check 2027-01-02): /watch crashed on first render, before the fixture had loaded.
  test.skip(!seed.live_fixture, "seed was made without --live");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`/watch?f=${seed.live_fixture}`);
  await expect(page.getByText(/Live, innings \d|Toss|won the toss/).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Something went wrong")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: /Commentary/ })).toBeVisible();
  // Spectators never get the decision controls.
  await expect(page.getByText(/Decision window/)).toHaveCount(0);
  expect(await noHorizontalScroll(page)).toBe(true);
  expect(errors).toEqual([]);
});

test("fixture lobby: pitch report names the published pitch, its effects and the toss rules", async ({ page }) => {
  test.skip(!seed.live_fixture, "seed was made without --live");
  await page.goto("/s29");
  const report = page.getByRole("region", { name: "Pitch report" });
  await expect(report).toBeVisible({ timeout: 15_000 });
  await expect(report.getByRole("heading", { name: /^(Balanced|Pace-friendly|Spin-friendly) pitch$/ })).toBeVisible();
  await expect(report.getByRole("img", { name: /Illustration of a (balanced|pace-friendly|spin-friendly) pitch/ })).toBeVisible();
  await expect(report.getByText(/take wickets more often|No type of bowler gets an edge/).first()).toBeVisible();
  await report.getByRole("button", { name: "How the toss works" }).click();
  await expect(report.getByText(/It is never re-tossed/)).toBeVisible();
  await expect(report.getByText(/bats first on a spin pitch and fields first on a pace or balanced pitch/)).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
  const a11y = await new AxeBuilder({ page }).include("[aria-label='Pitch report']").analyze();
  expect(a11y.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);
});

test("squad analysis ignores an old pitch-variant link and offers no pitch picks", async ({ page }) => {
  await page.goto("/analysis?variant=spin");
  await expect(page.getByRole("region", { name: "Bench cover" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("radio", { name: "Spin" })).toHaveCount(0);
});

test("keyboard: Tab reaches a squad row with a visible focus ring and Enter opens it", async ({ page }) => {
  await page.goto("/squad");
  await expect(page.getByRole("button", { name: /open profile$/i }).first()).toBeVisible();
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press("Tab");
    const on = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement;
      return /open profile$/i.test(e.textContent ?? "") ? getComputedStyle(e).outlineStyle : "";
    });
    if (on) { expect(on).not.toBe("none"); break; }
    if (i === 19) throw new Error("Tab never reached a squad row");
  }
  await page.keyboard.press("Enter");
  await expect(page.locator("h1:visible", { hasText: "Player profile" })).toBeVisible();
});

test("incoming trade: accept asks first; going back keeps it open; confirming completes it, or is refused while a match is live", async ({ page }) => {
  await page.goto("/s14");
  await page.getByText(/^E2E Bob /).first().click();
  await page.getByRole("button", { name: "Accept trade" }).click();
  await expect(page.getByText("Accept this trade?")).toBeVisible();
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(page.getByRole("button", { name: "Accept trade" })).toBeVisible();
  await page.getByRole("button", { name: "Accept trade" }).click();
  await page.getByRole("button", { name: "Yes, accept" }).click();
  if (seed.live_fixture) {
    // The seed put this club in a live match: squads are locked, so the server refuses and the screen says why.
    await expect(page.getByText(/squad is locked while a match is live/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Accept trade" })).toBeVisible();
  } else {
    await expect(page.getByText("Trade complete")).toBeVisible({ timeout: 10_000 });
  }
});

test("discover leagues: joining an open league marks the club as in it", async ({ page }) => {
  test.skip(!seed.league_name, "seed has no open league");
  await page.goto("/s22");
  const row = page.locator("div", { hasText: seed.league_name }).filter({ has: page.getByRole("button", { name: /^Join / }) }).last();
  await row.getByRole("button", { name: /^Join / }).click();
  // Joining returns to the Leagues hub, which now lists the league.
  await expect(page.getByText(seed.league_name ?? "").first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Discover leagues")).toHaveCount(0);
});

test("match plan: change the batting plan and save it", async ({ page }) => {
  await page.goto("/s20");
  await page.getByRole("radiogroup", { name: "Batting plan" }).getByRole("radio", { name: "Attack" }).click();
  await page.getByRole("button", { name: "Save match plan" }).click();
  await expect(page.getByText("Match plan saved.")).toBeVisible({ timeout: 10_000 });
});

test("squad analysis: size, balance and bench cover, never a recommended XI", async ({ page }) => {
  await page.goto("/analysis");
  await expect(page.getByRole("meter", { name: "Squad size" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("region", { name: "Bench cover" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recommended XI" })).toHaveCount(0);
  await expect(page.getByRole("radiogroup", { name: "Recommendation" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Bench cover" }).getByText(/rating change/)).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
});

test("player form: neutral until 3 matches on the profile; analysis and line-up give no form advice", async ({ page }) => {
  await page.goto("/squad");
  await page.getByRole("button", { name: /open profile$/i }).first().click();
  const form = page.getByRole("region", { name: "Form" });
  await expect(form).toBeVisible({ timeout: 15_000 });
  await expect(form.getByText("Neutral", { exact: true })).toBeVisible();  // no competitive matches in the seed
  await expect(form.getByText(/Form stays neutral until .+ has batted or bowled in 3 league or playoff matches/)).toBeVisible();
  await expect(form.getByText("Last five matches")).toBeVisible();
  await expect(form.getByText(/Ability still matters most/)).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
  await page.goto("/analysis");
  await expect(page.getByRole("region", { name: "Bench cover" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("region", { name: "Form" })).toHaveCount(0);
  await page.goto("/s18");
  await expect(page.getByText(/Starting XI, \d+ of 11/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/In form, not in your XI|Out of form in your XI/)).toHaveCount(0);  // never a pick/drop hint
  expect(await noHorizontalScroll(page)).toBe(true);
});

test("saved line-ups: save the current XI, rename it, then delete it", async ({ page }) => {
  await page.goto("/lineups");
  const name = `E2E ${Date.now() % 100000}`;
  await page.getByLabel("Save your current line-up as").fill(name);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("listitem", { name }).getByText("Main line-up")).toBeVisible();
  await page.getByRole("button", { name: `Rename ${name}` }).click();
  await page.getByRole("textbox", { name: `New name for ${name}`, exact: true }).fill(`${name} b`);
  await page.getByRole("button", { name: `Save new name for ${name}` }).click();
  await expect(page.getByRole("heading", { name: `${name} b` })).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: `Delete ${name} b` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { name: `${name} b` })).toHaveCount(0, { timeout: 10_000 });
});

test("bowlers by phase: pick a powerplay bowler and save", async ({ page }) => {
  await page.goto("/bowlplan");
  const pp = page.getByRole("region", { name: "Powerplay" });
  await expect(pp).toBeVisible({ timeout: 15_000 });
  const first = pp.getByRole("button", { pressed: false }).first();
  await first.click();
  await page.getByRole("button", { name: "Save bowling plan" }).click();
  await expect(page.getByText("Bowling plan saved.")).toBeVisible({ timeout: 10_000 });
});

test("squad: compare two of my players side by side", async ({ page }) => {
  await page.goto("/squad");
  await page.getByRole("button", { name: "Compare players" }).click();
  const rows = page.getByRole("button", { name: /select to compare$/i });
  await rows.nth(0).click();
  await rows.nth(1).click();
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await expect(page).toHaveURL(/compare\?ids=/);
});

test("squad: opened directly, the list knows who is in the XI (filter and tags)", async ({ page }) => {
  // Regression (live test 2027-01-01): the app's first load fetched only the roster, so on a cold
  // visit the XI filter showed nobody and no row carried its XI or Impact tag.
  await page.goto("/squad");
  await page.getByRole("button", { name: "XI", exact: true }).click();
  await expect(page.getByText("11 shown")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: /open profile$/i })).toHaveCount(11);
});

test("line-up: each tile shows the first name, so players who share a surname can be told apart", async ({ page }) => {
  await page.goto("/s18");
  const tiles = page.getByRole("button", { name: /^XI: / });
  await expect(tiles).toHaveCount(11, { timeout: 15_000 });
  for (const t of await tiles.all()) {
    const full = ((await t.getAttribute("aria-label")) ?? "").replace(/^XI: /, "").split(",")[0];
    expect((await t.innerText()).replace(/\s+/g, " ")).toContain(full);
  }
});

test("training: no suggested skill, train one, and the session shows in skill history", async ({ page }) => {
  await page.goto("/s17");
  const btn = page.getByRole("button", { name: /^Train / }).and(page.locator(":enabled")).first();
  await expect(btn).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel(/^Suggested training: /)).toHaveCount(0);
  const skill = (await btn.getAttribute("aria-label"))!.replace(/^Train /, "");
  await expect(page.getByRole("heading", { name: "Skill history" })).toBeVisible();
  await expect(page.getByText(/^No skill changes yet/)).toBeVisible();
  await page.getByRole("button", { name: `Train ${skill}`, exact: true }).click();
  await expect(page.getByText("Trained", { exact: true })).toBeVisible();
  await expect(page.getByRole("listitem", { name: new RegExp(`${skill} .*Training`) })).toBeVisible();
  await expect(page.getByLabel(/^Suggested training: /)).toHaveCount(0);
  expect(await noHorizontalScroll(page)).toBe(true);
});

test("scouting: open from the Club tab, choose what to look for, send for Coins, sign one, open his profile, back to Club", async ({ page }) => {
  test.skip(!seed.scouting, "seed was made without --scouting");
  await page.goto("/club");
  await page.getByRole("button", { name: /^Open scouting\. Your weekly scout is ready/ }).click();
  await expect(page).toHaveURL(/\/scout$/);
  await expect(page.getByRole("heading", { name: "Scouting", level: 1 })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/No prospects yet/)).toBeVisible();
  await page.getByLabel("Role").selectOption({ label: "Spinner" });
  await page.getByLabel("Looking for").selectOption({ index: 1 });
  await page.getByRole("button", { name: /^Send scout for 20 Coins/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /three prospects/ })).toBeVisible();
  const prospects = page.getByRole("region", { name: "This week's prospects" }).getByRole("listitem");
  await expect(prospects).toHaveCount(3);
  for (const p of await prospects.all()) await expect(p).toContainText("Spinner");
  await expect(page.getByText(/Your scout has been out this week/)).toBeVisible();
  const first = prospects.first();
  const name = (await first.locator(".serif").first().textContent()) ?? "";
  await first.getByRole("button", { name: /^Sign .* for ₹1 Cr$/ }).click();
  await expect(page.getByRole("status").filter({ hasText: `${name} has joined your squad.` })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Sign / })).toHaveCount(0);
  await expect(first).toContainText("Signed");
  expect(await noHorizontalScroll(page)).toBe(true);
  await first.getByRole("button", { name: `Open profile: ${name}` }).click();
  await expect(page).toHaveURL(/\/s16$/);
  await expect(page.getByText(name).filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Back", exact: true }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/scout$/);
  await page.getByRole("button", { name: "Back to Club" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/club$/);
  await expect(page.getByRole("button", { name: /^Open scouting\. Prospects are waiting|^Open scouting\. Your scout has been out/ })).toBeVisible({ timeout: 15_000 });
});

test("opposition report: opened from a rival's club page, it never shows their line-up", async ({ page }) => {
  test.skip(!seed.bob_club_id, "seed has no rival club");
  await page.goto(`/s39?c=${seed.bob_club_id}`);
  await page.getByRole("button", { name: /Opposition report/ }).click();
  await expect(page.getByRole("region", { name: "Key batters" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("region", { name: "How to play them" })).toHaveCount(0);
  await expect(page.getByText(/line-up, batting order, captain and match plans stay private/)).toBeVisible();
  for (const h of ["Key batters", "Key bowlers", "By phase", "Batting depth", "Bowling variety"]) {
    await expect(page.getByText(h, { exact: true }).first()).toBeVisible();
  }
  const text = (await page.locator("body").innerText()).toLowerCase();
  expect(text).not.toMatch(/playing xi|likely xi|\bbench\b|batting order:/);
  expect(await noHorizontalScroll(page)).toBe(true);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
});

test("support: send an in-app report and see it listed as open (screen 48)", async ({ page }) => {
  await page.goto("/s48");
  const form = page.getByRole("region", { name: "Report a problem" });
  await expect(form).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("region", { name: "Your reports" }).getByText(/No reports yet|Open, waiting for staff|Resolved/).first()).toBeVisible({ timeout: 15_000 });
  const send = form.getByRole("button", { name: "Send report" });
  await form.getByRole("button", { name: "Something is broken" }).click();
  await expect(form.getByRole("button", { name: "Something is broken" })).toHaveAttribute("aria-pressed", "true");
  await form.getByLabel(/What happened\?/).fill("Too short");
  await expect(form.getByText("1 more character needed")).toBeVisible();
  await expect(send).toBeDisabled();
  const text = `E2E report ${Date.now()}: the toss screen stayed blank after kick-off.`;
  await form.getByLabel(/What happened\?/).fill(text);
  await expect(form.getByText(`${text.length} / 2,000`)).toBeVisible();
  await send.click();
  await expect(form.getByText("Report sent")).toBeVisible();
  const mine = page.getByRole("region", { name: "Your reports" });
  const row = mine.getByRole("listitem").filter({ hasText: text });
  await expect(row).toBeVisible();
  await expect(row.getByText("Open, waiting for staff")).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
});

// Accessibility scan (axe-core) of the five main signed-in screens. Fails on serious or critical issues only;
// moderate and minor ones are printed so they stay visible without blocking.
// Tab screens show the primary navigation; squad tool screens (no tabs) show their Back button instead.
for (const [name, path, tabs] of [["Home", "/home", true], ["Squad", "/squad", true], ["Market", "/market", true], ["League", "/leagues", true], ["Wallet", "/s41", true], ["Squad analysis", "/analysis", false], ["Saved line-ups", "/lineups", false], ["Bowlers by phase", "/bowlplan", false], ["Captaincy", "/s54", false], ["Training", "/s17", false], ["Player profile", "/s16", true], ["Club history", "/s39", true], ["Support", "/s48", true], ["Scouting", "/scout", false]] as const) {
  test(`accessibility: ${name} has no serious or critical axe violations`, async ({ page }) => {
    await page.goto(path);
    await expect(tabs ? page.getByRole("navigation", { name: "Primary" }) : page.getByRole("button", { name: /^Back/ }).first()).toBeVisible({ timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/^Loading/).filter({ visible: true })).toHaveCount(0, { timeout: 15_000 });
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const fmt = (v: (typeof violations)[number]) => `${v.impact} ${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0, 5).map((n) => `${n.target.join(" ")} ${n.html.slice(0, 160)}`).join(" | ")}`;
    const blocking = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    const rest = violations.filter((v) => !blocking.includes(v));
    if (rest.length) console.log(`${name}: non-blocking axe findings\n${rest.map(fmt).join("\n")}`);
    expect(blocking.map(fmt), `${name}: serious or critical axe violations`).toEqual([]);
  });
}
