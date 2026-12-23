# LibCal Spaces Dashboard

An independent staff-facing dashboard for libraries using Springshare LibCal Spaces.
Originally developed at Greenburgh Public Library. This is an unofficial integration,
not an official Springshare product.

**Version 0.1.0-beta.3 — development preview.** This package is not yet a verified
production release. Validate using a separate test LibCal category and test staff
accounts before allowing real patron records or write actions.

## Features

- Live availability, current, upcoming and last reservations for a configured space category.
- Manual and automatic refresh with LibCal booking-update reconciliation.
- Staff-only Google Workspace login (verified domain and explicit email allowlist).
- Check-in/out, checkout-overdue indicators, configurable space and library names.
- Optional tablet extension: end-of-reservation alerts, manual chimes, message receipt and acknowledgment.
- Optional email-only incident reporting through a separate authenticated Apps Script web app.
- Per-installation time zone, privacy settings and feature flags.
- Authenticated installation diagnostics; no central patron database or telemetry.

Individual libraries operate independent deployments. The application discovers the
spaces in one configured location/category; there is no fixed number of spaces.

## Quick start: guided installation (Render)

**New installation:** download or clone this repository, then double-click
`setup/index.html` in the extracted folder to open it in a modern browser.
The [offline installation wizard](setup/index.html) is a standalone local HTML
file; GitHub's file viewer displays source, so download and open it instead.

1. Enter your library's LibCal settings and planned Render dashboard URL.
2. Configure Google Workspace sign-in and select the desired features.
3. If selected, generate and install the tablet customization and configure the
   new Apps Script mailer; paste its deployed `/exec` URL into the wizard.
4. Create a Render Blueprint from this repository, confirm the **Free** plan,
   and paste the wizard's single private `SETUP_CONFIG_JSON` value when prompted.
   Render generates `SESSION_SECRET` independently.
5. Verify the actual Render URL, register the matching Google OAuth callback,
   and sign in. If the URL changed, regenerate the tablet code using the same
   open wizard without rotating its credentials.
6. Refresh and validate with synthetic reservations, unauthorized-account checks,
   and synthetic integration tests before connecting real patron data.

The wizard runs locally without a database or external setup service. It does
not create Google or LibCal resources for you; these require institutional account
access. Optional features can be configured before the initial deploy. Keep the
wizard open until you save a **complete setup backup** on the final screen.
This private, unencrypted file can be reopened later and includes display
preferences and saved integration credentials. Never commit setup backups,
the generated Render JSON, .env, or personalized tablet code.

See the [guided installation guide](docs/guided-installation.md),
[Render deployment guide](docs/render-deployment.md), [settings reference](docs/configuration.md)
and [pilot checklist](docs/pilot-checklist.md). For existing services, individual
environment variables are still supported and override bundled settings.

## Edit an existing setup

Open the wizard and import your previously saved private Render JSON
(`SETUP_CONFIG_JSON`) or complete setup backup. The editor retains existing
tablet tokens and incident secret. A beta.2 Render JSON does not contain the
display preferences or the automatically assigned Render hostname; enter the
actual URL and, if available, restore settings from the previously generated
tablet HTML file. Save a complete backup going forward.

After editing, copy the updated `SETUP_CONFIG_JSON` to the existing service and
retain its separate `SESSION_SECRET`. Rotate a specific tablet token or incident
secret only deliberately, and coordinate the matching external configuration.
The complete setup file is a private editor backup, not a Render value.

## Optional integrations

- [LibCal tablet installation](integrations/libcal-tablet/README.md)
- [Google Apps Script incident mailer](integrations/google-apps-script/README.md)

Neither integration is needed for the core staff dashboard. Optional server routes
and their controls are disabled until explicitly enabled. The wizard can configure
both integrations, either one, or neither before the initial deployment.

## Local development

Requires Node.js 24.x and npm.

```sh
npm ci
npm test
```

For a working staff login, supply the required environment variables (see `.env.example`).
The app intentionally uses secure cookies and an HTTPS canonical origin, so use a trusted
HTTPS reverse proxy for real OAuth testing. It listens on `PORT` (default 3000).
A full supported on-premises delivery and reverse proxy configuration are planned later.

## Privacy and operation

Read [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md). This release does not
imply legal compliance or replace institutional privacy, retention and security review.
The current version uses single-process, ephemeral queues and counters. Restarts,
redeploys and scaling invalidate those in-memory records. Do not enable autoscaling.

## Upgrades

Use a separate stable deployment branch and test upgrades in an isolated staging
instance. Automatic service deploys are disabled in the Blueprint; review automatic Blueprint
sync separately. Do not replace existing credentials just to migrate to the wizard. Review release
notes, new configuration and updated tablet/mailer protocols before redeploying.

## Publication and licensing

This development preview was prepared from the supplied Greenburgh implementation.
It is not yet licensed for public redistribution. The organization must approve
publication and choose a license; review third-party attribution and dependencies
before adding the license and making the repository public. See [LICENSE_PENDING.md](LICENSE_PENDING.md).

## Support

See [troubleshooting](docs/troubleshooting.md), [contributing](CONTRIBUTING.md) and the
[changelog](CHANGELOG.md). Never post secrets or real patron records in a GitHub issue.
