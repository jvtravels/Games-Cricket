import { expect, test } from "@playwright/test";
import { Me } from "../src/api/client";
import { PrivacyState } from "../src/api/account";
import { AdOffer } from "../src/api/ads";
import { COOKIES, LEGAL_PAGES, LEGAL_VERSION, PRIVACY, TERMS } from "../src/legal/content";

test("privacy state parses, nothing accepted by default", () => {
  const s = PrivacyState.parse({ legal_version: LEGAL_VERSION, accepted_version: null, accepted_at: null, legal_accepted: false,
    adult_confirmed: false, adult_confirmed_at: null, personalized_ads: false });
  expect(s.legal_accepted).toBe(false);
  expect(s.personalized_ads).toBe(false);
});

test("an older server without legal_accepted or personalized still parses", () => {
  const me = Me.parse({ account_id: "a", status: "active", club: null });
  expect(me.legal_accepted).toBeUndefined();
  expect(AdOffer.parse({ offer_id: "o", currency: "purse", amount: 5000, expires_at: "2027-01-02T00:00:00Z" }).personalized).toBeUndefined();
});

test("the three legal pages have content and say the true things", () => {
  for (const p of Object.values(LEGAL_PAGES)) expect(p.sections.length).toBeGreaterThan(2);
  const all = (p: typeof PRIVACY) => JSON.stringify(p);
  expect(all(PRIVACY)).toContain("18 or older");
  expect(all(PRIVACY)).toContain("14 days");
  expect(all(TERMS)).toContain("no cash value");
  expect(all(COOKIES)).toContain("non-personalised by default");
  expect(LEGAL_VERSION).toMatch(/^legal-\d{4}-\d{2}-\d{2}$/);
});
