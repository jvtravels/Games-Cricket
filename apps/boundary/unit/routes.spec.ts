import { expect, test } from "@playwright/test";
import { API_SCREENS, NOT_BUILT, routeKind } from "../src/screens/routes";

// The online build's route table: real screens, honest "Not available yet" pages, and nothing from the prototype.

test("screens the online build has resolve to a screen", () => {
  for (const id of ["home", "squad", "market", "bid", "leagues", "s41", "live"]) expect(routeKind(id)).toBe("screen");
});

test("designed but unbuilt screens say Not available yet instead of showing demo data", () => {
  for (const id of ["s34", "s43", "s45", "s46", "e01", "e20"]) expect(routeKind(id)).toBe("not-built");
  for (const id of NOT_BUILT) expect(API_SCREENS[id]).toBeUndefined();
});

test("unknown ids and prototype-only names are not found", () => {
  for (const id of [undefined, "", "nope", "toString", "__proto__", "constructor"]) expect(routeKind(id)).toBe("not-found");
});
