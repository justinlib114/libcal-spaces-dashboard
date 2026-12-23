"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { webcrypto, createHash } = require("node:crypto");
const { JSDOM, VirtualConsole } = require("jsdom");
const { parse } = require("dotenv");
const { loadConfig, publicConfig } = require("../config");
const m = require("../setup/src/model");
const { buildSetup } = require("../scripts/build-setup");
const { env } = require("./fixtures");
const root = join(__dirname,"..");
const read = rel => readFileSync(join(root,rel),"utf8");
const template = read("integrations/libcal-tablet/tablet-customization.html");
const standalone = read("setup/index.html");
const example = {
  libraryName:"Example Public Library", timeZone:"America/Chicago",
  libcalUrl:"https://example.libcal.com", locationId:"10", categoryId:"20",
  libcalClientId:"synthetic-id", libcalSecret:"synthetic-libcal-secret",
  googleClientId:"synthetic-google-id", googleSecret:"synthetic-google-secret",
  domain:"example.org", staffEmails:"staff@example.org",
  dashboardUrl:"https://example.onrender.com", spaceLabel:"Room", spacesLabel:"Rooms",
  checkInOut:true, indicators:true, showNames:true, cardDisplay:"hidden",
  spaceIds:"101, 202", controlledTablets:true, warningMinutes:"10,5,2",
  overtimeMessage:"Please leave promptly.", closingReminder:"Please return your key.",
  schedule:[{}, {end:"20:00",notice:"The library closes at 8:30 PM."}],
  recipients:"Test@example.org, test@example.org, additional@example.org",
  incidentTypes:"Policy violation\nOther", actionTypes:"No action taken\nVerbal reminder",
  scriptUrl:"https://script.google.com/macros/s/synthetic_test/exec",
  presets:"Reminder | Please visit the service desk."
};
function newSecrets(){return m.createSecrets(webcrypto);}
function result(input=example,secrets=newSecrets()){return m.makeSetup(input,secrets,loadConfig);}
function extractConfig(html) {
  const match=html.match(/^window\.SpacesTabletConfig = (\{[\s\S]*?^\});/m);
  assert.ok(match);
  return JSON.parse(match[1]);
}
test("New-service Blueprint prompts for one settings bundle and generates its own session secret on a free instance",()=>{
  const yaml=read("render.yaml");
  assert.match(yaml,/plan: free/);
  assert.match(yaml,/numInstances: 1/);
  assert.deepEqual([...yaml.matchAll(/- key: (\w+)\s+sync: false/g)].map(x=>x[1]),["SETUP_CONFIG_JSON"]);
  assert.match(yaml,/- key: SESSION_SECRET\s+generateValue: true/);
});
test("Offline installer's one private bundle loads core only and requires no optional services",()=>{
  const out=result();
  const cfg=loadConfig({SETUP_CONFIG_JSON:out.bundle,SESSION_SECRET:"x".repeat(64),RENDER_EXTERNAL_URL:"https://real.onrender.com"});
  assert.deepEqual(cfg.features,{checkInOut:true,overtimeIndicators:true,chimes:false,messages:false,incidents:false});
  assert.equal(cfg.appOrigin,"https://real.onrender.com");
  assert.equal(cfg.libcalClientSecret,example.libcalSecret);
  assert.equal(cfg.incident,null);
  assert.equal(cfg.tabletTokens.size,0);
  assert.equal(out.tablet,null);
  assert.ok(!Object.hasOwn(JSON.parse(out.bundle).settings,"SESSION_SECRET"));
  // Explicit legacy/current separate values keep winning.
  assert.equal(loadConfig({...env,SETUP_CONFIG_JSON:out.bundle}).libraryName,env.LIBRARY_NAME);
  assert.equal(loadConfig({...env,SETUP_CONFIG_JSON:out.bundle}).libcalClientSecret,env.LIBCAL_CLIENT_SECRET);
});
test("All optional integrations generate compatible tokens, per-space code, Apps Script props and dotenv",()=>{
  const secret=newSecrets();
  const input={...example,libraryName:"Patron's Library",chimes:true,messages:true,incidents:true};
  const out=result(input,secret);
  assert.equal(out.parsed.libraryName,"Patron's Library");
  assert.ok(out.parsed.features.chimes && out.parsed.features.messages && out.parsed.features.incidents);
  assert.equal(out.properties.POD_INCIDENT_SHARED_SECRET,out.parsed.incident.secret);
  assert.equal(out.properties.POD_INCIDENT_ALLOWED_RECIPIENTS,out.parsed.incident.recipients.join(","));
  assert.equal(out.properties.LIBRARY_NAME,out.parsed.libraryName);
  assert.equal(out.properties.ALLOWED_STAFF_DOMAIN,out.parsed.workspaceDomain);
  assert.equal(out.parsed.tabletTokens.get("101"),out.tablet.tabletTokens["101"]);
  assert.equal(out.parsed.tabletTokens.get("202"),out.tablet.tabletTokens["202"]);
  assert.notEqual(out.tablet.tabletTokens["101"],out.tablet.tabletTokens["202"]);
  assert.notEqual(out.tablet.tabletTokens["101"],secret.incident);
  assert.notEqual(secret.session,secret.incident);
  for(const code of [m.renderTablet(template,out.tablet,"101"),m.renderTablet(template,out.tablet)]){
    for(const forbidden of [input.libcalSecret,input.googleSecret,secret.session,secret.incident]) assert.ok(!code.includes(forbidden));
    assert.equal(extractConfig(code).tabletTokens["101"],out.parsed.tabletTokens.get("101"));
    for(const match of code.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) assert.doesNotThrow(()=>new Function(match[1]));
  }
  assert.deepEqual(Object.keys(extractConfig(m.renderTablet(template,out.tablet,"101")).tabletTokens),["101"]);
  assert.equal(extractConfig(m.renderTablet(template,out.tablet)).closingSchedule["1"].end,"20:00");
  const parsedEnv=parse(out.envFile);
  assert.equal(parsedEnv.SETUP_CONFIG_JSON,out.bundle);
  assert.equal(parsedEnv.SESSION_SECRET,secret.session);
  const runtime=loadConfig({...parsedEnv,RENDER_EXTERNAL_URL:input.dashboardUrl});
  assert.ok(runtime.features.incidents);
  assert.equal(runtime.libraryName,input.libraryName);
  // Refresh URL after initial deployment without rotating generated credentials.
  assert.equal(result({...input,dashboardUrl:"https://changed.onrender.com"},secret).tablet.tabletTokens["101"],out.tablet.tabletTokens["101"]);
  const publicJson=JSON.stringify(publicConfig(runtime));
  for(const value of [secret.session,secret.incident,out.tablet.tabletTokens["101"],input.googleSecret,input.libcalSecret]) assert.ok(!publicJson.includes(value));
});
test("Independent feature selections, safe local-only tablet code and custom origin",()=>{
  const local=result({...example,localTablet:true});
  assert.equal(local.tablet.dashboardUrl,"");
  assert.deepEqual(local.tablet.tabletTokens,{});
  assert.equal(local.parsed.features.messages,false);
  const msg=result({...example,messages:true});
  assert.equal(msg.parsed.features.chimes,false);
  assert.equal(msg.parsed.features.messages,true);
  const chime=result({...example,chimes:true});
  assert.equal(chime.parsed.features.chimes,true);
  assert.equal(chime.parsed.features.messages,false);
  const mail=result({...example,incidents:true});
  assert.equal(mail.tablet,null);
  assert.equal(mail.parsed.features.incidents,true);
  const custom=result({...example,customOrigin:true,dashboardUrl:"https://custom.example.org"});
  assert.equal(loadConfig({SETUP_CONFIG_JSON:custom.bundle,SESSION_SECRET:"x".repeat(64),RENDER_EXTERNAL_URL:"https://render.example.org"}).appOrigin,"https://custom.example.org");
});
test("Wizard blocks invalid or unapproved integrations and invalid bundle keys without echoing private values",()=>{
  for(const change of [
    {chimes:true,controlledTablets:false},{messages:true,spaceIds:"101,101"},
    {incidents:true,scriptUrl:""},{incidents:true,recipients:"bad-email"},{localTablet:true,warningMinutes:"10,-1"},
    {timeZone:"not-a-zone"},{libcalUrl:"https://example.org/path"},{staffEmails:"staff@elsewhere.org"}
  ]) assert.throws(()=>result({...example,...change}));
  for(const raw of [
    '{"version":1,"settings":{"PORT":"9000"}}',
    '{"version":1,"settings":{"SESSION_SECRET":"private-credential"}}',
    '{"version":1,"settings":{"__proto__":"private-credential"}}',
    '{"version":1,"settings":{"ENABLE_TABLET_MESSAGING":true}}',
    '{"version":2,"settings":{}}',
    "private-credential"
  ]) assert.throws(()=>loadConfig({...env,SETUP_CONFIG_JSON:raw}),e=>!e.message.includes("private-credential"));
});
test("Generated tablet HTML cannot be broken out of its script by library-provided labels or closing text",()=>{
  const value='</script><img src=x onerror=alert(1)>\u2028test';
  const out=result({...example,localTablet:true,displayTitle:value,schedule:[{end:"16:30",notice:value}]});
  const html=m.renderTablet(template,out.tablet);
  assert.ok(!html.includes("</script><img"));
  assert.equal(extractConfig(html).displayTitle,value);
  assert.equal(extractConfig(html).closingSchedule["0"].notice,value);
});
test("Standalone installer is current, CSP pins its only script and forbids outbound requests",()=>{
  assert.equal(standalone,buildSetup());
  const scripts=[...standalone.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,1);
  const hash=createHash("sha256").update(scripts[0][1]).digest("base64");
  assert.ok(standalone.includes("sha256-"+hash));
  assert.match(standalone,/connect-src 'none'/);
  assert.match(standalone,/form-action 'none'/);
  assert.doesNotMatch(standalone,/<script[^>]+src=|<link[^>]+rel="stylesheet"/);
});
function browser(){
  const errors=[];
  const virtualConsole=new VirtualConsole();
  virtualConsole.on("jsdomError",e=>errors.push(e));
  const dom=new JSDOM(standalone,{url:"file:///setup/index.html",runScripts:"dangerously",virtualConsole,beforeParse(window){
    for (const key of ["localStorage","sessionStorage","indexedDB"]) Object.defineProperty(window,key,{get(){throw new Error("Storage must not be used by installer");},configurable:true});
  }});
  const $=id=>dom.window.document.getElementById(id);
  function enter(id,value){
    const node=$(id);
    if(node.type==="checkbox") node.checked=value; else node.value=value;
    node.dispatchEvent(new dom.window.Event("input",{bubbles:true}));
  }
  function visible(i){return !dom.window.document.querySelector('[data-panel="'+i+'"]').hidden;}
  function click(id){$(id).click();}
  function core(){
    for(const key of ["libraryName","timeZone","libcalUrl","locationId","categoryId","libcalClientId","libcalSecret","dashboardUrl","spaceLabel","spacesLabel"]) enter(key,example[key]);
    click("next"); assert.ok(visible(1),$("error").textContent);
    for(const key of ["googleClientId","googleSecret","domain","staffEmails"]) enter(key,example[key]);
    click("next"); assert.ok(visible(2),$("error").textContent);
  }
  return {dom,$,enter,click,visible,errors,core};
}
test("Browser DOM: basic wizard proceeds to one copyable deploy value; credentials never enter web storage",async()=>{
  const b=browser();
  try {
    b.click("next"); assert.ok(b.visible(0));
    b.core(); b.click("next"); assert.ok(b.visible(3));
    assert.equal(b.$("no-integrations").hidden,false);
    b.click("next"); assert.ok(b.visible(4),b.$("error").textContent);
    b.click("copy-bundle");
    // jsdom does not provide the Clipboard API; accessible manual copy fallback.
    assert.equal(b.$("copy-fallback").hidden,false);
    const bundle=b.$("copy-text").value;
    assert.equal(loadConfig({SETUP_CONFIG_JSON:bundle,SESSION_SECRET:"s".repeat(64),RENDER_EXTERNAL_URL:example.dashboardUrl}).libcalClientId,example.libcalClientId);
    b.click("hide-copy");assert.equal(b.$("copy-text").value,"");
    assert.equal(b.errors.length,0);
  } finally { b.dom.window.close(); }
});
test("Browser DOM: full wizard prepares tablet code and script properties before deploy and retains the same secrets",()=>{
  const b=browser();
  try {
    b.core();
    for(const feature of ["chimes","messages","incidents"]) b.enter(feature,true);
    b.click("next"); assert.ok(b.visible(3));
    b.click("next"); assert.ok(b.visible(3)); // incomplete required integrations
    for(const key of ["controlledTablets","spaceIds","recipients","scriptUrl"]) b.enter(key,example[key]);
    b.click("preview-tablet"); assert.equal(b.$("tablet-output").hidden,false,b.$("error").textContent);
    b.$("tablet-target").value="101";
    b.click("copy-tablet");
    const tablet=extractConfig(b.$("copy-text").value);
    assert.deepEqual(Object.keys(tablet.tabletTokens),["101"]);
    b.click("hide-copy");
    b.click("prepare-properties"); assert.equal(b.$("properties").hidden,false);
    b.dom.window.document.querySelector('[aria-label="Copy POD_INCIDENT_SHARED_SECRET"]').click();
    const incidentSecret=b.$("copy-text").value;
    assert.match(incidentSecret,/^[a-f0-9]{64}$/);
    b.click("hide-copy");
    b.click("next"); assert.ok(b.visible(4),b.$("error").textContent);
    b.click("copy-bundle");
    const parsed=loadConfig({SETUP_CONFIG_JSON:b.$("copy-text").value,SESSION_SECRET:"s".repeat(64),RENDER_EXTERNAL_URL:example.dashboardUrl});
    assert.equal(parsed.incident.secret,incidentSecret);
    assert.equal(parsed.tabletTokens.get("101"),tablet.tabletTokens["101"]);
    // Backward navigation and an edit still allow regeneration with same tokens.
    b.click("back"); b.enter("spaceIds","101,202,303");
    b.click("next");assert.ok(b.visible(4),b.$("error").textContent);
    b.click("copy-bundle");
    const updated=loadConfig({SETUP_CONFIG_JSON:b.$("copy-text").value,SESSION_SECRET:"s".repeat(64),RENDER_EXTERNAL_URL:example.dashboardUrl});
    assert.equal(updated.tabletTokens.get("101"),tablet.tabletTokens["101"]);
    assert.equal(updated.tabletTokens.size,3);
    assert.equal(b.errors.length,0);
  } finally {b.dom.window.close();}
});

