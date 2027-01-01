import { z } from "zod";
import { call } from "./client";

// Club identity (backend/app/domains/identity/service.py). Free presets only; the server owns the lists.
export const Identity = z.object({
  crest: z.string(), kit_primary: z.string(), kit_secondary: z.string(), kit_pattern: z.string(), avatar: z.string(),
  options: z.object({ crests: z.array(z.string()), colors: z.array(z.string()), patterns: z.array(z.string()), avatars: z.array(z.string()) }),
});
export type Identity = z.infer<typeof Identity>;
export type IdentityChange = Partial<Omit<Identity, "options">>;

export const identityApi = {
  get: () => call(Identity, "GET", "/club/identity"),
  save: (c: IdentityChange) => call(Identity, "PUT", "/club/identity", c, true),
};
