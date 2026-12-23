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
function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function validateTokenMap(value) {
  if (!object(value) || Object.keys(value).length > 1000)
    throw new Error("Invalid saved tablet credentials.");
  const tokens = new Map();
  for (const [id, token] of Object.entries(value)) {
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)) ||
        typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token))
      throw new Error("Saved tablet credentials require numeric item IDs and 64-character tokens.");
    tokens.set(id, token.toLowerCase());
  }
  if (new Set(tokens.values()).size !== tokens.size) throw new Error("Saved tablet tokens must be unique.");
  return tokens;
}
function createSecrets(cryptoApi, existing = null) {
  // Import never rotates credentials. An imported deployment has no session
  // secret: its existing Render SESSION_SECRET must be retained separately.
  if (existing && (!object(existing) || Object.keys(existing).some(k => !["tabletTokens","incidentSecret"].includes(k))))
    throw new Error("Invalid saved credentials.");
  const tokenMap = validateTokenMap(existing ? existing.tabletTokens : {});
  let incident = existing ? existing.incidentSecret : hexSecret(cryptoApi);
  if (incident !== null && (typeof incident !== "string" || incident.length < 32 || incident.length > 4096 ||
       incident !== incident.trim() || /[\u0000-\u001f\u007f]/.test(incident)))
    throw new Error("Invalid saved incident credential.");
  const session = existing ? null : hexSecret(cryptoApi);
  function freshToken() {
    let token;
    do { token = hexSecret(cryptoApi); }
    while ([...tokenMap.values()].includes(token) || token === incident || token === session);
    return token;
  }
  return {
    session,
    get incident() {
      if (incident === null) incident = freshToken();
      return incident;
    },
    hasIncident: () => incident !== null,
    peekSpace: id => tokenMap.get(id),
    forSpace(id) {
      if (!tokenMap.has(id)) tokenMap.set(id, freshToken());
      return tokenMap.get(id);
    },
    rotateSpace(id) {
      if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) throw new Error("Choose a valid tablet item ID.");
      tokenMap.set(id, freshToken());
    },
    rotateIncident() { incident = freshToken(); },
    snapshot() { return {tabletTokens: Object.fromEntries(tokenMap), incidentSecret: incident}; }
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
    LOG_PATRON_NAMES: String(Boolean(input.logNames)),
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
    if (typeof input.presets === "string")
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
  const parsed = loadConfig({ SETUP_CONFIG_JSON: bundle, SESSION_SECRET: secrets.session || "validation-only-session-secret-00000000",
    RENDER_EXTERNAL_URL: dashboardUrl });
  return { bundle, settings, dashboardUrl, tablet, properties, parsed,
    envFile: secrets.session ? "NODE_ENV=production\nSKIP_INSTALL_DEPS=true\nSESSION_SECRET=" + secrets.session +
      "\nSETUP_CONFIG_JSON='" + bundle + "'\n" : null };
}

