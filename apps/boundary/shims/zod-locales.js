// Replaces zod/v4/locales/index.js in app bundles (see metro.config.js). zod's classic build re-exports all of
// its ~50 message locales as `z.locales`; the app only uses the English default, which zod registers itself
// from ../locales/en.js. Keeping `en` means `z.locales.en()` still works; any other locale is undefined.
export { default as en } from "../node_modules/zod/v4/locales/en.js";
