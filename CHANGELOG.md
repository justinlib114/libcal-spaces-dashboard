# Changelog

## 0.1.0-beta.2 — guided cloud installation

- Standalone, offline five-step installation wizard; no setup server or database.
- One versioned, private `SETUP_CONFIG_JSON` Blueprint prompt; existing
  explicit environment variables remain supported and take precedence.
- Free single-instance Blueprint; automatic session secret generation remains.
- Setup-time selection of optional integrations, automatic independent per-space
  tablet tokens and incident mailer secret, generated tablet code and script properties.
- Export a private configuration or .env for a fresh manual Web Service.
- Reuse actual server-side config validation in the wizard; test built artifact
  parity, secret separation, optional combinations, and simulated browser flow.
- Updated documentation for new deployments and upgrades.

Live staging and physical tablet verification remain required.

## 0.1.0-beta.1 — initial portable development preview

- Central library configuration and configurable time zones; generic names and labels.
- Shared space registry populated by the existing live LibCal reads.
- Optional feature controls enforced in the browser and server.
- Private-by-default card display and optional incident patron fields; no check-in
  code in browser responses; scoped server-side re-resolution of booking actions.
- Staff authorization retained with configurable Google Workspace and app origins.
- Per-space tablet polling credentials and configurable tablet extension.
- Generalized Apps Script mailer with independent recipient validation.
- Render Blueprint, dependency lockfile, CI, configuration docs and pilot checklist.
- Diagnostics based on the latest successful space discovery.
- No database, multi-branch management, Entra ID, SMTP adapter, persistent tablet
  queue, or on-premises deployment guide in this release.

This development preview still requires real LibCal, OAuth, tablet hardware and
Apps Script staging tests. Do not publish publicly until institutional approval
and licensing have been resolved.
