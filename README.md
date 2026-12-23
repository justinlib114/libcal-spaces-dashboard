# LibCal Spaces Dashboard

An independent staff-facing dashboard for libraries using Springshare LibCal Spaces.
Originally developed at Greenburgh Public Library. This is an unofficial integration,
not an official Springshare product.

**Version 0.1.0-beta.3 — development preview.**

This package is not yet a verified production release. Validate using a separate
test LibCal category and test staff accounts before allowing real patron records
or write actions.

## Features

- Live availability, current, upcoming and last reservations for a configured space category.
- Manual and automatic refresh with LibCal booking-update reconciliation.
- Staff-only Google Workspace login (verified domain and explicit email allowlist).
- Staff check-in and check-out.
- Reservation overtime and checkout-overdue indicators.
- Configurable library names and space labels.
- Optional customizable tablet displays and automatic reservation reminders.
- Optional remote overtime chimes and tablet messaging with acknowledgment.
- Optional email-only incident reporting through an authenticated Google Apps Script web app.
- Configurable time zones, privacy settings and feature flags.
- Authenticated installation diagnostics.
- Guided offline installation and configuration wizard.
- Configuration import, export, backup and restoration.
- No central patron database or telemetry.

Individual libraries operate independent deployments. The application discovers the
spaces in one configured location/category; there is no fixed number of spaces.

## Deployment options

| Deployment method | Status |
| --- | --- |
| Render — Free Web Service | Available (beta) |
| Render — Paid Web Service | Available (beta) |
| On-premises / self-hosted | Planned |

## Quick start: guided installation (Render)

The recommended installation method uses the offline installation wizard and
the included Render Blueprint.

### Step 1 — Download the installation wizard

Download or clone this repository, extract the files, and double-click
`setup/index.html` to open the installer in a modern browser.

