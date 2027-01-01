// Replaces zod/v4/classic/from-json-schema.js in app bundles (see metro.config.js). The app never builds
// schemas from JSON Schema at runtime; calling z.fromJSONSchema fails loudly instead of silently.
export function fromJSONSchema() {
  throw new Error("z.fromJSONSchema is not included in this build");
}
