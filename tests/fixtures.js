"use strict";
const env = {
  LIBRARY_NAME: "Example Public Library", LIBRARY_TIME_ZONE: "America/Chicago",
  LIBCAL_BASE_URL: "https://example.libcal.com", LIBCAL_CLIENT_ID: "test-id",
  LIBCAL_CLIENT_SECRET: "test-libcal-secret", LIBCAL_LOCATION_ID: "10",
  LIBCAL_CATEGORY_ID: "20", APP_BASE_URL: "https://dashboard.example.org",
  SESSION_SECRET: "test-only-session-secret-0123456789",
  GOOGLE_CLIENT_ID: "test-google-id", GOOGLE_CLIENT_SECRET: "test-google-secret",
  GOOGLE_WORKSPACE_DOMAIN: "example.org", ALLOWED_STAFF_EMAILS: "staff@example.org"
};
function installTestEnv(overrides = {}) {
  // Render build environments can contain real deployment variables. Ensure tests
  // use synthetic credentials and deterministic settings instead.
  for (const key of [
    "LIBRARY_NAME","LIBRARY_TIME_ZONE","LIBCAL_BASE_URL","LIBCAL_CLIENT_ID","LIBCAL_CLIENT_SECRET",
    "LIBCAL_LOCATION_ID","LIBCAL_CATEGORY_ID","APP_BASE_URL","RENDER_EXTERNAL_URL","SESSION_SECRET",
    "GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","GOOGLE_WORKSPACE_DOMAIN","ALLOWED_STAFF_EMAILS",
    "CLIENT_ID_PHYSICAL","CLIENT_SECRET_PHYSICAL","PODS_LOCATION_ID","PODS_CATEGORY_ID",
    "SPACE_LABEL","SPACES_LABEL","ALLOW_LIBCAL_EMBED","LIBCAL_TABLET_ORIGIN",
    "ENABLE_CHECK_IN_OUT","ENABLE_OVERTIME_INDICATORS","ENABLE_OVERTIME_CHIMES","ENABLE_TABLET_MESSAGING",
    "ENABLE_INCIDENT_REPORTING","TABLET_TOKENS_JSON","TABLET_MESSAGE_PRESETS_JSON",
    "POD_INCIDENT_SCRIPT_URL","POD_INCIDENT_SHARED_SECRET","POD_INCIDENT_RECIPIENTS",
    "INCIDENT_TYPES_JSON","INCIDENT_ACTION_TYPES_JSON","SHOW_PATRON_NAMES","LIBRARY_CARD_DISPLAY",
    "LIBCAL_CARD_FIELD","LOG_PATRON_NAMES","INCLUDE_INCIDENT_PATRON_NAMES","INCLUDE_INCIDENT_LIBRARY_CARDS"
  ]) delete process.env[key];
  Object.assign(process.env, env, overrides);
}
module.exports = { env, installTestEnv };