- [View the installation wizard](setup/index.html)
- [Download repository ZIP](https://github.com/justinlib114/libcal-spaces-dashboard/archive/refs/heads/main.zip)
- [View releases](https://github.com/justinlib114/libcal-spaces-dashboard/releases)

The installation wizard is a standalone local HTML file. GitHub's file viewer
displays its source code, so download and open the file locally instead.

### Step 2 — Configure your library

Follow the five-step installation wizard:

1. **Library:** Enter your library name, time zone, LibCal API credentials,
   location ID, category ID and planned Render dashboard URL.
2. **Staff sign-in:** Configure Google Workspace authentication and authorized
   staff accounts.
3. **Features:** Select the dashboard features and optional integrations
   you want to enable.
4. **Integrations:** Generate tablet customization code and configure the
   Google Apps Script incident mailer, if selected.
5. **Deploy:** Review your configuration, copy the private
   `SETUP_CONFIG_JSON` value and save a complete setup backup.

Optional integrations can be configured before the initial deployment.
You may also deploy the core dashboard without any optional integrations
and enable them later.

### Step 3 — Deploy to Render

Complete the installation wizard before clicking the deployment button.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/justinlib114/libcal-spaces-dashboard)

The included `render.yaml` Blueprint configures a single Node.js web service
using Render's Free plan.

1. Sign in to your Render account.
2. Review the proposed Blueprint configuration.
3. Confirm that the instance type is **Free**.
4. Paste the wizard-generated `SETUP_CONFIG_JSON` value when prompted.
5. Approve the deployment.

Render automatically generates a separate `SESSION_SECRET`.

There is no need to manually enter each individual application environment
variable when using the guided installation method.

While this repository is private, deployment requires authorized repository
access and the appropriate Render GitHub integration permissions.

Review Render's current pricing, usage limits and free instance restrictions
before approving deployment.

Free instances may experience idle shutdowns and cold starts. Continuous
tablet polling may consume the workspace's available free instance hours.

### Step 4 — Verify your deployment

After Render finishes deploying:

1. Confirm the actual Render service URL.
2. Register the matching Google OAuth redirect URI:

   `https://your-service.onrender.com/auth/google/callback`

3. Open the dashboard and sign in using an authorized staff account.
4. Refresh the dashboard and review Diagnostics.
5. Verify space availability, reservation information and selected integrations.

If Render assigns a different hostname than the one entered in the wizard,
update the Google OAuth redirect URI and regenerate the tablet customization
using the same wizard configuration without rotating its credentials.

Use synthetic reservations and test incident reports before connecting real
patron records or enabling production write actions.

Follow the [pilot acceptance checklist](docs/pilot-checklist.md) before
using the application in a production library environment.

## Installation wizard

The installation wizard runs entirely locally in your browser without a database
or external setup service.

It does not create Google, LibCal or Apps Script resources for you.
These require institutional account access and authorization.

### Configuration management

The wizard supports:

- Creating a new library installation.
- Importing an existing `SETUP_CONFIG_JSON`.
- Saving and restoring a complete installation backup.
- Restoring tablet display preferences from previously generated tablet HTML.
- Modifying features without regenerating existing credentials.
- Preserving tablet tokens and incident mailer secrets.
- Intentionally rotating individual integration credentials.
- Exporting a private Render configuration.
- Exporting a private `.env` file for a new manually configured service.

Keep the wizard open until you save a **complete setup backup** on the final
screen.

Closing or refreshing the installation wizard clears its current unsaved
configuration. It does not stop or otherwise affect an existing deployed
dashboard.

Complete setup backups contain sensitive credentials and are not encrypted.
Store them securely and never commit them to GitHub.

## Edit an existing setup

You do not need to create a new Render service to modify an existing installation.

1. Open `setup/index.html` locally.
2. Import your previously saved complete setup backup or Render configuration
   (`SETUP_CONFIG_JSON`).
3. Review and modify the desired settings.
4. Save an updated complete setup backup.
5. Copy the updated `SETUP_CONFIG_JSON` value.
6. Replace the existing value in your Render service's Environment settings.
7. Save the changes and redeploy the existing service.

The editor retains existing tablet tokens and the incident mailer secret.

A beta.2 Render JSON does not contain tablet display preferences or the
automatically assigned Render hostname. Enter the actual URL and, if available,
restore preferences from previously generated tablet HTML.

Retain the existing Render `SESSION_SECRET`. Rotate individual integration
credentials only deliberately, and coordinate the matching external
configuration.

If you change only local tablet display preferences, you may regenerate and
replace the tablet customization without redeploying the Render service.

The complete setup backup is a private editor backup, not a Render environment
variable.

For existing services, individual environment variables remain supported and
override the corresponding bundled configuration settings.

## Optional integrations

### LibCal tablet customization

Enhance LibCal tablet displays with configurable reservation and closing
reminders.

Available features include:

- Automatic end-of-reservation warnings.
- Configurable warning intervals.
- Staff-triggered overtime chimes.
- Remote staff messages.
- Message acknowledgment and expiration.
- Custom display titles and branding.
- Weekly closing reminders.
- Optional hiding of native check-in and check-out controls.
- Optional soft refresh behavior.

Remote features require configured tablet tokens and approved, controlled
tablet environments.

See the [LibCal tablet installation guide](integrations/libcal-tablet/README.md).

### Incident reporting

Enable staff to document reservation-linked or general space incidents
directly from the authenticated dashboard.

Available features include:

- Configurable incident categories.
- Configurable actions taken.
- Staff identity attribution.
- Reservation-linked and general incident reports.
- Optional patron information fields.
- Configurable authorized email recipients.
- Authenticated email delivery through Google Apps Script.

Incident reports are transmitted by email through an independently configured,
institution-controlled Apps Script web application.

This application does not maintain a central incident reporting database.

See the [Google Apps Script incident mailer guide](integrations/google-apps-script/README.md).

Neither tablet customization nor incident reporting is required for the core
staff dashboard. Optional server routes and their controls remain disabled
until explicitly enabled.

## Documentation

| Guide | Description |
| --- | --- |
| [Guided Installation](docs/guided-installation.md) | Complete installation wizard instructions |
| [Render Deployment](docs/render-deployment.md) | Cloud deployment and manual setup |
| [Configuration Reference](docs/configuration.md) | Environment variables and application settings |
| [Tablet Integration](integrations/libcal-tablet/README.md) | Tablet displays, chimes and messaging |
| [Incident Reporting](integrations/google-apps-script/README.md) | Google Apps Script mailer setup |
| [Pilot Checklist](docs/pilot-checklist.md) | Testing and production-readiness requirements |
| [Troubleshooting](docs/troubleshooting.md) | Common installation and operational issues |
| [Changelog](CHANGELOG.md) | Version history and release changes |

## Local development

Requires Node.js 24.x and npm.

Install dependencies:

```sh
npm ci
```

Run automated tests:

```sh
npm test
```

Start the application:

```sh
npm start
```

Rebuild the standalone installation wizard after modifying its source:

```sh
npm run build:setup
```

For a working staff login, supply the required environment variables
(see `.env.example`).

The application intentionally uses secure cookies and an HTTPS canonical
origin, so use a trusted HTTPS reverse proxy for real OAuth testing.

It listens on `PORT` (default 3000).

A fully supported on-premises deployment package and reverse proxy
configuration are planned for a future release.

## Privacy and security

The dashboard is intended for authorized library staff.

Authentication requires both a verified Google Workspace domain and an
explicit staff email allowlist.

Libraries are responsible for reviewing their institutional requirements
concerning patron information, confidentiality, data retention, third-party
services and cloud hosting.

Never commit or publicly share:

- LibCal API credentials.
- Google OAuth client secrets.
- Session secrets.
- Incident mailer shared secrets.
- Tablet authentication tokens.
- Generated `SETUP_CONFIG_JSON` values.
- Private `.env` files.
- Complete installation backups.
- Personalized tablet customization files.
- Real patron information or sensitive logs.

Read [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

This release does not imply legal compliance or replace institutional privacy,
retention and security review.

## Operational considerations

The current version uses a single Node.js process with ephemeral queues
and counters.

Restarts, redeployments and scaling invalidate these in-memory records.
Do not enable autoscaling.

The application does not provide persistent tablet-message history or a
central incident reporting database.

Free Render instances may experience cold starts, idle shutdowns and
usage limitations. Evaluate these restrictions before relying on the
application for daily operations.

## Upgrades

Use a separate stable deployment branch and test upgrades in an isolated
staging instance.

Automatic service deployments are disabled in the included Blueprint.
Review automatic Blueprint synchronization separately.

Before upgrading:

1. Save a complete installation backup.
2. Review the release notes and changelog.
3. Review any new configuration requirements.
4. Test the new release in a staging environment.
5. Coordinate any required tablet or incident mailer updates.
6. Redeploy your existing Render service.

Do not replace existing credentials simply to migrate to a newer version
of the installation wizard.

## Roadmap

- [x] Configurable LibCal Spaces dashboard
- [x] Google Workspace staff authentication
- [x] Staff check-in and check-out
- [x] Reservation overtime indicators
- [x] Customizable tablet displays
- [x] Remote overtime chimes
- [x] Remote tablet messaging
- [x] Email-based incident reporting
- [x] Render Blueprint deployment
- [x] Offline installation wizard
- [x] Configuration import and export
- [x] Complete installation backups
- [x] Selective credential rotation
- [x] Automated validation tests
- [ ] Complete end-to-end integration testing
- [ ] External library pilot testing
- [ ] Public release
- [ ] Supported on-premises deployment

## Publication and licensing

This development preview was prepared from the original Greenburgh Public
Library implementation.

It is not yet licensed for public redistribution.

Institutional approval, software ownership review, third-party attribution
and dependency licensing must be addressed before public publication.

See [LICENSE_PENDING.md](LICENSE_PENDING.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

Never include real patron information, institutional credentials or
private installation settings in a GitHub issue or pull request.

## Support

For installation and operational assistance, see the
[troubleshooting guide](docs/troubleshooting.md).

For version changes and development history, see the
[changelog](CHANGELOG.md).

---

Originally developed at Greenburgh Public Library.

LibCal and Springshare are associated with their respective owners.
This project is an independent integration and is not affiliated with
or endorsed by Springshare.
