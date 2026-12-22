# LibCal Spaces Dashboard

An independent staff-facing dashboard for libraries using Springshare LibCal Spaces.
Originally developed at Greenburgh Public Library. This is an unofficial integration,
not an official Springshare product.

**Version 0.1.0-beta.1 — development preview.** This package is not yet a verified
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

## Quick start: Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy)

The button works when this README is hosted in an accessible Git repository.
Before distribution, the maintainer should replace the target with the explicit
repository URL and tested stable branch. As delivered in a ZIP, there is no live
public repository or deployed application.

1. Check your organization permits using its LibCal API and approved cloud hosting.
2. Create LibCal API credentials and identify the location and category.
3. Create a Google OAuth web application and authorized staff list.
4. Deploy using the included `render.yaml` Blueprint in your own Render account.
5. Register the exact HTTPS callback URL in Google Cloud, then sign in.
6. Refresh the dashboard, open Diagnostics and verify the discovered spaces.
7. Use synthetic bookings to test before adding real staff or enabling advanced integrations.

See the full [Render deployment guide](docs/render-deployment.md), [settings reference](docs/configuration.md)
and [pilot checklist](docs/pilot-checklist.md).

## Optional integrations

- [LibCal tablet installation](integrations/libcal-tablet/README.md)
- [Google Apps Script incident mailer](integrations/google-apps-script/README.md)

Neither integration is needed for the core staff dashboard. Optional server routes
and their controls are disabled until explicitly enabled.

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
instance. Automatic service deploys are disabled in the Blueprint. Review release
notes, new configuration and updated tablet/mailer protocols before redeploying.

## Publication and licensing

This development preview was prepared from the supplied Greenburgh implementation.
It is not yet licensed for public redistribution. The organization must approve
publication and choose a license; review third-party attribution and dependencies
before adding the license and making the repository public. See [LICENSE_PENDING.md](LICENSE_PENDING.md).

## Support

See [troubleshooting](docs/troubleshooting.md), [contributing](CONTRIBUTING.md) and the
[changelog](CHANGELOG.md). Never post secrets or real patron records in a GitHub issue.
