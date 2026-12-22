"use strict";

function secureOrigin(raw) {
  let url;
  try { url = new URL(String(raw || "").trim()); } catch { throw new Error("Enter an HTTPS origin (no path)."); }
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash)
    throw new Error("Enter an HTTPS origin without a path, username or query.");
  return url.origin;
}
function line(value, label, max, required = false) {
  const text = String(value || "").trim();
  if ((required && !text) || text.length > max || /[\u0000-\u001f\u007f]/.test(text))
    throw new Error(label + " must be " + (required ? "nonempty and " : "") + "at most " + max + " characters on one line.");
  return text;
}
function spaceIds(raw) {
  const ids = String(raw || "").split(/[\s,]+/).filter(Boolean);
  if (!ids.length || ids.length > 100 || ids.some(id => !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))))
    throw new Error("Enter 1–100 numeric LibCal space/item IDs, separated by commas.");
  if (new Set(ids).size !== ids.length) throw new Error("Each tablet space ID must be unique.");
  return ids;
}
function warningMinutes(raw) {
  const vals = String(raw || "").split(/[\s,]+/).filter(Boolean);
  if (vals.some(v => !/^\d+$/.test(v) || Number(v) < 1 || Number(v) > 180))
    throw new Error("Warnings must use whole minutes from 1 to 180, or be blank.");
  return [...new Set(vals.map(Number))].sort((a,b) => b-a);
}
function splitLines(raw) { return String(raw || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean); }
function parsePresets(raw) {
  return splitLines(raw).map(row => {
    const index = row.indexOf("|");
    if (index < 1 || !row.slice(index + 1).trim()) throw new Error("Use Label | Message for each message preset.");
    return [row.slice(index + 1).trim(), row.slice(0, index).trim()];
  });
}
function hexSecret(cryptoApi) {
  const array = new Uint8Array(32);
  cryptoApi.getRandomValues(array);
  return Array.from(array, b => b.toString(16).padStart(2, "0")).join("");
}
function createSecrets(cryptoApi) {
  // Credentials live only in this page's JS memory, never a server or browser storage.
  const tokenMap = new Map();
  return {
    session: hexSecret(cryptoApi),
    incident: hexSecret(cryptoApi),
    forSpace(id) {
      if (!tokenMap.has(id)) tokenMap.set(id, hexSecret(cryptoApi));
      return tokenMap.get(id);
    }
  };
}
function mailProperties(input, secrets) {
  const name = line(input.libraryName, "Library name", 120, true);
  const domain = line(input.domain, "Workspace domain", 253, true).toLowerCase();
  const recipients = [...new Set(String(input.recipients || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean))];
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) throw new Error("Enter your Workspace domain.");
  if (!recipients.length || recipients.length > 20 || recipients.some(s => !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(s)))
    throw new Error("Enter 1–20 approved incident recipient email addresses, comma-separated.");
  return {
    POD_INCIDENT_SHARED_SECRET: secrets.incident,
    POD_INCIDENT_ALLOWED_RECIPIENTS: recipients.join(","),
    LIBRARY_NAME: name,
    ALLOWED_STAFF_DOMAIN: domain
  };
}
function tabletSettings(input, secrets, remote) {
  const dashboardUrl = remote ? secureOrigin(input.dashboardUrl) : "";
  const ids = remote ? spaceIds(input.spaceIds) : [];
  if (remote && !input.controlledTablets) throw new Error("Confirm tablet pages are controlled and approved for remote messages.");
  const tokens = Object.fromEntries(ids.map(id => [id, secrets.forSpace(id)]));
  const closingSchedule = {};
  (input.schedule || []).forEach((rule, i) => {
    if (!rule.end && !String(rule.notice || "").trim()) return;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(rule.end || "")) throw new Error("Set a valid reservation end time for each closing notice.");
    closingSchedule[i] = { end: rule.end, notice: line(rule.notice, "Closing notice", 350, true) };
  });
  let image = "";
  if (String(input.imageUrl || "").trim()) {
    let url;
    try { url = new URL(input.imageUrl); } catch { throw new Error("Use an HTTPS image URL."); }
    if (url.protocol !== "https:" || url.username || url.password) throw new Error("Use an HTTPS image URL.");
    image = url.href;
  }
  return {
    dashboardUrl,
    tabletToken: "",
    tabletTokens: tokens,
    hideNativeControls: Boolean(input.hideNativeControls),
    softRefreshEnabled: Boolean(input.softRefresh),
    softRefreshMs: 15000,
    warningMinutes: warningMinutes(input.warningMinutes),
    customImageUrl: image,
    customImageAlt: line(input.imageAlt, "Image description", 200) || "Reservation information",
    displayTitle: line(input.displayTitle, "Display title", 80) || "Space Display",
    messageTitle: line(input.messageTitle, "Message title", 80) || "Message from library staff",
    overtimeMessage: line(input.overtimeMessage, "Overtime message", 350, true),
    alertPollMs: 3000,
    alertDisplayMs: 20000,
    closingSchedule,
    closingReminder: line(input.closingReminder, "Closing reminder", 350)
  };
}
function safeScriptJSON(value, indent) {
  // Prevent any library-supplied text from ending an HTML script element or
  // creating a new tag, including a literal script end tag, ampersands and old Safari
  // line separator handling.
  return JSON.stringify(value, null, indent).replace(/[<>&\u2028\u2029]/g,
    c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}
function renderTablet(template, settings, spaceId = "") {
  const config = { ...settings };
  if (spaceId) {
    if (!Object.prototype.hasOwnProperty.call(settings.tabletTokens, spaceId)) throw new Error("Choose a configured space.");
    config.tabletTokens = { [spaceId]: settings.tabletTokens[spaceId] };
  }
  const pattern = /^window\.SpacesTabletConfig = \{[\s\S]*?^\};/gm;
  if ((template.match(pattern) || []).length !== 1) throw new Error("Unsupported tablet template.");
  return template.replace(pattern, () => "window.SpacesTabletConfig = " + safeScriptJSON(config, 2) + ";");
}
function makeSetup(input, secrets, loadConfig) {
  const dashboardUrl = secureOrigin(input.dashboardUrl);
  const settings = {
    LIBRARY_NAME: line(input.libraryName, "Library name", 120, true),
    LIBRARY_TIME_ZONE: line(input.timeZone, "Time zone", 100, true),
    LIBCAL_BASE_URL: secureOrigin(input.libcalUrl),
    LIBCAL_LOCATION_ID: line(input.locationId, "Location ID", 30, true),
    LIBCAL_CATEGORY_ID: line(input.categoryId, "Category ID", 30, true),
    LIBCAL_CLIENT_ID: line(input.libcalClientId, "LibCal client ID", 512, true),
    LIBCAL_CLIENT_SECRET: line(input.libcalSecret, "LibCal client secret", 4096, true),
    GOOGLE_CLIENT_ID: line(input.googleClientId, "Google client ID", 512, true),
    GOOGLE_CLIENT_SECRET: line(input.googleSecret, "Google client secret", 4096, true),
    GOOGLE_WORKSPACE_DOMAIN: line(input.domain, "Workspace domain", 253, true).toLowerCase(),
    ALLOWED_STAFF_EMAILS: line(input.staffEmails, "Staff emails", 15000, true),
    SPACE_LABEL: line(input.spaceLabel, "Singular space label", 40, true),
    SPACES_LABEL: line(input.spacesLabel, "Plural space label", 40, true),
    ALLOW_LIBCAL_EMBED: String(Boolean(input.embed)),
    ENABLE_CHECK_IN_OUT: String(Boolean(input.checkInOut)),
    ENABLE_OVERTIME_INDICATORS: String(Boolean(input.indicators)),
    ENABLE_OVERTIME_CHIMES: String(Boolean(input.chimes)),
    ENABLE_TABLET_MESSAGING: String(Boolean(input.messages)),
    ENABLE_INCIDENT_REPORTING: String(Boolean(input.incidents)),
    SHOW_PATRON_NAMES: String(Boolean(input.showNames)),
    LIBRARY_CARD_DISPLAY: input.cardDisplay || "hidden",
    LOG_PATRON_NAMES: "false",
    INCLUDE_INCIDENT_PATRON_NAMES: String(Boolean(input.incidents && input.incidentNames)),
    INCLUDE_INCIDENT_LIBRARY_CARDS: String(Boolean(input.incidents && input.incidentCards))
  };
  if (input.customOrigin) settings.APP_BASE_URL = dashboardUrl;
  if (String(input.cardField || "").trim()) settings.LIBCAL_CARD_FIELD = line(input.cardField, "Card field", 100);
  const remote = Boolean(input.chimes || input.messages);
  const tablet = remote || input.localTablet ? tabletSettings(input, secrets, remote) : null;
  if (remote) {
    settings.TABLET_TOKENS_JSON = JSON.stringify(tablet.tabletTokens);
    if (String(input.tabletOrigin || "").trim()) settings.LIBCAL_TABLET_ORIGIN = secureOrigin(input.tabletOrigin);
    if (input.messages && String(input.presets || "").trim())
      settings.TABLET_MESSAGE_PRESETS_JSON = JSON.stringify(parsePresets(input.presets));
  }
  let properties = null;
  if (input.incidents) {
    properties = mailProperties(input, secrets);
    settings.POD_INCIDENT_SCRIPT_URL = line(input.scriptUrl, "Apps Script /exec URL", 2048, true);
    settings.POD_INCIDENT_SHARED_SECRET = secrets.incident;
    settings.POD_INCIDENT_RECIPIENTS = properties.POD_INCIDENT_ALLOWED_RECIPIENTS;
    if (String(input.incidentTypes || "").trim()) settings.INCIDENT_TYPES_JSON = JSON.stringify(splitLines(input.incidentTypes));
    if (String(input.actionTypes || "").trim()) settings.INCIDENT_ACTION_TYPES_JSON = JSON.stringify(splitLines(input.actionTypes));
  }
  // A single quote is encoded so a .env import can represent the same JSON
  // using a conventional single-quoted dotenv value even with apostrophes.
  const bundle = JSON.stringify({version: 1, settings}).replace(/'/g, "\\u0027");
  // Reuse the *actual* server configuration parser in the offline wizard.
  const parsed = loadConfig({ SETUP_CONFIG_JSON: bundle, SESSION_SECRET: secrets.session,
    RENDER_EXTERNAL_URL: dashboardUrl });
  return { bundle, settings, dashboardUrl, tablet, properties, parsed,
    envFile: "NODE_ENV=production\nSKIP_INSTALL_DEPS=true\nSESSION_SECRET=" + secrets.session +
      "\nSETUP_CONFIG_JSON='" + bundle + "'\n" };
}

module.exports = { secureOrigin, line, spaceIds, warningMinutes, splitLines, parsePresets,
  createSecrets, mailProperties, tabletSettings, safeScriptJSON, renderTablet, makeSetup };
