"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadConfig, publicConfig } = require("../config");
const { dateKey, localDateTimeToInstant } = require("../time");
const { createSpaceRegistry } = require("../space-registry");
const { env } = require("./fixtures");
test("Configuration is library-neutral, defaults are private and optional modules disabled", () => {
  const c = loadConfig(env);
  assert.equal(c.libcalApi, "https://example.libcal.com/1.1");
  assert.equal(c.redirectUri, "https://dashboard.example.org/auth/google/callback");
  assert.equal(c.privacy.cardMode, "hidden");
  assert.equal(c.features.incidents, false);
  assert.equal(c.features.messages, false);
  assert.equal(c.allowEmbed, false);
  const exposed = JSON.stringify(publicConfig(c));
  for (const v of [env.SESSION_SECRET, env.GOOGLE_CLIENT_SECRET, env.LIBCAL_CLIENT_SECRET, env.ALLOWED_STAFF_EMAILS])
    assert.ok(!exposed.includes(v));
});
test("Missing credentials, invalid URL, bad time zone, malformed flag and bad domain fail closed", () => {
  for (const override of [
    { LIBCAL_CLIENT_SECRET: "" }, { LIBCAL_BASE_URL: "http://example.org" },
    { LIBCAL_BASE_URL: "https://example.org/path" }, { LIBRARY_TIME_ZONE: "invalid" },
    { ENABLE_INCIDENT_REPORTING: "yes" }, { ALLOWED_STAFF_EMAILS: "outsider@gmail.com" },
    { ENABLE_TABLET_MESSAGING: "true" }, { ENABLE_INCIDENT_REPORTING: "true" }
  ]) assert.throws(() => loadConfig({...env, ...override}));
});
test("Render URL fallback and legacy migration environment variables", () => {
  const copy = {...env, APP_BASE_URL: "", RENDER_EXTERNAL_URL: "https://test.onrender.com",
    LIBCAL_CLIENT_ID: undefined, CLIENT_ID_PHYSICAL: "legacy", LIBCAL_LOCATION_ID: undefined, PODS_LOCATION_ID: "22"};
  const c = loadConfig(copy);
  assert.equal(c.appOrigin,"https://test.onrender.com");
  assert.equal(c.libcalClientId,"legacy");
  assert.equal(c.locationId,"22");
});
test("Library date and incident time are independent of server/browser zone; rejects DST gaps/folds", () => {
  assert.equal(dateKey("2026-12-22T02:00:00Z","America/Chicago"),"2026-12-21");
  assert.equal(dateKey("2026-12-22T02:00:00Z","Asia/Tokyo"),"2026-12-22");
  assert.equal(localDateTimeToInstant("2026-12-22T14:30","America/Chicago").toISOString(),"2026-12-22T20:30:00.000Z");
  assert.equal(localDateTimeToInstant("2026-03-08T02:30","America/New_York"),null);
  assert.equal(localDateTimeToInstant("2026-11-01T01:30","America/New_York"),null);
  assert.equal(localDateTimeToInstant("2026-02-30T15:00","UTC"),null);
});
test("Registry updates dynamically and tokens are restricted to matching discovered space", () => {
  const registry = createSpaceRegistry(new Map([["100", "a".repeat(64)], ["200", "b".repeat(64)]]));
  assert.equal(registry.verifyToken("100","a".repeat(64)),false);
  registry.replace([{id:100,name:"Room A"},{id:200,name:"Room B"},{id:300,name:"Room C"}]);
  assert.equal(registry.all().length,3);
  assert.equal(registry.tablets().length,2);
  assert.equal(registry.verifyToken("100","a".repeat(64)),true);
  assert.equal(registry.verifyToken("100","b".repeat(64)),false);
  registry.replace([{id:200,name:"Renamed room"}]);
  assert.equal(registry.verifyToken("100","a".repeat(64)),false);
  assert.equal(registry.name("200"),"Renamed room");
});
