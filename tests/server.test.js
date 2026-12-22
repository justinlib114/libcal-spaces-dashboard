"use strict";
const { test, before, after, mock } = require("node:test");
mock.timers.enable({apis: ["Date"], now: new Date("2026-12-22T16:00:00Z")});
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const { dateKey } = require("../time");
const { env, installTestEnv } = require("./fixtures");
const optional = {
  ENABLE_OVERTIME_CHIMES: "true", ENABLE_TABLET_MESSAGING: "true",
  ENABLE_INCIDENT_REPORTING: "true",
  TABLET_TOKENS_JSON: JSON.stringify({"101":"a".repeat(64),"102":"b".repeat(64)}),
  POD_INCIDENT_SCRIPT_URL: "https://script.google.com/macros/s/TEST/exec",
  POD_INCIDENT_SHARED_SECRET: "test-mail-secret-0123456789-abcdef",
  POD_INCIDENT_RECIPIENTS: "staff@example.org"
};
installTestEnv(optional);
// Replay the same live HTTP/mocked upstream checks with the single Blueprint
// value and no individual application settings, as a fresh wizard deploy.
if (process.env.TEST_SETUP_BUNDLE === "true") {
  const { SESSION_SECRET, ...settings } = {...env,...optional};
  for (const key of Object.keys(settings)) delete process.env[key];
  process.env.SETUP_CONFIG_JSON = JSON.stringify({version:1,settings});
  process.env.SESSION_SECRET = SESSION_SECRET;
}
let now = Date.now();
let booking = {bookId:"test-booking",status:"Confirmed",eid:101,firstName:"Synthetic",lastName:"Patron",
  account:"FAKE-CARD-1234",email:"synthetic@example.org",check_in_code:"private-code",
  check_in_status:"Checked In",fromDate:new Date(now-120000).toISOString(),toDate:new Date(now+1800000).toISOString()};