const richInput = {
  ...example, chimes:true,messages:true,incidents:true,localTablet:true,
  hideNativeControls:true,softRefresh:true,displayTitle:"Example Room Display",
  messageTitle:"Message from staff",imageUrl:"https://example.org/brand.png",
  imageAlt:"Library branding",incidentNames:true,logNames:true,embed:true,cardDisplay:"masked",
  cardField:"q12345",tabletOrigin:"https://tablet.example.org",warningMinutes:"15, 5, 2",
  schedule:[{end:"16:30",notice:"Sunday closing."},{end:"20:00",notice:"Monday closing."},
    {},{end:"20:00",notice:"Wednesday closing."},{},{},{}]
};
const restore = (text,defaults={...richInput,chimes:false,messages:false,incidents:false,localTablet:false,
  dashboardUrl:"",spaceIds:"",controlledTablets:false,displayTitle:"Space Display",schedule:[]}) =>
  m.restoreSetup(text,webcrypto,loadConfig,defaults);
test("Beta.2 deployment JSON restores all active integration credentials; missing local preferences and origin are explicit",()=>{
  const original=result(richInput);
  const imported=restore(original.bundle);
  assert.equal(imported.kind,"deployment");
  assert.equal(imported.tabletPreferencesKnown,false);
  assert.equal(imported.input.dashboardUrl,""); // host-generated URL wasn't in beta.2 JSON
  assert.equal(imported.input.controlledTablets,false);
  assert.equal(imported.secrets.session,null);
  assert.equal(imported.secrets.peekSpace("101"),original.parsed.tabletTokens.get("101"));
  assert.equal(imported.secrets.incident,original.parsed.incident.secret);
  assert.equal(imported.input.cardDisplay,"masked");
  assert.equal(imported.input.logNames,true);
  assert.equal(imported.input.googleSecret,richInput.googleSecret);
  const edited=result({...imported.input,dashboardUrl:richInput.dashboardUrl,controlledTablets:true,
    libraryName:"Renamed Library"},imported.secrets);
  assert.equal(edited.parsed.libraryName,"Renamed Library");
  assert.deepEqual(edited.parsed.tabletTokens,original.parsed.tabletTokens);
  assert.equal(edited.parsed.incident.secret,original.parsed.incident.secret);
  assert.equal(edited.envFile,null); // do not generate or export a replacement SESSION_SECRET
  assert.equal(edited.parsed.privacy.logNames,true);
});
test("Complete setup backup restores every preference including weekly closing schedules and canonical origin",()=>{
  const secrets=newSecrets();
  const input={...richInput,customOrigin:true,dashboardUrl:"https://spaces.example.org"};
  const initial=result(input,secrets);
  const backup=m.makeBackup(input,secrets,loadConfig);
  const saved=JSON.parse(backup);
  assert.equal(saved.format,"libcal-spaces-editor");
  assert.equal(saved.version,1);
  assert.ok(!backup.includes(secrets.session)); // Render credential separate
  assert.throws(()=>loadConfig({SETUP_CONFIG_JSON:backup,SESSION_SECRET:"s".repeat(64),RENDER_EXTERNAL_URL:input.dashboardUrl}));
  const reopened=restore(backup);
  assert.equal(reopened.kind,"complete");
  assert.equal(reopened.tabletPreferencesKnown,true);
  const rebuilt=result(reopened.input,reopened.secrets);
  assert.deepEqual(rebuilt.tablet,initial.tablet);
  assert.deepEqual(rebuilt.properties,initial.properties);
  assert.deepEqual(rebuilt.settings,initial.settings);
  assert.equal(reopened.secrets.session,null);
  assert.equal(reopened.input.schedule[0].end,"16:30");
});
test("Complete backups keep disabled or removed spaces' tokens and incident secret for future re-enablement",()=>{
  const secrets=newSecrets();
  const initial=result(richInput,secrets);
  const disabled={...richInput,chimes:false,messages:false,incidents:false,localTablet:false,spaceIds:"101"};
  const backup=m.makeBackup(disabled,secrets,loadConfig);
  const reopened=restore(backup);
  assert.equal(reopened.input.incidents,false);
  assert.equal(reopened.input.chimes,false);
  assert.equal(reopened.secrets.peekSpace("202"),initial.parsed.tabletTokens.get("202"));
  assert.equal(reopened.secrets.incident,initial.parsed.incident.secret);
  const enabled=result({...reopened.input,incidents:true,chimes:true,messages:true,spaceIds:"101,202,303"},reopened.secrets);
  assert.equal(enabled.parsed.tabletTokens.get("101"),initial.parsed.tabletTokens.get("101"));
  assert.equal(enabled.parsed.tabletTokens.get("202"),initial.parsed.tabletTokens.get("202"));
  assert.match(enabled.parsed.tabletTokens.get("303"),/^[a-f0-9]{64}$/);
  assert.equal(enabled.parsed.incident.secret,initial.parsed.incident.secret);
});
test("Rotation is selective and preserved on subsequent save/reopen",()=>{
  const secrets=newSecrets();
  const initial=result(richInput,secrets);
  const first=restore(m.makeBackup(richInput,secrets,loadConfig));
  first.secrets.rotateSpace("101");
  const one=result(first.input,first.secrets);
  assert.notEqual(one.parsed.tabletTokens.get("101"),initial.parsed.tabletTokens.get("101"));
  assert.equal(one.parsed.tabletTokens.get("202"),initial.parsed.tabletTokens.get("202"));
  assert.equal(one.parsed.incident.secret,initial.parsed.incident.secret);
  first.secrets.rotateIncident();
  const two=result(first.input,first.secrets);
  assert.notEqual(two.parsed.incident.secret,one.parsed.incident.secret);
  assert.deepEqual(two.parsed.tabletTokens,one.parsed.tabletTokens);
  const reopened=restore(m.makeBackup(first.input,first.secrets,loadConfig));
  const final=result(reopened.input,reopened.secrets);
  assert.deepEqual(final.parsed.tabletTokens,two.parsed.tabletTokens);
  assert.equal(final.parsed.incident.secret,two.parsed.incident.secret);
});
test("Beta.2 generated individual or shared tablet code restores display preferences without copying or executing scripts",()=>{
  const original=result(richInput);
  const imported=restore(original.bundle);
  for (const code of [m.renderTablet(template,original.tablet,"101"),m.renderTablet(template,original.tablet)]) {
    const restored=m.restoreTabletPreferences(code,imported.input,imported.secrets);
    const rebuilt=result({...restored,controlledTablets:true},imported.secrets);
    assert.deepEqual(rebuilt.tablet,original.tablet);
    assert.equal(restored.dashboardUrl,richInput.dashboardUrl);
  }
  const wrongTokens=result(richInput);
  assert.throws(()=>m.restoreTabletPreferences(m.renderTablet(template,wrongTokens.tablet),imported.input,imported.secrets),/do not match/);
  assert.throws(()=>m.restoreTabletPreferences(m.renderTablet(template,original.tablet),{...imported.input,dashboardUrl:"https://wrong.example.org"},imported.secrets),/URLs differ/);
  assert.throws(()=>m.restoreTabletPreferences("window.SpacesTabletConfig = function(){ throw new Error('bad'); };",imported.input,imported.secrets),/wizard/);
});
test("Local-only tablet preferences can be restored without enabling remote features",()=>{
  const initial=result({...example,localTablet:true,hideNativeControls:true,displayTitle:"Local display"});
  const imported=restore(initial.bundle);
  const restored=m.restoreTabletPreferences(m.renderTablet(template,initial.tablet),{...imported.input,dashboardUrl:example.dashboardUrl},imported.secrets);
  const final=result(restored,imported.secrets);
  assert.equal(restored.localTablet,true);
  assert.deepEqual(final.tablet,initial.tablet);
  assert.equal(final.parsed.features.chimes,false);
  assert.equal(final.parsed.features.messages,false);
});
test("Import rejects unknown keys, corrupt credentials, incomplete active maps, invalid schedules and unsupported files without exposing secrets",()=>{
  const secrets=newSecrets(),initial=result(richInput,secrets);
  const backup=JSON.parse(m.makeBackup(richInput,secrets,loadConfig));
  for(const invalid of [
    null,{}, {version:2,settings:{}},
    { ...backup,version:2 },
    { ...backup,editor:{...backup.editor,unknown:"private-credential"} },
    { ...backup,credentials:{...backup.credentials,tabletTokens:{"101":"private-credential"}} },
    { ...backup,credentials:{...backup.credentials,tabletTokens:{}} },
    { ...backup,credentials:{...backup.credentials,incidentSecret:null} },
    { ...backup,editor:{...backup.editor,schedule:[{end:"25:00",notice:"private-credential"}]} },
    {version:1,settings:{...initial.settings,PORT:"private-credential"}}
  ]) assert.throws(()=>restore(JSON.stringify(invalid)),e=>!e.message.includes("private-credential"));
  assert.throws(()=>restore("not JSON private-credential"),e=>!e.message.includes("private-credential"));
});
test("Existing empty presets and imported custom labels survive the editor",()=>{
  const initial=result({...richInput,presets:""});
  const imported=restore(initial.bundle);
  const final=result({...imported.input,dashboardUrl:richInput.dashboardUrl,controlledTablets:true},imported.secrets);
  assert.deepEqual(final.parsed.presets,[]);
  assert.deepEqual(final.parsed.incidentTypes,initial.parsed.incidentTypes);
});
test("Browser DOM: import existing deployment, preserve tokens, rotate only explicit selections and export an updated bundle",()=>{
  const initial=result(richInput);
  const b=browser();
  try {
    b.enter("import-json",initial.bundle);
    b.click("import-paste");
    assert.equal(b.$("libraryName").value,richInput.libraryName,b.$("error").textContent);
    assert.equal(b.$("import-json").value,"");
    assert.equal(b.$("dashboardUrl").value,"");
    b.enter("dashboardUrl",richInput.dashboardUrl);
    b.click("next");assert.ok(b.visible(1));
    b.click("next");assert.ok(b.visible(2));
    assert.ok(b.$("logNames").checked);
    b.click("next");assert.ok(b.visible(3));
    b.enter("controlledTablets",true);
    assert.equal(b.$("rotate-tablet").disabled,false);
    b.$("rotate-tablet-id").value="101";
    // Cancel confirmation: must not rotate.
    b.dom.window.confirm=()=>false;
    b.click("rotate-tablet");
    b.click("next");assert.ok(b.visible(4),b.$("error").textContent);
    b.click("copy-bundle");
    const unchanged=JSON.parse(b.$("copy-text").value).settings;
    assert.deepEqual(JSON.parse(unchanged.TABLET_TOKENS_JSON),Object.fromEntries(initial.parsed.tabletTokens));
    assert.equal(unchanged.POD_INCIDENT_SHARED_SECRET,initial.parsed.incident.secret);
    assert.equal(b.$("download-env").hidden,true);
    assert.equal(b.$("existing-deploy").hidden,false);
    assert.equal(b.$("new-deploy").hidden,true);
    b.click("back");
    b.dom.window.confirm=()=>true;
    b.$("rotate-tablet-id").value="101";
    b.click("rotate-tablet");
    b.click("rotate-incident");
    b.click("next");assert.ok(b.visible(4),b.$("error").textContent);
    b.click("copy-bundle");
    const changed=JSON.parse(b.$("copy-text").value).settings;
    const tokenMap=JSON.parse(changed.TABLET_TOKENS_JSON);
    assert.notEqual(tokenMap["101"],initial.parsed.tabletTokens.get("101"));
    assert.equal(tokenMap["202"],initial.parsed.tabletTokens.get("202"));
    assert.notEqual(changed.POD_INCIDENT_SHARED_SECRET,initial.parsed.incident.secret);
    assert.equal(b.$("rotation-review").hidden,false);
    assert.equal(b.errors.length,0);
  } finally {b.dom.window.close();}
});
test("Browser DOM: complete setup file download and local file import restore all form settings without regenerating credentials",async()=>{
  const b=browser(), reopened=browser();
  try {
    b.core();
    for(const field of ["chimes","messages","incidents","localTablet"]) b.enter(field,true);
    b.click("next");
    for(const key of ["controlledTablets","spaceIds","recipients","scriptUrl","displayTitle","hideNativeControls","softRefresh","warningMinutes"]) b.enter(key,richInput[key]);
    b.enter("schedule-end-1","20:00"); b.enter("schedule-notice-1","Monday closing.");
    b.click("next");assert.ok(b.visible(4),b.$("error").textContent);
    b.click("copy-bundle");
    const original=JSON.parse(b.$("copy-text").value).settings;
    let backupBlob;
    b.dom.window.URL.createObjectURL=blob=>{backupBlob=blob;return "blob:setup-test";};
    b.dom.window.URL.revokeObjectURL=()=>{};
    b.dom.window.HTMLAnchorElement.prototype.click=function(){};
    b.click("download-complete");
    assert.ok(backupBlob);
    const text=await new Promise((resolve,reject)=>{
      const reader=new b.dom.window.FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsText(backupBlob);
    });
    const file=new reopened.dom.window.File([text],"setup.json",{type:"application/json"});
    Object.defineProperty(reopened.$("setup-file"),"files",{value:[file],configurable:true});
    reopened.$("setup-file").dispatchEvent(new reopened.dom.window.Event("change",{bubbles:true}));
    // FileReader is asynchronous.
    for(let i=0;i<30 && reopened.$("import-note").hidden;i++) await new Promise(r=>setTimeout(r,10));
    assert.ok(!reopened.$("import-note").hidden,reopened.$("error").textContent);
    assert.equal(reopened.$("dashboardUrl").value,example.dashboardUrl);
    reopened.enter("not-deployed",true);
    reopened.click("next"); reopened.click("next"); reopened.click("next");
    assert.ok(reopened.visible(3),reopened.$("error").textContent);
    assert.equal(reopened.$("displayTitle").value,richInput.displayTitle);
    assert.equal(reopened.$("schedule-end-1").value,"20:00");
    assert.equal(reopened.$("schedule-notice-1").value,"Monday closing.");
    // Preview generated code and confirm an unchanged individual token.
    reopened.click("preview-tablet");reopened.$("tablet-target").value="101";reopened.click("copy-tablet");
    const tablet=extractConfig(reopened.$("copy-text").value);
    assert.equal(tablet.tabletTokens["101"],JSON.parse(original.TABLET_TOKENS_JSON)["101"]);
    reopened.click("next");assert.ok(reopened.visible(4),reopened.$("error").textContent);
    assert.equal(reopened.$("new-deploy").hidden,false);
    assert.equal(reopened.$("existing-deploy").hidden,true);
    assert.equal(reopened.$("download-env").hidden,true);
    reopened.click("copy-bundle");
    assert.deepEqual(JSON.parse(reopened.$("copy-text").value).settings,original);
    assert.equal(reopened.errors.length,0);
  } finally {b.dom.window.close();reopened.dom.window.close();}
});
