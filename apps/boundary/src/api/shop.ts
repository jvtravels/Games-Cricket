import { z } from "zod";
import { call } from "./client";

// Cosmetic shop (backend/app/domains/shop/service.py). Coins only; items never change play.
export const ShopItem = z.object({ sku: z.string(), kind: z.string(), name: z.string(), price_coins: z.number(), owned: z.boolean(), equipped: z.boolean() });
export type ShopItem = z.infer<typeof ShopItem>;
export const ShopOut = z.object({ items: z.array(ShopItem) });
const Done = z.object({ sku: z.string() }).passthrough();

export const shopApi = {
  items: () => call(ShopOut, "GET", "/shop"),
  buy: (sku: string) => call(Done, "POST", `/shop/${sku}/buy`, {}, true),
  equip: (sku: string) => call(Done, "POST", `/shop/${sku}/equip`, {}, true),
};