let items = [{id:101,name:"Room Alpha"},{id:102,name:"Room Beta"},{id:103,name:"Room Gamma"}];
let bookings = [booking];
let updates = [];
let upstreamError = false;
let apiAction = null;
let incident = null;
const fetchPath = require.resolve("node-fetch");
require(fetchPath);
require.cache[fetchPath].exports = async function mockFetch(url, options = {}) {
  const u = new URL(url);
  const reply = body => ({ok:true,status:200,json:async()=>body,text:async()=>JSON.stringify(body)});
  if (u.origin === "https://script.google.com") {
    const envelope=JSON.parse(options.body);
    assert.equal(envelope.signature,createHmac("sha256",optional.POD_INCIDENT_SHARED_SECRET).update(envelope.payload).digest("hex"));
    incident = JSON.parse(envelope.payload);
    return reply({ok:true,reference:incident.reference});
  }
  assert.equal(u.origin,"https://example.libcal.com");
  if (u.pathname.endsWith("/oauth/token")) return reply({access_token:"mock-token"});
  if (u.pathname.includes("/space/items/10")) {
    assert.equal(u.searchParams.get("category_id"),"20");
    if (upstreamError) return {ok:false,status:503};
    return reply(items);
  }
  if (u.pathname.endsWith("/space/bookings/updates")) return reply(updates);
  if (u.pathname.endsWith("/space/bookings")) {
    assert.equal(u.searchParams.get("lid"),"10"); assert.equal(u.searchParams.get("cid"),"20");
    return reply(bookings);
  }
  if (u.pathname.endsWith("/space/checkin") || u.pathname.endsWith("/space/checkout")) {
    apiAction={path:u.pathname,id:u.searchParams.get("id"),code:u.searchParams.get("code")};
    return reply({ok:true,privateValue:"must-not-leak"});
  }
  throw Error("Unexpected mock URL");
};
const app = require("../server");
let server, base;
before(async () => {
  server = app.listen(0,"127.0.0.1");
  await new Promise(resolve=>server.once("listening",resolve));
  base = "http://127.0.0.1:"+server.address().port;
});
after(async()=> { if(server) { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); } });
function staffCookie() {
  const name="spaces_dashboard_auth";
  const value=Buffer.from(JSON.stringify({user:{sub:"test",email:"staff@example.org",signedInAt:Date.now()}})).toString("base64");
  const sig=createHmac("sha1",env.SESSION_SECRET).update(name+"="+value).digest("base64").replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  return name+"="+value+"; "+name+".sig="+sig;
}
const staffHeaders = ()=>({Cookie:staffCookie(),Origin:env.APP_BASE_URL,"X-Forwarded-Proto":"https"});
const tabletHeaders = (token="a".repeat(64))=>({Origin:env.LIBCAL_BASE_URL,"X-Tablet-Token":token});
async function get(path,headers={}) { const res=await fetch(base+path,{headers,redirect:"manual"}); return {status:res.status,body:await res.json(),headers:res.headers}; }
async function post(path,body,headers=staffHeaders()) { const res=await fetch(base+path,{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(body)}); return {status:res.status,body:await res.json()}; }
test("Staff data is authenticated; health probe stays available", async()=>{
  assert.equal((await fetch(base+"/ping")).status,200);
  for(const path of ["/api/pods-status","/api/diagnostics","/api/tablet-messages/status","/api/pod-alert-history"])
    assert.equal((await get(path)).status,401);
  const configRes=await fetch(base+"/client-config.js",{redirect:"manual"});
  assert.equal(configRes.status,302);
  const staffConfig=await fetch(base+"/client-config.js",{headers:staffHeaders()});
  const text=await staffConfig.text();
  assert.equal(staffConfig.status,200);
  for (const secret of [env.SESSION_SECRET,env.LIBCAL_CLIENT_SECRET,env.GOOGLE_CLIENT_SECRET,"a".repeat(64)])
    assert.ok(!text.includes(secret));
});
test("Fresh reads discover arbitrary spaces, preserve booking logic, and never expose check-in code/email/card",async()=>{
  const today=dateKey(now,env.LIBRARY_TIME_ZONE);
  const r=await get("/api/pods-status?start="+today+"&end="+today,staffHeaders());
  assert.equal(r.status,200); assert.equal(r.body.count,3);
  const room=r.body.results.find(p=>p.eid===101);
  assert.equal(room.active.patron,"Synthetic Patron"); assert.equal(room.active.hasCheckInCode,true);
  for (const secret of ["private-code","synthetic@example.org","FAKE-CARD-1234"]) assert.ok(!JSON.stringify(r.body).includes(secret));
  assert.equal(r.body.results.find(p=>p.eid===103).tabletConfigured,false);
  items[1].name="Renamed Room";
  updates=[{bookId:booking.bookId,eid:101,check_in_status:"Checked Out"}];
  const updated=await get("/api/pods-status",staffHeaders());
  assert.equal(updated.body.results.find(p=>p.eid===101).active,null);
  assert.equal(updated.body.results.find(p=>p.eid===101).last.checkInStatus,"Checked Out");
  assert.ok(updated.body.results.some(p=>p.name==="Renamed Room"));
  updates=[];
  // Confirm new booking appears on the next read; no snapshot caching.
  bookings.push({...booking,bookId:"new-booking",eid:102,check_in_status:"Not Checked In",
    fromDate:new Date(now+3600000).toISOString(),toDate:new Date(now+7200000).toISOString()});
  const added=await get("/api/pods-status",staffHeaders());
  assert.equal(added.body.results.find(p=>p.eid===102).next.bookId,"new-booking");
  upstreamError=true;
  assert.equal((await get("/api/pods-status",staffHeaders())).status,503);
  upstreamError=false;
});
test("Reservation actions re-resolve a scoped booking, require staff origin, and do not trust supplied codes",async()=>{
  const payload={action:"checkout",bookId:booking.bookId,eid:101,fromDate:booking.fromDate,checkInCode:"spoof"};
  assert.equal((await post("/api/reservation-action",payload,{})).status,401);
  assert.equal((await post("/api/reservation-action",payload,{...staffHeaders(),Origin:"https://bad.example.com"})).status,403);
  assert.equal((await post("/api/reservation-action",{...payload,eid:999})).status,400);
  assert.equal((await post("/api/reservation-action",{...payload,eid:102})).status,409);
  const r=await post("/api/reservation-action",payload);
  assert.equal(r.status,200); assert.equal(r.body.ok,true);
  assert.equal(apiAction.code,"private-code");
  assert.ok(!JSON.stringify(r.body).includes("must-not-leak"));
});
test("Tablet polling is token-bound; chime, message, receipt and history round trip",async()=>{
  assert.equal((await get("/api/pod-alert/101",{Origin:env.LIBCAL_BASE_URL})).status,403);
  assert.equal((await get("/api/pod-alert/101",tabletHeaders("b".repeat(64)))).status,403);
  assert.equal((await post("/api/pod-alert",{eid:103})).status,400);
  assert.equal((await post("/api/pod-alert",{eid:101,podName:"wrong"})).status,200);
  assert.equal((await post("/api/tablet-messages/send",{recipient:"101",text:"Please see staff",duration:60,sound:true})).status,200);
  const poll=await get("/api/pod-alert/101",tabletHeaders());
  assert.equal(poll.status,200); assert.equal(poll.body.alert.podName,"Room Alpha");
  assert.equal(poll.body.message.text,"Please see staff");
  const {id,receiptToken:token}=poll.body.message;
  assert.equal((await post("/api/tablet-messages/receipt/101",{id,token,event:"acknowledged"},tabletHeaders("b".repeat(64)))).status,403);
  assert.equal((await post("/api/tablet-messages/receipt/101",{id,token,event:"displayed"},tabletHeaders())).body.status,"displayed");
  assert.equal((await post("/api/tablet-messages/receipt/101",{id,token,event:"acknowledged"},tabletHeaders())).body.status,"acknowledged");
  assert.equal((await get("/api/pod-alert/101",tabletHeaders())).body.message,null);
  const history=await get("/api/pod-alert-history",staffHeaders());
  assert.equal(history.body.pods["101"].count,2);
  const preflight=await fetch(base+"/api/pod-alert/101",{method:"OPTIONS",headers:{Origin:env.LIBCAL_BASE_URL,"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"X-Tablet-Token"}});
  assert.equal(preflight.headers.get("access-control-allow-origin"),env.LIBCAL_BASE_URL);
});
test("Incident reporting sends HMAC signed, scoped and minimized data",async()=>{
  const payload={kind:"linked",podId:"101",bookId:booking.bookId,fromDate:booking.fromDate,
    reference:"test-incident-12345",incidentAtLocal:dateKey(now,"America/Chicago")+"T"+
    new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"America/Chicago"}).format(now),
    incidentType:"Other",description:"Synthetic test report only.",actionType:"No action taken"};
  assert.equal((await post("/api/incident-report",payload,{})).status,401);
  const r=await post("/api/incident-report",payload);
  assert.equal(r.status,200);
  assert.equal(incident.libraryName,env.LIBRARY_NAME);
  assert.equal(incident.podName,"Room Alpha");
  assert.equal(incident.patronName,"");
  assert.equal(incident.libraryCard,"");
  assert.deepEqual(incident.recipients,["staff@example.org"]);
});
