"use strict";
const m = window.SetupModel;
const cfg = window.SetupConfig;
const sources = window.SetupSources;
const $ = id => document.getElementById(id);
const form = $("wizard");
const panels = Array.from(document.querySelectorAll("[data-panel]"));
const nav = Array.from(document.querySelectorAll("[data-step]"));
const fields = [...m.EDITOR_FIELDS,...m.EDITOR_FLAGS].map($);
let current = 0;
let furthest = 0;
let imported = false;
let dirty = false;
let tabletPreferencesKnown = true;
let rotatedSpaces = new Set();
let incidentRotated = false;
let secrets;
try { secrets = m.createSecrets(window.crypto); }
catch {
  $("error").textContent = "This browser cannot generate secure credentials. Open the installer in a modern browser.";
  $("error").hidden = false;
  $("next").disabled = true;
  return;
}
const zoneList = $("zones");
let zones = ["America/New_York","America/Chicago","America/Denver","America/Los_Angeles","Europe/London","Etc/UTC"];
try { if (Intl.supportedValuesOf) zones = [...new Set(zones.concat(Intl.supportedValuesOf("timeZone")))]; } catch {}
zones.forEach(z => { const node = document.createElement("option"); node.value = z; zoneList.appendChild(node); });
$("timeZone").value = Intl.DateTimeFormat().resolvedOptions().timeZone || "Etc/UTC";
$("presets").value = cfg.DEFAULT_PRESETS.map(pair => pair[1] + " | " + pair[0]).join("\n");
$("incidentTypes").value = cfg.DEFAULT_INCIDENT_TYPES.join("\n");
$("actionTypes").value = cfg.DEFAULT_ACTION_TYPES.join("\n");

