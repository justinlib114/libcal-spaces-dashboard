"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const {createHmac}=require("node:crypto");
const path = require("node:path");
const root=path.join(__dirname,"..");
test("Tablet customization parses; token is attached to both polling and receipts, no original live URL",()=>{
  const html=fs.readFileSync(path.join(root,"integrations/libcal-tablet/tablet-customization.html"),"utf8");
  const match=html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(match);
  new vm.Script(match[1]);
  assert.ok(html.includes("'X-Tablet-Token': tabletCredential(record.podId)"));
  assert.ok(html.includes("'X-Tablet-Token': tabletCredential(podId)"));
  assert.ok(html.includes('customImageUrl: ""'));
  assert.ok(!/greenburgh|studypodavailability-v6hy|286844/i.test(html));
});
test("Apps Script authenticates HMAC, rejects mismatched recipients and expired requests, deduplicates and sends neutral subject",()=>{
  const source=fs.readFileSync(path.join(root,"integrations/google-apps-script/Code.gs"),"utf8");
  const secret="test-only-mail-secret-0123456789";
  const props={POD_INCIDENT_SHARED_SECRET:secret,POD_INCIDENT_ALLOWED_RECIPIENTS:"staff@example.org",LIBRARY_NAME:"Example Library",ALLOWED_STAFF_DOMAIN:"example.org"};
  const sent=[],cache=new Map();
  const ctx=vm.createContext({
    ContentService:{MimeType:{JSON:"json"},createTextOutput:text=>({text,setMimeType(){return this;}})},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},
    Utilities:{Charset:{UTF_8:"utf8"},computeHmacSha256Signature:(payload,key)=>Array.from(createHmac("sha256",key).update(payload).digest())},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
    CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})},
    MailApp:{getRemainingDailyQuota:()=>99,sendEmail:email=>sent.push(email)},console
  });
  vm.runInContext(source,ctx);
  const report={reference:"example-incident-012345",issuedAt:Date.now(),recipients:["staff@example.org"],
    libraryName:"Example Library",spaceLabel:"Room",timeZone:"America/Chicago",kind:"general",podName:"Room A",incidentType:"Other",
    reportedBy:"staff@example.org",incidentAt:"Dec 22 2026 10 AM CST",submittedAt:"Dec 22 2026 10 AM CST",
    description:"Synthetic description",actionType:"No action taken",patronName:"Synthetic Person"};
  function send(r,valid=true) {
    const payload=JSON.stringify(r);
    const signature=valid?createHmac("sha256",secret).update(payload).digest("hex"):"0".repeat(64);
    return JSON.parse(ctx.doPost({postData:{contents:JSON.stringify({payload,signature})}}).text);
  }
  assert.equal(send(report,false).ok,false);
  assert.equal(send({...report,recipients:["outsider@example.org"]}).ok,false);
  assert.equal(send({...report,issuedAt:Date.now()-301000}).ok,false);
  assert.equal(send({...report,issuedAt:"invalid"}).ok,false);
  assert.equal(send(report).ok,true);
  assert.equal(send(report).duplicate,true);
  assert.equal(sent.length,1);
  assert.ok(!sent[0].subject.includes("Synthetic Person"));
  assert.ok(!sent[0].subject.includes("Room A"));
});
