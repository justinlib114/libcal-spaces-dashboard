# Changelog

## 0.1.0-beta.4 — library-community licensing transition

- Free library-use terms for future newly licensed material,
  with contractor-assisted library deployments expressly permitted.
- Separate written permission for commercial product integration
  of newly licensed material where copyright permission is required.
- Preserve the original MIT license and existing MIT permissions, including
  for unchanged material in later versions.
- Update documentation, contribution policy, and package metadata.
- No application, installation wizard, dependency, configuration, or
  integration behavior changes. Prior functional test results were for beta.3.

## 0.1.0-beta.3 — reusable configuration editor

- Import beta.2 Render JSON from a file or pasted value, or reopen a complete editor backup.
- Export a private complete setup with all display preferences, schedules and inactive
  integration credentials, separate from the unchanged Render version 1 settings bundle.
- Recover display settings from matching wizard-generated tablet HTML using JSON parsing only.
- Retain existing tablet and incident credentials; rotate one chosen credential with confirmation.
- Existing services retain SESSION_SECRET; imported settings cannot export a new .env that replaces it.
- Offline file handling, no network or browser web storage, same server/runtime integration behavior.
- Added import, export, credential isolation, missing legacy preferences and browser-flow tests.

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