const days = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
days.forEach((day, i) => {
  const row = document.createElement("div");
  row.className = "schedule";
  const label = document.createElement("label");
  label.htmlFor = "schedule-end-" + i;
  label.textContent = day;
  const end = document.createElement("input");
  end.type = "time"; end.id = label.htmlFor; end.setAttribute("aria-label", day + " final reservation end time");
  const notice = document.createElement("input");
  notice.type = "text"; notice.id = "schedule-notice-" + i; notice.maxLength = 350;
  notice.placeholder = "Closing notice"; notice.setAttribute("aria-label", day + " closing notice");
  row.append(label,end,notice); $("schedule").appendChild(row);
});
function state() {
  const result = {};
  fields.forEach(field => {
    result[field.id] = field.type === "checkbox" ? field.checked : field.value;
  });
  result.schedule = days.map((_, i) => ({end: $("schedule-end-" + i).value, notice: $("schedule-notice-" + i).value}));
  return result;
}
const defaultInput = state();
function setState(input) {
  fields.forEach(field => {
    if (field.type === "checkbox") field.checked = input[field.id];
    else field.value = input[field.id];
  });
  days.forEach((_,i)=>{
    $("schedule-end-"+i).value = input.schedule[i]?.end || "";
    $("schedule-notice-"+i).value = input.schedule[i]?.notice || "";
  });
}
function error(message) { $("error").textContent = message || ""; $("error").hidden = !message; }
function status(message) { $("status").textContent = message || ""; }
function hideCopy() { $("copy-text").value = ""; $("copy-fallback").hidden = true; }
function showCopy(text) {
  $("copy-text").value = text;
  $("copy-fallback").hidden = false;
  $("copy-text").focus(); $("copy-text").select();
}
async function copy(text) {
  hideCopy();
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(String(text));
    status("Copied to clipboard.");
  } catch {
    showCopy(String(text));
    status("Select and copy the displayed value manually.");
  }
}
function download(name, contents, mime) {
  const url = URL.createObjectURL(new Blob([contents], {type:mime || "text/plain;charset=utf-8"}));
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  // Revoke after the download navigation has had time to begin.
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  status("Download requested: " + name);
}
function action(id, handler) {
  $(id).addEventListener("click", () => {
    error(""); status("");
    try { handler(); } catch (e) { error(e.message || "Configuration could not be prepared."); }
  });
}
function refreshSections() {
  const s = state();
  const remote = s.chimes || s.messages;
  const tablet = remote || s.localTablet;
  $("remote-section").hidden = !remote;
  $("tablet-section").hidden = !tablet;
  $("presets-section").hidden = !s.messages;
  $("incident-section").hidden = !s.incidents;
  $("no-integrations").hidden = Boolean(tablet || s.incidents);
  $("unknown-tablet").hidden = tabletPreferencesKnown;
  refreshCredentialControls();
}
function refreshCredentialControls() {
  const select = $("rotate-tablet-id");
  const selected = select.value;
  let ids = [];
  try { ids = m.spaceIds(state().spaceIds); } catch {}
  select.replaceChildren();
  for (const id of ids) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = "Space " + id + (secrets.peekSpace(id) ? " — saved token" : " — new");
    select.appendChild(option);
  }
  if (ids.includes(selected)) select.value=selected;
  updateCredentialStatus();
}
function updateCredentialStatus() {
  const selected = $("rotate-tablet-id").value;
  const has = Boolean(selected && secrets.peekSpace(selected));
  $("rotate-tablet").disabled = !has;
  $("tablet-credential-status").textContent = has ? (rotatedSpaces.has(selected) ?
    "New token prepared; replace this space's tablet code before testing." : "Existing token retained.") :
    "New spaces receive a token when tablet code or deployment settings are prepared.";
  $("rotate-incident").disabled = !secrets.hasIncident();
  $("incident-credential-status").textContent = incidentRotated ?
    "New secret prepared; copy the updated Apps Script property before testing." :
    secrets.hasIncident() ? "Existing secret retained." : "A new secret will be generated when preparing the mailer.";
}
function clearPreviews() {
  hideCopy();
  $("tablet-output").hidden = true;
  $("properties").hidden = true;
  $("property-rows").replaceChildren();
}
function applyImport(value) {
  const restored = m.restoreSetup(value,window.crypto,cfg.loadConfig,defaultInput);
  if (dirty && !window.confirm("Replace the current unsaved wizard entries with this private configuration?")) return;
  secrets = restored.secrets;
  imported = true;
  tabletPreferencesKnown = restored.tabletPreferencesKnown;
  rotatedSpaces = new Set(); incidentRotated = false;
  setState(restored.input);
  dirty = false; furthest = 0;
  clearPreviews(); refreshSections();
  $("import-json").value = "";
  $("restore-tablet-box").hidden = false;
  $("not-deployed").checked = false;
  $("restore-tablet-hint").textContent = tabletPreferencesKnown ?
    "Your display preferences were restored from the complete setup. Optionally load a matching generated tablet HTML to replace those preferences." :
    "Older Render JSON does not contain display preferences. Restore a matching wizard-generated tablet HTML if you saved it, or leave existing tablet code unchanged.";
  $("import-note").textContent = restored.kind === "complete" ?
    "Complete setup restored. Saved integration credentials were retained; keep your existing Render SESSION_SECRET." :
    "Render settings and saved credentials restored. Enter the actual dashboard URL if blank and re-confirm remote tablet approval if enabled. Keep the existing SESSION_SECRET.";
  $("import-note").hidden = false;
  go(0);
  status("Configuration imported. No live service was changed.");
}
function readLocalFile(fileInput, apply) {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  fileInput.value = "";
  error(""); status("");
  if (file.size > m.MAX_BACKUP_LENGTH) { error("Selected file is too large."); return; }
  const reader = new FileReader();
  reader.onerror = () => error("Could not read the selected local file.");
  reader.onload = () => {
    try { apply(String(reader.result)); } catch(e){ error(e.message || "Unable to import the selected file."); }
  };
  reader.readAsText(file);
}
action("import-paste",()=>applyImport($("import-json").value));
$("setup-file").addEventListener("change",()=>readLocalFile($("setup-file"),applyImport));
$("tablet-file").addEventListener("change",()=>readLocalFile($("tablet-file"),value=>{
  if (!imported) throw new Error("Import the private Render JSON or complete setup first.");
  const restored = m.restoreTabletPreferences(value,state(),secrets);
  setState(restored);
  tabletPreferencesKnown=true; dirty=true;
  clearPreviews(); refreshSections();
  $("restore-tablet-hint").textContent = "Display and closing preferences restored from the matching tablet HTML.";
  status("Tablet preferences restored. Credentials were not changed.");
}));
$("rotate-tablet-id").addEventListener("change",updateCredentialStatus);
action("rotate-tablet",()=>{
  const id = $("rotate-tablet-id").value;
  if (!secrets.peekSpace(id)) throw new Error("Choose a space with an existing token.");
  if (!window.confirm("Rotate the token only for space "+id+"? Its old tablet code will stop authenticating after the new Render settings are applied. Replace that tablet's code (or shared customization) when deploying.")) return;
  secrets.rotateSpace(id); rotatedSpaces.add(id); dirty=true;
  clearPreviews(); refreshCredentialControls();
  status("Selected tablet token rotated locally. Prepare replacement tablet code.");
});
action("rotate-incident",()=>{
  if (!secrets.hasIncident()) throw new Error("Prepare the incident mailer first.");
  if (!window.confirm("Rotate the incident shared secret? Update Apps Script and Render together; otherwise incident emails will fail.")) return;
  secrets.rotateIncident(); incidentRotated=true; dirty=true;
  clearPreviews(); refreshCredentialControls();
  status("Incident secret rotated locally. Generate updated script properties.");
});
function validatePanel(index) {
  // Only validate controls in this visible step, including selected sections.
  for (const input of panels[index].querySelectorAll("input,textarea,select")) {
    if (input.disabled || input.closest("[hidden]") || input.type === "checkbox") continue;
    if (!input.checkValidity()) {
      const desc = input.labels && input.labels[0] ? input.labels[0].textContent.trim() : input.getAttribute("aria-label") || input.id;
      input.focus();
      throw new Error(desc + ": " + input.validationMessage);
    }
  }
  const s = state();
  if (index === 0) {
    m.secureOrigin(s.libcalUrl); m.secureOrigin(s.dashboardUrl);
    try { new Intl.DateTimeFormat("en-US", {timeZone:s.timeZone.trim()}); }
    catch { throw new Error("Choose a valid IANA time zone, such as America/New_York."); }
    for (const [label,v] of [["Location",s.locationId],["Category",s.categoryId]]) {
      if (!/^[0-9]+$/.test(v) || !Number.isSafeInteger(Number(v)) || Number(v)<1) throw new Error(label + " ID must be a positive integer.");
    }
  }
  if (index === 1) {
    const domain = s.domain.trim().toLowerCase();
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) throw new Error("Enter your institutional Workspace domain without a URL or @.");
    const emails = s.staffEmails.split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
    if (!emails.length || emails.some(e=>!/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(e) || e.split("@").pop() !== domain))
      throw new Error("All authorized staff addresses must belong to the Workspace domain.");
  }
}
function result() { return m.makeSetup(state(), secrets, cfg.loadConfig); }
function showReview(prepared) {
  const c = prepared.parsed;
  const features = [
    ["Check-in/out",c.features.checkInOut],["Overtime indicators",c.features.overtimeIndicators],
    ["Overtime chimes",c.features.chimes],["Tablet messaging",c.features.messages],["Incident reporting",c.features.incidents]
  ].filter(p=>p[1]).map(p=>p[0]);
  if (prepared.tablet) features.push("Tablet display customization");
  const pairs = [
    ["Library", c.libraryName], ["Time zone",c.timeZone], ["LibCal",c.libcalOrigin],
    ["Location / category",c.locationId + " / " + c.categoryId],
    ["Planned dashboard",prepared.dashboardUrl], ["Workspace",c.workspaceDomain],
    ["Authorized staff",String(c.allowedEmails.length)], ["Enabled features",features.join(", ") || "Core dashboard only"],
    ["Configured tablets",String(c.tabletTokens.size)], ["Incident recipients",String(c.incident ? c.incident.recipients.length : 0)],
    ["Card display",c.privacy.cardMode]
  ];
  const newDeployment = !imported || $("not-deployed").checked;
  $("new-deploy").hidden = !newDeployment;
  $("existing-deploy").hidden = newDeployment;
  $("download-env").hidden = imported;
  $("env-hint").textContent = imported ?
    "The imported JSON does not contain a SESSION_SECRET. Keep the existing secret for a running service; a new Blueprint generates its own." :
    "For an ordinary new Render Web Service instead of a Blueprint, use the private .env export and the build/start settings in the deployment guide. Keep this file out of Git.";
  const changes = [];
  if (rotatedSpaces.size) changes.push("Update tablet code for rotated space IDs: "+[...rotatedSpaces].join(", ")+".");
  if (incidentRotated) changes.push("Update the Apps Script shared secret using the new script properties.");
  $("rotation-review").textContent = changes.join(" ");
  $("rotation-review").hidden = !changes.length;
  $("review").replaceChildren();
  pairs.forEach(pair => {
    const dt = document.createElement("dt"); dt.textContent = pair[0];
    const dd = document.createElement("dd"); dd.textContent = pair[1]; $("review").append(dt,dd);
  });
}
function go(index) {
  // Step 5 must always use the current values, not a cached or stale export.
  let prepared;
  if (index === 4) prepared = result();
  hideCopy(); error(""); status("");
  current = index;
  furthest = Math.max(furthest,index);
  panels.forEach((p,i)=>{ p.hidden = i!==index; });
  nav.forEach((n,i)=>{
    n.disabled = i>furthest;
    if (i===index) n.setAttribute("aria-current","step"); else n.removeAttribute("aria-current");
  });
  $("back").hidden = index===0;
  $("next").hidden = index===4;
  $("next").textContent = index===3 ? "Create deployment configuration" : "Continue";
  $("restart").hidden = index!==4;
  if (index===1) $("callback").textContent = m.secureOrigin(state().dashboardUrl) + "/auth/google/callback";
  if (index===3) refreshSections();
  if (index===4) showReview(prepared);
  panels[index].querySelector("h1").focus();
}
action("next",()=>{ validatePanel(current); go(current+1); });
action("back",()=>go(current-1));
nav.forEach(n=>n.addEventListener("click",()=>{
  const target = Number(n.dataset.step);
  if (target > furthest) return;
  try {
    if (target>current) validatePanel(current);
    go(target);
  } catch(e){ error(e.message); }
}));
form.addEventListener("submit",e=>e.preventDefault());
form.addEventListener("input",e=>{
  if (!fields.includes(e.target) && !/^schedule-(end|notice)-[0-6]$/.test(e.target.id)) return;
  dirty=true;
  error(""); status(""); hideCopy();
  // Invalidate downstream review and generated previews when edits are made.
  furthest = current;
  nav.forEach((n,i)=>{n.disabled=i>furthest;});
  clearPreviews();
  if (current===3) refreshSections();
});
action("copy-callback",()=>copy(m.secureOrigin(state().dashboardUrl)+"/auth/google/callback"));
action("hide-copy",()=>hideCopy());
function currentTablet() {
  const s = state();
  return m.tabletSettings(s,secrets,Boolean(s.chimes || s.messages));
}
action("preview-tablet",()=>{
  if (!tabletPreferencesKnown && !window.confirm("The previous tablet preferences were not restored. Use the current displayed preferences for replacement code?")) return;
  const tablet = currentTablet();
  tabletPreferencesKnown=true;
  refreshCredentialControls();
  $("unknown-tablet").hidden=true;
  const select = $("tablet-target"); select.replaceChildren();
  const ids = Object.keys(tablet.tabletTokens);
  ids.forEach(id=>{
    const option = document.createElement("option"); option.value=id; option.textContent="Space "+id; select.appendChild(option);
  });
  const option = document.createElement("option");
  option.value="";
  option.textContent=ids.length ? "Shared customization — all selected spaces" : "Local display customization (no remote tokens)";
  select.appendChild(option);
  $("tablet-output").hidden=false;
  status("Tablet code is ready.");
});
function fullTablet() { return m.renderTablet(sources.tablet,currentTablet(),$("tablet-target").value); }
action("copy-tablet",()=>copy(fullTablet()));
action("download-tablet",()=>download("libcal-tablet-"+($("tablet-target").value || "shared")+".local.html",fullTablet(),"text/html;charset=utf-8"));
action("copy-mailer",()=>copy(sources.mailer));
action("download-mailer",()=>download("Code.gs",sources.mailer));
action("download-manifest",()=>download("appsscript.json",sources.manifest,"application/json"));
action("prepare-properties",()=>{
  const props = m.mailProperties(state(),secrets);
  refreshCredentialControls();
  $("property-rows").replaceChildren();
  Object.entries(props).forEach(([key,val])=>{
    const area = document.createElement("div"); area.style.marginBottom="13px";
    const title=document.createElement("strong"); title.textContent=key;
    const row=document.createElement("div"); row.className="output-line";
    const value=document.createElement("code"); value.textContent=key==="POD_INCIDENT_SHARED_SECRET" ? "Shared secret (hidden)" : val;
    const button=document.createElement("button"); button.type="button"; button.textContent="Copy";
    button.setAttribute("aria-label","Copy "+key); button.addEventListener("click",()=>copy(m.mailProperties(state(),secrets)[key]));
    row.append(value,button); area.append(title,row); $("property-rows").appendChild(area);
  });
  $("properties").hidden=false;
  status("Script properties are ready.");
});
action("copy-bundle",()=>copy(result().bundle));
action("download-bundle",()=>download("libcal-setup-config.json",result().bundle,"application/json;charset=utf-8"));
action("download-env",()=>{
  const env = result().envFile;
  if (!env || imported) throw new Error("Keep the existing SESSION_SECRET; use the private Render JSON instead.");
  download("libcal-spaces-setup.env",env);
});
action("download-complete",()=>download("libcal-spaces-complete-setup.json",
  m.makeBackup(state(),secrets,cfg.loadConfig,{tabletPreferencesKnown}),"application/json;charset=utf-8"));
action("restart",()=>{if(window.confirm("Start over? Unsaved entries and credentials in this tab will be lost. Your live service and saved backups are unaffected.")) location.reload();});
refreshSections();
