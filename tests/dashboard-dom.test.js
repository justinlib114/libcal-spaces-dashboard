"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { loadConfig, publicConfig } = require("../config");
const { env } = require("./fixtures");
const { dateKey } = require("../time");
const publicDir=path.join(__dirname,"../public");
const scripts=["dashboard.js","tablet-messages.js"].map(f=>fs.readFileSync(path.join(publicDir,f),"utf8"));
const html=fs.readFileSync(path.join(publicDir,"dashboard.html"),"utf8");
async function simulate(enabled, chimes=enabled) {
  const c=loadConfig({...env,ENABLE_OVERTIME_CHIMES:String(chimes),ENABLE_TABLET_MESSAGING:String(enabled),
    ENABLE_INCIDENT_REPORTING:String(enabled), TABLET_TOKENS_JSON:JSON.stringify({"101":"a".repeat(64)}),
    POD_INCIDENT_SCRIPT_URL:"https://script.google.com/macros/s/test/exec",
    POD_INCIDENT_SHARED_SECRET:"test-only-incident-shared-secret-123",
    POD_INCIDENT_RECIPIENTS:"staff@example.org"});
  const dom=new JSDOM(html,{url:env.APP_BASE_URL+"/dashboard",runScripts:"outside-only"});
  const w=dom.window;
  const now=Date.now();
  const errors=[];
  w.addEventListener("error",event=>errors.push(event.message));
  w.dashboardConfig=publicConfig(c);
  w.AbortController=AbortController;
  // jsdom doesn't implement native dialog modality; assert interaction state, not real visual layout.
  w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","");};
  w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open");this.dispatchEvent(new w.Event("close"));};
  w.fetch=async url=>{
    const reply=body=>({ok:true,status:200,json:async()=>body});
    if(url.startsWith("/api/pods-status")) return reply({range:{start:dateKey(now,c.timeZone)},now:new Date(now).toISOString(),results:[
      {eid:101,name:"Room One",tabletConfigured:enabled||chimes,status:"Reserved",active:{
        patron:"Synthetic Patron",eid:101,bookId:"mock-001",checkInStatus:"Checked In",hasCheckInCode:true,status:"Confirmed",
        fromDate:new Date(now-60000).toISOString(),toDate:new Date(now+3600000).toISOString()
      }},
      {eid:102,name:"Room Two",tabletConfigured:false,status:"Available"}
    ]});
    if(url.startsWith("/api/pod-alert-history")) return reply({ok:true,date:dateKey(now,c.timeZone),pods:{}});
    if(url==="/api/tablet-messages/status") return reply({ok:true,pods:[{eid:"101",podName:"Room One",status:"none"}]});
    if(url==="/api/diagnostics") return reply({ok:true,version:"test",signedInAs:"staff@example.org",timeZone:c.timeZone,
      discoveredSpaces:2,configuredTablets:enabled?1:0,features:c.features});
    throw new Error("Unexpected request: "+url);
  };
  try {
    if(w.document.readyState==="loading") await new Promise(resolve=>w.document.addEventListener("DOMContentLoaded",resolve,{once:true}));
    for(const script of scripts) w.eval(script);
    w.dispatchEvent(new w.Event("DOMContentLoaded"));
    for (let i=0;i<50 && !qRowsReady();i++) await new Promise(r=>setTimeout(r,20));
    function qRowsReady() { return w.document.getElementById("rows").textContent.includes("Room One"); }
    const q=id=>w.document.getElementById(id);
    assert.ok(q("rows").textContent.includes("Room One"));
    assert.ok(q("rows").textContent.includes("Room Two"));
    assert.ok(q("dashboard-title").textContent.includes(env.LIBRARY_NAME));
    assert.equal(w.document.querySelectorAll("[data-check-in-code]").length,0);
    assert.equal(q("alert-heading").hidden,!enabled&&!chimes);
    assert.equal(q("incident-general-button").hidden,!enabled);
    assert.equal(w.document.querySelectorAll(".btn-overtime-alert").length,chimes?1:0);
    if(enabled) {
      assert.equal(w.document.querySelectorAll(".btn-pod-message").length,1);
      const main=Array.from(w.document.querySelectorAll("button")).find(b=>b.textContent==="Send Tablet Message");
      assert.ok(main);
      main.click();
      assert.equal(w.document.querySelector(".tablet-message-dialog").open,true);
      assert.equal(q("tablet-message-recipient").options.length,3);
      q("tablet-message-close").click();
      q("incident-general-button").click();
      assert.equal(q("incident-dialog").open,true);
      assert.equal(q("incident-patron-name").hidden,true);
      q("incident-cancel").click();
    }
    q("diagnostics").click();
    await new Promise(r=>setTimeout(r,30));
    assert.ok(q("diagnostic-results").textContent.includes("Spaces discovered on successful refresh: 2"));
    assert.deepEqual(errors,[]);
  } finally { w.close(); }
}
test("Dashboard DOM: optional features off, booking actions and diagnostics render",()=>simulate(false));
test("Dashboard DOM: optional features on, discovered recipients and incident controls render",()=>simulate(true));
test("Dashboard DOM: tablet messaging works without overtime chimes",()=>simulate(true,false));
