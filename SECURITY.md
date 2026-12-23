# Security

This is a pre-release development preview. No independent penetration test or
legal compliance assessment has been performed. Do not use real patron data
until a pilot and institutional security/privacy review are complete.

- Use HTTPS and an organization-controlled Google Workspace OAuth client.
- Validate Google hosted domain and explicit email allowlist. OAuth uses state,
  nonce and PKCE, and secure signed HTTP-only sessions with an eight-hour lifespan.
- Use narrow-scope LibCal API credentials; keep credentials and tokens out of Git,
  issue reports and screenshots. Rotate session secrets to invalidate sessions.
- Require a same-origin JSON request for authenticated write actions.
- Limit CORS to the configured tablet origin and tablet endpoints. Browser origin
  isn't authentication; remote polling and receipts also require space-matched
  random tokens. These credentials are visible in tablet page source; stolen
  tokens may be used by non-browser clients and acknowledgments can be spoofed.
  Keep remote messages generic; disable remote features for uncontrolled pages.
- Each check-in/out resolves a booking in the configured category/location on
  the server rather than accepting patron data or a check-in code from the browser.
  It still depends on LibCal API accuracy and permissions; test authorization and
  stale booking behavior in your own tenant.
- Use per-staff write limits and a coarse tablet request limit. These are not a
  replacement for hosting-provider DDoS/abuse protection.
- A separate HMAC secret and independent recipient allowlist protect the optional
  Apps Script receiver. Signed timestamps and a best-effort 6-hour cache reduce
  report replays; duplicate emails remain possible.
- Only one application process is supported. No permanent reservation or incident
  database is provided. Host/email retention requirements still apply.
- Apply dependency updates promptly after testing and consult npm audit. A passing
  audit detects only known reported dependency vulnerabilities.

## Offline installer

Open only a verified copy of the installer from the authorized repository, locally
in a modern browser. It has no external script, analytics, storage or network
requests; CSP pins its generated script and prevents form submission/network
connections. User-initiated links open the external service consoles separately.
Credentials are held in page memory until the tab closes and may be copied or
downloaded only when requested. The Render JSON, complete editor backup and .env contain secrets;
protect these like passwords, do not commit or send them to support, and clear
clipboard/downloads when finished according to your institution's policy.
Complete editor backups also contain inactive integration credentials and local
preferences. They are not encrypted and cannot substitute for the Render JSON.
The local importer parses JSON and extracts only the JSON assignment from older
generated tablet files; it never executes imported HTML. Credential rotation
requires explicit confirmation. Imported setups cannot export a replacement
SESSION_SECRET.
The optional tablet output contains only its polling credentials and its display
settings, never OAuth, LibCal client, session or incident credentials. The server
accepts only allowlisted bundle keys, with explicit individual env values taking
precedence. No arbitrary host environment changes are allowed via the bundle.

## Reporting
Do not open a public issue containing real data or secret values. Report suspected
security issues privately to the repository maintainer through an approved
organizational contact channel. Before a public release, maintainers should
publish a dedicated private vulnerability reporting contact.
