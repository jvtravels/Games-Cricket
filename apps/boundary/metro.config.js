// Metro config: Expo's defaults plus two bundle-size shims. Checked against @expo/metro-config and
// metro-resolver in node_modules (CustomResolver: (context, moduleName, platform) => Resolution).
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const ZOD_LOCALES = path.join(__dirname, "shims", "zod-locales.js");
const ZOD_FROM_JSON_SCHEMA = path.join(__dirname, "shims", "zod-from-json-schema.js");

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // zod's `export * as locales` (in v4/classic/external.js and v4/core/index.js) pulls every message locale (~60 KB gzip) into the first load; only English is used.
  if (moduleName === "../locales/index.js" && /[\\/]node_modules[\\/]zod[\\/]v4[\\/](classic|core)[\\/]/.test(context.originModulePath)) {
    return { type: "sourceFile", filePath: ZOD_LOCALES };
  }
  // z.fromJSONSchema (classic/external.js only) is unused by the app.
  if (moduleName === "./from-json-schema.js" && /[\\/]node_modules[\\/]zod[\\/]v4[\\/]classic[\\/]/.test(context.originModulePath)) {
    return { type: "sourceFile", filePath: ZOD_FROM_JSON_SCHEMA };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
