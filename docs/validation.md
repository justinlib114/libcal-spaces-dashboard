# Development validation

The package was checked with Node.js 24 and mock/synthetic data. Automated tests cover:
- Config validation, Render URL fallback, secret redaction and time zone/DST behavior
- Dynamic space discovery, cancellation/check-out update reconciliation and fresh bookings
- Staff authorization gates, disabled feature gates, scoped reservation actions
- Tablet token binding, status, acknowledgement and send history
- HMAC signing and Apps Script validation, recipient restriction and best-effort deduplication
- Simulated DOM behavior for optional features disabled, enabled and messaging-only
- Syntax parsing of the generalized tablet customization

Beta.2 adds a test of the generated offline installer against its source,
allowlisted bundle validation, optional feature combinations, dotenv parsing,
per-space tablet token scoping, script-safe HTML output, Apps Script property
matching and basic/full simulated wizard navigation. The original dashboard and
integration regression tests continue to run, including a replay of server HTTP
checks with only bundled app settings. The final beta.2 run passed 30 tests.
Dependency versions are unchanged; an offline (cached) npm audit reported zero
known vulnerabilities. Perform a fresh online audit before release.

Beta.3 adds complete backup round trips, beta.2 JSON/HTML restoration, preservation
of inactive credentials, selective rotation, corrupt import rejection, empty
presets and simulated browser import/download tests. The beta.3 suite passed
40 automated tests. The server, Blueprint and
underlying integration templates are unchanged.

The DOM tests use jsdom; they do not validate actual browser rendering, dialogs,
Safari audio or LibCal's live DOM. Local Chromium could not launch in the test
environment. The automated OAuth test uses synthetic signed cookies; it is not a
live identity-provider login test. LibCal and Apps Script calls are mocked; no real
reservation writes, emails or deployment were made. Run the full staging checklist
before treating this as production-ready. The dependency audit found no reported
vulnerabilities at validation time; continue checking before production.
