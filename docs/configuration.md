# Environment configuration

Set variables in Render Environment. In local development use a private .env
copied from .env.example. Configuration is validated at startup; invalid
required settings halt startup rather than exposing an unauthenticated app.

## Single deployment configuration (beta.2)

For a **new** service, the offline wizard (open `setup/index.html` on your
computer) prepares a private single-line JSON value for `SETUP_CONFIG_JSON`.
It uses the format `{"version":1,"settings":{"LIBRARY_NAME":"Example Library",...}}`
(illustrative only, not a complete JSON configuration). Values in settings are
strings using the names below; JSON-valued settings are serialized strings.
Only explicitly allowed app settings can be bundled. Host variables and
`SESSION_SECRET` cannot be bundled. Render separately generates the session secret.

Existing individual environment variables, even empty ones, take precedence over
the corresponding bundled settings. An existing install can continue using
individual variables without a bundle. Never leave example values in .env when
using a bundle, and never log, share, or commit the full value.

## Core values

| Key | Meaning |
| --- | --- |
| LIBRARY_NAME | Organization display name (default Library) |
| LIBRARY_TIME_ZONE | Required IANA timezone e.g. America/Chicago, Europe/London |
| LIBCAL_BASE_URL | Required HTTPS LibCal origin, no path |
| LIBCAL_CLIENT_ID | Required API client ID |
| LIBCAL_CLIENT_SECRET | Required API client secret |
| LIBCAL_LOCATION_ID | Required positive numeric location ID |
| LIBCAL_CATEGORY_ID | Required positive numeric space category ID |
| APP_BASE_URL | HTTPS canonical app origin; falls back to RENDER_EXTERNAL_URL on Render |
| GOOGLE_CLIENT_ID | Required OAuth Web client ID |
| GOOGLE_CLIENT_SECRET | Required OAuth Web client secret |
| GOOGLE_WORKSPACE_DOMAIN | Required verified hosted domain |
| ALLOWED_STAFF_EMAILS | Required comma-separated staff addresses in that domain |
| SESSION_SECRET | Required random value of at least 32 characters |
| SPACE_LABEL / SPACES_LABEL | Singular/plural text, defaults Space/Spaces |
| ALLOW_LIBCAL_EMBED | Default false; true allows framing by the configured LibCal origin |
| PORT | Host-provided port, defaults 3000 |

Legacy credential/location/category names CLIENT_ID_PHYSICAL, CLIENT_SECRET_PHYSICAL,
PODS_LOCATION_ID and PODS_CATEGORY_ID are accepted if the corresponding new variable
is absent. APP_BASE_URL replaces GOOGLE_REDIRECT_URI. The Google redirect is always
APP_BASE_URL + /auth/google/callback. There are no Greenburgh-specific defaults.
Embedded mode permits cross-site session cookies; browsers can still block them.
Use standalone mode if embedding fails.

## Feature flags

| Key | Default |
| --- | --- |
| ENABLE_CHECK_IN_OUT | true |
| ENABLE_OVERTIME_INDICATORS | true |
| ENABLE_OVERTIME_CHIMES | false |
| ENABLE_TABLET_MESSAGING | false |
| ENABLE_INCIDENT_REPORTING | false |

Flags are true/false. Disabled actions are rejected by the server; disabled
controls are hidden in the UI. For a read-only pilot set ENABLE_CHECK_IN_OUT=false.
The dashboard still displays check-in status and availability.

## Tablet options

| Key | Meaning |
| --- | --- |
| LIBCAL_TABLET_ORIGIN | Optional distinct HTTPS origin for tablets; defaults to LIBCAL_BASE_URL |
| TABLET_TOKENS_JSON | Required for remote features; JSON object ID to unique 64-digit hexadecimal token |
| TABLET_MESSAGE_PRESETS_JSON | Optional array of [message,label] pairs, max 50; message up to 350 characters |

Tokens are long random values. Generate one per space. They restrict polling but
cannot establish a physical device's identity when copied into a browser-visible
LibCal customization. Use only generic messages and verify institutional permission
to expose these limited-function credentials to the controlled tablet page. Do not
enable remote features on an untrusted public tablet page.

## Incident reporting

| Key | Meaning |
| --- | --- |
| POD_INCIDENT_SCRIPT_URL | Required when enabled; Google Apps Script Web App /exec URL |
| POD_INCIDENT_SHARED_SECRET | Required when enabled; 32+ character HMAC secret |
| POD_INCIDENT_RECIPIENTS | Required when enabled; 1–20 comma-separated authorized destinations |
| INCIDENT_TYPES_JSON | Optional array of incident category strings (max 60, each <=80 characters) |
| INCIDENT_ACTION_TYPES_JSON | Optional array of action labels (max 60, each <=80 characters) |

The Apps Script must independently configure the exact same recipients, organization
name, secret and allowed institutional staff domain. See its guide.

## Patron privacy settings

| Key | Default / meaning |
| --- | --- |
| SHOW_PATRON_NAMES | true; if false hides names and omits them from dashboard reservation responses |
| LIBRARY_CARD_DISPLAY | hidden; masked (last four), full (only when authorized) |
| LIBCAL_CARD_FIELD | Optional known API field, e.g. q12345; no guessing arbitrary numeric form answers |
| LOG_PATRON_NAMES | false; if true includes names in reservation action audit logs |
| INCLUDE_INCIDENT_PATRON_NAMES | false; enables patron names in submitted incident emails |
| INCLUDE_INCIDENT_LIBRARY_CARDS | false; enables card numbers in submitted incident emails |

Names/card data from LibCal are processed on the server; incident free-text can
still contain sensitive information. Dashboard display settings do not control
information manually entered into reports. Use the least disclosure possible,
and follow institutional policies and applicable law. Check-in codes are not
included in dashboard payloads; they are fetched for each scoped action.

## Time zones

Staff dates, source-day filtering, display times, daily send counts and incident
date entry use LIBRARY_TIME_ZONE. Nonexistent and ambiguous local DST wall-clock
times are rejected for incident submission; use a valid unambiguous time and
explain the occurrence in the description as appropriate. Tablets use the device
clock for LibCal display warnings; set the device to the library's local time zone.
