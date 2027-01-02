import { expect, test } from "@playwright/test";
import { activeCurrency, checkMoney, currencyOf, currencySymbol, formatMoney, moneyUnit, setSavedRegion } from "../src/money";
import { COUNTRY_CURRENCY, CURRENCIES } from "../src/data/countries";

test.afterEach(() => setSavedRegion(null));

test("the same purse reads naturally in every currency, with no conversion", () => {
  // 4000 units = 40 crore = 400 million, the welcome purse
  expect(formatMoney(4000, "INR")).toBe("₹40 Cr");
  expect(formatMoney(4000, "GBP")).toBe("£400M");
  expect(formatMoney(4000, "USD")).toBe("$400M");
  expect(formatMoney(4000, "AUD")).toBe("$400M");
  expect(formatMoney(4000, "PKR")).toBe("Rs 40 Cr");
  expect(formatMoney(4000, "EUR")).toBe("€400M");
});

test("small and odd amounts stay exact", () => {
  expect(formatMoney(150, "INR")).toBe("₹1.50 Cr");
  expect(formatMoney(55, "INR")).toBe("₹55 L");
  expect(formatMoney(5, "GBP")).toBe("£500K");
  expect(formatMoney(15, "GBP")).toBe("£1.5M");
  expect(formatMoney(1234, "USD")).toBe("$123.4M");
  expect(formatMoney(-25, "USD")).toBe("-$2.5M");
  expect(formatMoney(0, "USD")).toBe("$0K");
});

test("typing amounts: whole lakh in India, millions with one decimal elsewhere", () => {
  const inr = moneyUnit("INR"), usd = moneyUnit("USD");
  expect(inr.short).toBe("L");
  expect(inr.parse(inr.clean("12a5"))).toBe(125);
  expect(inr.text(125)).toBe("125");
  expect(usd.short).toBe("M");
  expect(usd.clean("1,55x")).toBe("1.5");
  expect(usd.parse("1.5")).toBe(15);
  expect(usd.parse("12")).toBe(120);
  expect(usd.parse("")).toBeNaN();
  expect(usd.text(15)).toBe("1.5");
  expect(usd.text(120)).toBe("12");
  for (const n of [1, 9, 10, 55, 1234, 20000]) expect(usd.parse(usd.text(n))).toBe(n);
});

test("range problems are worded in the player's money", () => {
  expect(checkMoney(5, 10, 10000, "Starting price", "GBP")).toBe("Starting price must be at least £1M.");
  expect(checkMoney(20000, 10, 10000, "Starting price", "INR")).toBe("Starting price can't be more than ₹100 Cr.");
  expect(checkMoney(500, 10, 10000, "Starting price", "USD")).toBeNull();
});

test("saved choice wins, then country, then a default", () => {
  setSavedRegion({ country: "GB", currency: "INR" });
  expect(activeCurrency()).toBe("INR");
  setSavedRegion({ country: "ZA", currency: null });
  expect(activeCurrency()).toBe("ZAR");
  expect(currencyOf("XX")).toBe("USD");
  expect(currencyOf(null)).toBe("USD");
});

test("every listed currency has a symbol to show", () => {
  expect(Object.keys(COUNTRY_CURRENCY).length).toBeGreaterThan(240);
  for (const c of CURRENCIES) expect(currencySymbol(c).length).toBeGreaterThan(0);
});
