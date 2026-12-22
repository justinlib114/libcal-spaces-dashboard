"use strict";

const DEFAULT_INCIDENT_TYPES = [
  "Overstayed reservation", "Reservation policy violation", "Disruptive behavior",
  "Items of value left behind", "Equipment damage", "Other"
];
const DEFAULT_ACTION_TYPES = [
  "Verbal reminder given", "Written warning issued", "Staff intervention required",
  "Referred to supervisor", "No action taken", "Other / follow-up required"
];
const DEFAULT_PRESETS = [
  ["Please visit the library service desk at your earliest convenience.", "Visit the service desk"],
  ["Please keep your voices down and be mindful of others.", "Keep noise levels down"],
  ["The library will be closing shortly. Please gather your belongings.", "Library closing soon"]
];
// The offline installer uses one private, versioned deployment value. The
// whitelist excludes host-managed values (PORT, NODE_ENV), session secrets and
// arbitrary process settings. Existing explicit environment variables win.
const SETUP_KEYS = new Set([
  "LIBRARY_NAME", "LIBRARY_TIME_ZONE", "LIBCAL_BASE_URL", "LIBCAL_CLIENT_ID",
  "LIBCAL_CLIENT_SECRET", "LIBCAL_LOCATION_ID", "LIBCAL_CATEGORY_ID",
  "APP_BASE_URL", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET",
  "GOOGLE_WORKSPACE_DOMAIN", "ALLOWED_STAFF_EMAILS",
  "SPACE_LABEL", "SPACES_LABEL", "ALLOW_LIBCAL_EMBED", "LIBCAL_TABLET_ORIGIN",
  "ENABLE_CHECK_IN_OUT", "ENABLE_OVERTIME_INDICATORS", "ENABLE_OVERTIME_CHIMES",
  "ENABLE_TABLET_MESSAGING", "ENABLE_INCIDENT_REPORTING", "TABLET_TOKENS_JSON",
  "TABLET_MESSAGE_PRESETS_JSON", "POD_INCIDENT_SCRIPT_URL",
  "POD_INCIDENT_SHARED_SECRET", "POD_INCIDENT_RECIPIENTS", "INCIDENT_TYPES_JSON",
  "INCIDENT_ACTION_TYPES_JSON", "SHOW_PATRON_NAMES", "LIBRARY_CARD_DISPLAY",
  "LIBCAL_CARD_FIELD", "LOG_PATRON_NAMES", "INCLUDE_INCIDENT_PATRON_NAMES",
  "INCLUDE_INCIDENT_LIBRARY_CARDS"
]);
function mergeSetupConfig(env) {
  const raw = String(env.SETUP_CONFIG_JSON ?? "").trim();
  if (!raw) return env;
  if (raw.length > 100000) throw new Error("SETUP_CONFIG_JSON is too large");
  let bundle;
  try { bundle = JSON.parse(raw); } catch { throw new Error("Invalid SETUP_CONFIG_JSON JSON"); }
  const isObject = v => v && typeof v === "object" && !Array.isArray(v);
  if (!isObject(bundle) || bundle.version !== 1 || !isObject(bundle.settings) ||
      Object.keys(bundle).some(k => k !== "version" && k !== "settings"))
    throw new Error("Invalid SETUP_CONFIG_JSON format; expected version 1 settings");
  // Never echo unknown keys, raw JSON or credential values in startup errors.
  for (const [key, val] of Object.entries(bundle.settings)) {
    if (!SETUP_KEYS.has(key) || typeof val !== "string")
      throw new Error("SETUP_CONFIG_JSON has an unsupported setting or value type");
  }
  return { ...bundle.settings, ...env };
}
function loadConfig(env = process.env) {
  env = mergeSetupConfig(env);
  const value = (key, fallback = "") => String(env[key] ?? fallback).trim();
  const required = (key, fallback = "") => {
    const v = value(key) || fallback;
    if (!v) throw new Error("Missing configuration: " + key);
    return v;
  };
  const flag = (key, fallback) => {
    const v = value(key);
    if (!v) return fallback;
    if (!/^(true|false)$/i.test(v)) throw new Error(key + " must be true or false");
    return v.toLowerCase() === "true";
  };
  const origin = (key, fallback = "") => {
    const v = required(key, fallback);
    let url;
    try { url = new URL(v); } catch { throw new Error(key + " must be an HTTPS origin"); }
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" ||
      url.search || url.hash) throw new Error(key + " must be an HTTPS origin without a path");
    return url.origin;
  };
  const label = (key, fallback, max = 120) => {
    const v = value(key, fallback);
    if (!v || v.length > max || /[\r\n\u0000-\u001f]/.test(v)) throw new Error("Invalid " + key);
    return v;
  };
  const id = (key, alias) => {
    const v = required(key, value(alias));
    if (!/^\d+$/.test(v) || !Number.isSafeInteger(Number(v)) || Number(v) <= 0)
      throw new Error(key + " must be a positive numeric ID");
    return v;
  };
  const json = (key, fallback) => {
    if (!value(key)) return fallback;
    try { return JSON.parse(value(key)); } catch { throw new Error("Invalid JSON: " + key); }
  };
  const list = (key, fallback) => {
    const arr = json(key, fallback);
    if (!Array.isArray(arr) || !arr.length || arr.length > 60 ||
      arr.some(x => typeof x !== "string" || !x.trim() || x.length > 80 || /[\r\n]/.test(x)))
      throw new Error(key + " must contain 1–60 non-empty strings of at most 80 characters");
    return [...new Set(arr.map(s => s.trim()))];
  };
  const emailList = (key, max = 1000) => {
    const emails = [...new Set(value(key).toLowerCase().split(",").map(s => s.trim()).filter(Boolean))];
    if (!emails.length || emails.length > max || emails.some(s => !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(s)))
      throw new Error("Invalid email list: " + key);
    return emails;
  };
  const timeZone = required("LIBRARY_TIME_ZONE");
  try { new Intl.DateTimeFormat("en-US", { timeZone }); }
  catch { throw new Error("LIBRARY_TIME_ZONE must be a valid IANA time zone"); }
  const libcalOrigin = origin("LIBCAL_BASE_URL");
  const appOrigin = origin("APP_BASE_URL", value("RENDER_EXTERNAL_URL"));
  const sessionSecret = required("SESSION_SECRET");
  if (sessionSecret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  const workspaceDomain = required("GOOGLE_WORKSPACE_DOMAIN").toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(workspaceDomain)) throw new Error("Invalid GOOGLE_WORKSPACE_DOMAIN");
  const allowedEmails = emailList("ALLOWED_STAFF_EMAILS");
  if (allowedEmails.some(email => email.split("@").pop() !== workspaceDomain))
    throw new Error("ALLOWED_STAFF_EMAILS must belong to GOOGLE_WORKSPACE_DOMAIN");
  const features = {
    checkInOut: flag("ENABLE_CHECK_IN_OUT", true),
    overtimeIndicators: flag("ENABLE_OVERTIME_INDICATORS", true),
    chimes: flag("ENABLE_OVERTIME_CHIMES", false),
    messages: flag("ENABLE_TABLET_MESSAGING", false),
    incidents: flag("ENABLE_INCIDENT_REPORTING", false),
  };
  const tabletTokens = new Map();
  if (features.chimes || features.messages) {
    const raw = json("TABLET_TOKENS_JSON", {});
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("TABLET_TOKENS_JSON must be an object");
    for (const [eid, token] of Object.entries(raw)) {
      if (!/^\d+$/.test(eid) || typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token))
        throw new Error("TABLET_TOKENS_JSON requires numeric space IDs and 64-character hexadecimal tokens");
      tabletTokens.set(eid, token.toLowerCase());
    }
    if (!tabletTokens.size || new Set(tabletTokens.values()).size !== tabletTokens.size)
      throw new Error("Configure unique tablet tokens before enabling tablet features");
  }
  const presets = json("TABLET_MESSAGE_PRESETS_JSON", DEFAULT_PRESETS);
  if (!Array.isArray(presets) || presets.length > 50 || presets.some(p =>
    !Array.isArray(p) || p.length !== 2 || typeof p[0] !== "string" || typeof p[1] !== "string" ||
    !p[0].trim() || p[0].length > 350 || !p[1].trim() || p[1].length > 100))
    throw new Error("TABLET_MESSAGE_PRESETS_JSON must be an array of [message, label] pairs");
  let incident = null;
  if (features.incidents) {
    const url = required("POD_INCIDENT_SCRIPT_URL");
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(url))
      throw new Error("POD_INCIDENT_SCRIPT_URL must be a Google Apps Script /exec URL");
    const secret = required("POD_INCIDENT_SHARED_SECRET");
    if (secret.length < 32) throw new Error("POD_INCIDENT_SHARED_SECRET must be at least 32 characters");
    incident = { url, secret, recipients: emailList("POD_INCIDENT_RECIPIENTS", 20) };
  }
  const cardMode = value("LIBRARY_CARD_DISPLAY", "hidden");
  if (!["hidden", "masked", "full"].includes(cardMode)) throw new Error("LIBRARY_CARD_DISPLAY must be hidden, masked or full");
  const cardField = value("LIBCAL_CARD_FIELD");
  if (cardField && !/^[a-zA-Z0-9_]+$/.test(cardField)) throw new Error("Invalid LIBCAL_CARD_FIELD");
  return {
    libraryName: label("LIBRARY_NAME", "Library"), timeZone,
    spaceLabel: label("SPACE_LABEL", "Space", 40), spacesLabel: label("SPACES_LABEL", "Spaces", 40),
    libcalOrigin, libcalApi: libcalOrigin + "/1.1",
    libcalClientId: required("LIBCAL_CLIENT_ID", value("CLIENT_ID_PHYSICAL")),
    libcalClientSecret: required("LIBCAL_CLIENT_SECRET", value("CLIENT_SECRET_PHYSICAL")),
    locationId: id("LIBCAL_LOCATION_ID", "PODS_LOCATION_ID"),
    categoryId: id("LIBCAL_CATEGORY_ID", "PODS_CATEGORY_ID"),
    appOrigin, redirectUri: appOrigin + "/auth/google/callback",
    tabletOrigin: origin("LIBCAL_TABLET_ORIGIN", libcalOrigin),
    allowEmbed: flag("ALLOW_LIBCAL_EMBED", false),
    googleClientId: required("GOOGLE_CLIENT_ID"), googleClientSecret: required("GOOGLE_CLIENT_SECRET"),
    workspaceDomain, allowedEmails, sessionSecret, features, tabletTokens, presets,
    incident, incidentTypes: list("INCIDENT_TYPES_JSON", DEFAULT_INCIDENT_TYPES),
    actionTypes: list("INCIDENT_ACTION_TYPES_JSON", DEFAULT_ACTION_TYPES),
    privacy: {
      showNames: flag("SHOW_PATRON_NAMES", true), cardMode, cardField,
      logNames: flag("LOG_PATRON_NAMES", false),
      includeIncidentNames: flag("INCLUDE_INCIDENT_PATRON_NAMES", false),
      includeIncidentCards: flag("INCLUDE_INCIDENT_LIBRARY_CARDS", false)
    }
  };
}
function publicConfig(config) {
  return {
    libraryName: config.libraryName, timeZone: config.timeZone,
    spaceLabel: config.spaceLabel, spacesLabel: config.spacesLabel,
    features: config.features, privacy: {
      showNames: config.privacy.showNames, cardMode: config.privacy.cardMode,
      includeIncidentNames: config.privacy.includeIncidentNames,
      includeIncidentCards: config.privacy.includeIncidentCards
    },
    presets: config.presets, incidentTypes: config.incidentTypes, actionTypes: config.actionTypes
  };
}
module.exports = { loadConfig, publicConfig };
