"use strict";
const { readFileSync, writeFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { createHash } = require("node:crypto");
const root = resolve(__dirname, "..");
const read = p => readFileSync(resolve(root, p), "utf8");
const { safeScriptJSON } = require("../setup/src/model");
function buildSetup() {
  const config = read("config.js").replace(
    "module.exports = { loadConfig, publicConfig };",
    "window.SetupConfig = { loadConfig, publicConfig, DEFAULT_PRESETS, DEFAULT_INCIDENT_TYPES, DEFAULT_ACTION_TYPES };"
  );
  const model = read("setup/src/model.js").replace("module.exports = {", "window.SetupModel = {");
  const sources = {
    tablet: read("integrations/libcal-tablet/tablet-customization.html"),
    mailer: read("integrations/google-apps-script/Code.gs"),
    manifest: read("integrations/google-apps-script/appsscript.json")
  };
  // No external code, requests or relative assets: one offline file.
  const script = [
    "(function(){\n" + config + "\n})();",
    "(function(){\n" + model + "\n})();",
    "window.SetupSources = " + safeScriptJSON(sources) + ";",
    "(function(){\n" + read("setup/src/wizard.js") + "\n})();"
  ].join("\n");
  if (/<\/script/i.test(script)) throw new Error("Unexpected HTML script terminator in installer JavaScript");
  const hash = createHash("sha256").update(script).digest("base64");
  const html = read("setup/src/wizard.html");
  if (!html.includes("<!--SETUP_SCRIPT-->") || !html.includes("__SCRIPT_HASH__")) throw new Error("Missing installer build markers");
  return html.replace("__SCRIPT_HASH__", hash).replace("<!--SETUP_SCRIPT-->", () => "<script>" + script + "</script>");
}
if (require.main === module) writeFileSync(resolve(root, "setup/index.html"), buildSetup(), "utf8");
module.exports = { buildSetup };
