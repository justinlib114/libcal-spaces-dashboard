"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const {createHmac} = require("node:crypto");
const {env, installTestEnv} = require("./fixtures");
installTestEnv({ENABLE_CHECK_IN_OUT:"false",ENABLE_OVERTIME_CHIMES:"false",
  ENABLE_TABLET_MESSAGING:"false",ENABLE_INCIDENT_REPORTING:"false"});
const app = require("../server");
test("Disabled write endpoints and optional tablet reads are inaccessible even with valid staff cookie",async()=>{
  const server=app.listen(0,"127.0.0.1");
  await new Promise(r=>server.once("listening",r));
  const base="http://127.0.0.1:"+server.address().port;
  const name="spaces_dashboard_auth";
  const cookie=Buffer.from(JSON.stringify({user:{sub:"staff",email:"staff@example.org",signedInAt:Date.now()}})).toString("base64");
  const sig=createHmac("sha1",env.SESSION_SECRET).update(name+"="+cookie).digest("base64").replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
  const headers={Cookie:name+"="+cookie+"; "+name+".sig="+sig,Origin:env.APP_BASE_URL,
    "Content-Type":"application/json","X-Forwarded-Proto":"https"};
  try {
    for (const path of ["/api/reservation-action","/api/pod-alert","/api/tablet-messages/send","/api/incident-report","/api/tablet-messages/receipt/101"]) {
      const response=await fetch(base+path,{method:"POST",headers,body:"{}"});
      assert.equal(response.status,404,path);
    }
    for (const path of ["/api/pod-alert/101","/api/pod-alert-history","/api/tablet-messages/status"])
      assert.equal((await fetch(base+path,{headers})).status,404,path);
  } finally {
    server.closeAllConnections();
    await new Promise(r=>server.close(r));
  }
});