// The private editor backup is deliberately not a Render bundle. It preserves
// local UI preferences and inactive integration credentials without uploading
// them to the deployed service. New fields must be explicitly allowlisted.
const EDITOR_FIELDS = [
  "libraryName","timeZone","spaceLabel","spacesLabel","libcalUrl","locationId",
  "categoryId","libcalClientId","libcalSecret","dashboardUrl","googleClientId",
  "googleSecret","domain","staffEmails","cardDisplay","cardField","spaceIds",
  "tabletOrigin","presets","displayTitle","warningMinutes","imageUrl","imageAlt",
  "messageTitle","overtimeMessage","closingReminder","recipients","incidentTypes",
  "actionTypes","scriptUrl"
];
const EDITOR_FLAGS = [
  "customOrigin","checkInOut","indicators","embed","localTablet","chimes","messages",
  "incidents","showNames","logNames","controlledTablets","hideNativeControls",
  "softRefresh","incidentNames","incidentCards"
];
const BACKUP_FORMAT = "libcal-spaces-editor";
const MAX_BACKUP_LENGTH = 500000;
function cleanEditor(input, defaults = {}, strict = false) {
  if (!object(input) || Object.keys(input).some(k => !EDITOR_FIELDS.includes(k) && !EDITOR_FLAGS.includes(k) && k !== "schedule"))
    throw new Error("Unsupported editor backup fields.");
  const out = {};
  for (const key of [...EDITOR_FIELDS,...EDITOR_FLAGS]) {
    const type = EDITOR_FLAGS.includes(key) ? "boolean" : "string";
    const value = Object.hasOwn(input,key) ? input[key] : strict ? undefined : defaults[key] ?? (type === "boolean" ? false : "");
    if (typeof value !== type || (type === "string" && value.length > 20000))
      throw new Error("Invalid editor backup field type or size.");
    out[key] = value;
  }
  const schedule = input.schedule ?? (strict ? null : []);
  if (!Array.isArray(schedule) || schedule.length > 7 ||
      schedule.some(rule => !object(rule) || Object.keys(rule).some(k=>k!=="end"&&k!=="notice") ||
        (rule.end !== undefined && (typeof rule.end !== "string" || (rule.end && !/^([01]\d|2[0-3]):[0-5]\d$/.test(rule.end)))) ||
        (rule.notice !== undefined && (typeof rule.notice !== "string" || rule.notice.length > 350))))
    throw new Error("Invalid saved closing schedule.");
  out.schedule = Array.from({length:7},(_,i)=>({end:schedule[i]?.end || "",notice:schedule[i]?.notice || ""}));
  return out;
}
function makeBackup(input, secrets, loadConfig, details = {}) {
  // The backup is only created after successful deployment validation. This
  // also generates credentials for newly selected spaces, if needed.
  const editor = cleanEditor(input);
  makeSetup(editor, secrets, loadConfig);
  return JSON.stringify({
    format: BACKUP_FORMAT, version: 1, editor,
    credentials: secrets.snapshot(),
    tabletPreferencesKnown: details.tabletPreferencesKnown !== false
  }, null, 2);
}
function parseSavedJSON(text) {
  if (typeof text !== "string" || text.length > MAX_BACKUP_LENGTH)
    throw new Error("Setup file is too large.");
  try { return JSON.parse(text.trim()); }
  catch { throw new Error("Select a valid private setup JSON file or paste the SETUP_CONFIG_JSON value (JSON only)."); }
}
function presetText(presets) {
  // The editor represents a preset as a single line, Label | Message.
  // Reject hand-edited legacy values that cannot round-trip instead of
  // silently changing their meaning.
  if (presets.some(([msg,label])=>/[\r\n]/.test(msg+label) || label.includes("|") || msg !== msg.trim() || label !== label.trim()))
    throw new Error("One or more saved message presets cannot be represented by the one-line editor.");
  return presets.map(([msg,label])=>label+" | "+msg).join("\n");
}
function restoreSetup(text, cryptoApi, loadConfig, defaults) {
  const saved = parseSavedJSON(text);
  if (!object(saved)) throw new Error("Invalid setup JSON.");
  if (saved.format === BACKUP_FORMAT) {
    if (saved.version !== 1 || Object.keys(saved).some(k=>!["format","version","editor","credentials","tabletPreferencesKnown"].includes(k)) ||
        typeof saved.tabletPreferencesKnown !== "boolean")
      throw new Error("Unsupported complete setup backup version.");
    const input = cleanEditor(saved.editor, {}, true);
    if (!object(saved.credentials) || !Object.hasOwn(saved.credentials,"tabletTokens") || !Object.hasOwn(saved.credentials,"incidentSecret"))
      throw new Error("Missing credentials from the complete setup backup.");
    const secrets = createSecrets(cryptoApi, saved.credentials);
    if ((input.chimes || input.messages) && spaceIds(input.spaceIds).some(id=>!secrets.peekSpace(id)))
      throw new Error("The backup is missing one or more selected tablet credentials.");
    if (input.incidents && !secrets.hasIncident()) throw new Error("The backup is missing the incident credential.");
    // Full backups must not silently create or replace active credentials.
    makeSetup(input,secrets,loadConfig);
    return {input,secrets,kind:"complete",tabletPreferencesKnown:saved.tabletPreferencesKnown};
  }
  // Existing beta.2 SETUP_CONFIG_JSON. Reuse the server's allowlist and strong
  // validation, with a placeholder origin only for host-assigned Render URLs.
  const c = loadConfig({SETUP_CONFIG_JSON:JSON.stringify(saved),
    SESSION_SECRET:"validation-only-session-secret-00000000", RENDER_EXTERNAL_URL:"https://setup.invalid"});
  // loadConfig accepts an absent bundle (e.g. empty env); require the actual
  // versioned object so arbitrary JSON is never imported.
  if (saved.version !== 1 || !object(saved.settings)) throw new Error("Expected a version 1 Render setup configuration.");
  const st = saved.settings;
  let tokens = {};
  if (st.TABLET_TOKENS_JSON && st.TABLET_TOKENS_JSON.trim()) {
    try { tokens = JSON.parse(st.TABLET_TOKENS_JSON); } catch { throw new Error("Invalid saved tablet credentials."); }
  }
  const normalizedTokens = Object.fromEntries(validateTokenMap(tokens));
  const incidentSecret = st.POD_INCIDENT_SHARED_SECRET?.trim() || null;
  const secrets = createSecrets(cryptoApi,{tabletTokens:normalizedTokens,incidentSecret});
  const remote = c.features.chimes || c.features.messages;
  const input = cleanEditor({
    libraryName:c.libraryName,timeZone:c.timeZone,spaceLabel:c.spaceLabel,spacesLabel:c.spacesLabel,
    libcalUrl:c.libcalOrigin,locationId:c.locationId,categoryId:c.categoryId,
    libcalClientId:c.libcalClientId,libcalSecret:c.libcalClientSecret,
    dashboardUrl:st.APP_BASE_URL?.trim() ? c.appOrigin : "",customOrigin:Boolean(st.APP_BASE_URL?.trim()),
    googleClientId:c.googleClientId,googleSecret:c.googleClientSecret,domain:c.workspaceDomain,
    staffEmails:c.allowedEmails.join(", "),checkInOut:c.features.checkInOut,indicators:c.features.overtimeIndicators,
    embed:c.allowEmbed,localTablet:remote,chimes:c.features.chimes,messages:c.features.messages,
    incidents:c.features.incidents,showNames:c.privacy.showNames,logNames:c.privacy.logNames,
    cardDisplay:c.privacy.cardMode,cardField:c.privacy.cardField,
    controlledTablets:false,spaceIds:Object.keys(normalizedTokens).join(", "),
    tabletOrigin:st.LIBCAL_TABLET_ORIGIN?.trim() || "",presets:presetText(c.presets),
    recipients:c.incident ? c.incident.recipients.join(", ") : st.POD_INCIDENT_RECIPIENTS || "",
    scriptUrl:c.incident?.url || st.POD_INCIDENT_SCRIPT_URL || "",
    incidentTypes:c.incidentTypes.join("\n"),actionTypes:c.actionTypes.join("\n"),
    incidentNames:c.privacy.includeIncidentNames,incidentCards:c.privacy.includeIncidentCards
  },defaults);
  if (remote) spaceIds(input.spaceIds);
  return {input,secrets,kind:"deployment",tabletPreferencesKnown:false};
}
function restoreTabletPreferences(html, input, secrets) {
  // Parse only the JSON assignment written by renderTablet. Never evaluate,
  // insert, open or execute the uploaded HTML. Accept beta.2 and newer
  // generated files, not arbitrary hand-written JavaScript.
  if (typeof html !== "string" || html.length > MAX_BACKUP_LENGTH)
    throw new Error("Tablet customization file is too large.");
  const matches = [...html.matchAll(/^window\.SpacesTabletConfig = (\{[\s\S]*?^\});/gm)];
  if (matches.length !== 1) throw new Error("Choose a tablet HTML file generated by the installation wizard.");
  let t;
  try { t = JSON.parse(matches[0][1]); } catch { throw new Error("Cannot read the saved tablet configuration as JSON."); }
  if (!object(t) || t.tabletToken !== "" || !object(t.tabletTokens) || !object(t.closingSchedule) ||
      !Array.isArray(t.warningMinutes) || t.warningMinutes.some(n=>!Number.isSafeInteger(n)) ||
      typeof t.hideNativeControls !== "boolean" || typeof t.softRefreshEnabled !== "boolean")
    throw new Error("Unsupported saved tablet customization.");
  const tokens = validateTokenMap(t.tabletTokens);
  // Reject code from another installation or out-of-sync credentials. The
  // Render JSON remains the source of truth for tokens.
  const remote = Boolean(input.chimes || input.messages);
  if (remote && !tokens.size) throw new Error("This tablet code has no matching remote credentials.");
  if ((!remote && tokens.size) || [...tokens].some(([id,token])=>secrets.peekSpace(id)!==token))
    throw new Error("Tablet credentials do not match the imported Render configuration. No values were changed.");
  let dashboardUrl = input.dashboardUrl;
  if (t.dashboardUrl) {
    const restoredUrl = secureOrigin(t.dashboardUrl);
    if (dashboardUrl && secureOrigin(dashboardUrl)!==restoredUrl)
      throw new Error("Tablet and planned dashboard URLs differ. Confirm the correct URL before importing.");
    dashboardUrl = restoredUrl;
  }
  const keys = Object.keys(t.closingSchedule);
  if (keys.some(key=>!/^([0-6])$/.test(key))) throw new Error("Invalid saved tablet closing schedule.");
  const preferences = {
    dashboardUrl,localTablet:true,hideNativeControls:t.hideNativeControls,
    softRefresh:t.softRefreshEnabled,warningMinutes:t.warningMinutes.join(", "),
    imageUrl:t.customImageUrl,imageAlt:t.customImageAlt,displayTitle:t.displayTitle,
    messageTitle:t.messageTitle,overtimeMessage:t.overtimeMessage,closingReminder:t.closingReminder,
    schedule:Array.from({length:7},(_,i)=>t.closingSchedule[i] ?? {end:"",notice:""})
  };
  const restored = cleanEditor({...input,...preferences});
  // Validate the actual form settings without minting credentials or asking the
  // user to approve remote access again during import.
  if (remote && spaceIds(restored.spaceIds).some(id=>!secrets.peekSpace(id)))
    throw new Error("One or more selected spaces has no saved token. Review the selected item IDs before importing tablet preferences.");
  tabletSettings({...restored,controlledTablets:true},secrets,remote);
  return restored;
}
module.exports = { secureOrigin, line, spaceIds, warningMinutes, splitLines, parsePresets,
  createSecrets, mailProperties, tabletSettings, safeScriptJSON, renderTablet, makeSetup,
  EDITOR_FIELDS, EDITOR_FLAGS, MAX_BACKUP_LENGTH, makeBackup, restoreSetup, restoreTabletPreferences };
