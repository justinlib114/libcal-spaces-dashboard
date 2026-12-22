# Development validation

The package was checked with Node.js 24 and mock/synthetic data. Automated tests cover:
- Config validation, Render URL fallback, secret redaction and time zone/DST behavior
- Dynamic space discovery, cancellation/check-out update reconciliation and fresh bookings
- Staff authorization gates, disabled feature gates, scoped reservation actions
- Tablet token binding, status, acknowledgement and send history
- HMAC signing and Apps Script validation, recipient restriction and best-effort deduplication
- Simulated DOM behavior for optional features disabled, enabled and messaging-only
- Syntax parsing of the generalized tablet customization

The DOM tests use jsdom; they do not validate actual browser rendering, dialogs,
Safari audio or LibCal's live DOM. Local Chromium could not launch in the test
environment. The automated OAuth test uses synthetic signed cookies; it is not a
live identity-provider login test. LibCal and Apps Script calls are mocked; no real
reservation writes, emails or deployment were made. Run the full staging checklist
before treating this as production-ready. The dependency audit found no reported
vulnerabilities at validation time; continue checking before production.
