# LibCal Spaces Dashboard

An independent staff-facing reservation management and communication dashboard for libraries using Springshare LibCal Spaces.

Originally developed at Greenburgh Public Library, this application brings reservation monitoring, staff check-in and check-out, in-room tablet communication, overtime reminders, and incident reporting together into a single interface.

This is an unofficial integration, not an official Springshare product.

**Version 0.1.0-beta.4 — Public Beta**

This is a public beta intended for evaluation and pilot deployments, not a certified production release. Validate using a separate test LibCal category and test staff accounts before allowing real patron records or production write actions.

## TL;DR

A centralized staff dashboard that extends Springshare LibCal Spaces
with additional reservation management, communication, and incident
reporting tools.

- **Manage reservations:** Monitor room availability, check patrons in
  and out, and identify overstayed reservations.
- **Communicate with patrons:** Send messages and audible reminders
  directly to tablets installed inside study pods, study rooms, or
  meeting rooms.
- **Automate reminders:** Notify patrons when their reservation is
  approaching its ending time or the library is closing.
- **Document incidents:** Create reservation-linked or general incident
  reports and deliver them to designated staff by email.
- **Secure staff access:** Authenticate using your institution's
  Google Workspace accounts.
- **Customize your installation:** Choose which features to enable
  through a guided, offline installation wizard.
- **Deploy independently:** Host your own installation on Render,
  with a Free hosting option available.

Tablets and incident reporting are entirely optional.

**Built for libraries, by a library.**

The library-community model keeps qualifying library deployments free, including contractor-assisted installation. Commercial product integration of newly licensed material requires separate written permission. See [licensing](#license) and [commercial licensing](COMMERCIAL_LICENSING.md).

### Dashboard preview

![Staff dashboard showing example study rooms, current and upcoming reservations, overdue checkout and tablet action history](docs/screenshots/dashboard.jpg)

*The staff dashboard, installer, and incident email examples use fictional test data. The tablet screenshots render the actual Greenburgh Public Library tablet layout and customization with synthetic reservation times and simulated alerts. They illustrate one library’s implementation; other installations can use different wording, branding, and closing schedules. No live patron records, credentials, or actual incident emails are shown.*

### Ready to get started?

1. [Download the repository](https://github.com/justinlib114/libcal-spaces-dashboard/archive/refs/heads/main.zip).
2. Extract the files and open `setup/index.html`.
3. Configure your library and select your features.
4. Deploy using the button below.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/justinlib114/libcal-spaces-dashboard)

For detailed instructions, see the
[guided installation guide](docs/guided-installation.md).

## Project Overview

The LibCal Spaces Dashboard was originally developed to help library staff manage study pod reservations more efficiently and improve communication with patrons using enclosed reservable spaces.

Libraries managing multiple study rooms, meeting rooms, or study pods may need to navigate between reservation management pages, monitor reservation ending times, physically visit rooms to communicate with patrons, and separately document incidents.

This application consolidates these functions into a centralized staff-facing dashboard.

From a single interface, authorized staff can:

- Monitor the availability of reservable spaces.
- View current, upcoming, and previous reservations.
- Check patrons in and out.
- Identify reservations that have exceeded their scheduled ending times.
- Send audible and visual reminders to tablets located inside individual rooms.
- Communicate with patrons through remote tablet messages.
- Monitor message delivery and acknowledgment.
- Document reservation-related or general incidents.
- Send incident reports to designated library staff by email.

The application is modular. Libraries can deploy the core dashboard independently or enable additional integrations according to their operational needs.

## Intended Use

The application is designed for libraries and other institutions using LibCal Spaces to manage:

- Individual study rooms.
- Group study rooms.
- Enclosed study pods.
- Meeting and conference rooms.
- Collaboration spaces.
- Makerspaces.
- Other reservable facilities.

Institutions can customize library names, space terminology, reservation management features, tablet behavior, incident categories, privacy settings, and operational policies.

The application discovers the spaces associated with one configured LibCal location and category. There is no fixed number of spaces.

## Main Features

### Reservation Management

- Live space availability.
- Current, upcoming, and previous reservations.
- Manual and automatic dashboard refresh.
- LibCal booking-update reconciliation.
- Staff check-in and check-out.
- Early check-in handling.
- Reservation overtime and checkout-overdue indicators.
- Configurable library and space names.

### Staff Authentication

- Google Workspace authentication.
- Verified institutional domain.
- Explicit authorized staff email allowlist.
- Authenticated staff-only dashboard and reservation actions.

### Tablet Integration

- Customizable in-room tablet displays.
- Automatic reservation-ending reminders.
- Audible and visual notifications.
- Staff-triggered overtime chimes.
- Remote tablet messaging.
- Message delivery and acknowledgment.
- Configurable closing reminders.
- Optional institutional branding.
- Optional hiding of native tablet check-in and check-out controls.

### Incident Reporting

- Reservation-linked incident reports.
- General incident reports.
- Configurable incident categories.
- Configurable actions taken.
- Authenticated staff identity attribution.
- Optional patron information fields.
- Email delivery through Google Apps Script.

### Installation and Administration

- Guided offline installation wizard.
- Render Blueprint deployment.
- Free Render hosting option.
- Unified deployment configuration.
- Configuration import and export.
- Complete installation backups and restoration.
- Selective credential regeneration.
- Configurable privacy settings and feature flags.
- Authenticated installation diagnostics.

## How It Works

The application connects directly to your institution's LibCal API.

LibCal remains the primary reservation management system and source of reservation information.

The dashboard retrieves information for the configured LibCal location and category, displays reservations in a consolidated staff interface, and sends authorized check-in and check-out requests back to LibCal.

Optional integrations extend this functionality to in-room tablet displays and email-based incident reporting.

```mermaid
flowchart TD
    A["LibCal Spaces API"] <-->|"Reservations and check-in/out"| B["LibCal Spaces Dashboard"]
    C["Authorized Library Staff"] <-->|"Google Workspace authentication"| B
    B <-->|"Messages, chimes and acknowledgments"| D["Optional In-Room Tablets"]
    B -->|"Signed incident reports"| E["Optional Google Apps Script Mailer"]
    E --> F["Authorized Staff Email Recipients"]
```

Each institution operates its own independent application deployment using its own LibCal credentials, Google Workspace configuration, tablet settings, and optional email integration.

There is no shared central patron database or telemetry service operated by the developers of this project.

## Staff Dashboard

The dashboard provides staff with a consolidated view of reservable spaces.

Each space can display:

| Column | Description |
| --- | --- |
| Space | Name of the reservable room or space |
| Status | Current availability and attendance status |
| Current Reservation | Active reservation, time remaining, and check-in/check-out controls |
| Next Reservation | Upcoming reservation and attendance status |
| Last Reservation | Most recently ended reservation and checkout status |

Available actions depend on the features enabled by the institution and the current reservation status.

Staff can also select a date, manually refresh reservation information, access installation diagnostics, and sign out.

When optional integrations are enabled, additional controls are displayed for overtime reminders, tablet messaging, and incident reporting.

<details>
<summary>View checkout-overdue indicators and tablet action history</summary>

![Staff dashboard showing an overdue checkout and expanded daily chime and tablet message history](docs/screenshots/tablet-action-history.jpg)

*The daily history distinguishes chimes and messages; counts record sends rather than confirmed acknowledgments.*

</details>

## Optional Tablet Integration

### Physical In-Room Tablets

The tablet integration is designed for physical tablets installed inside study pods, study rooms, meeting rooms, or other reservable spaces.

Each tablet displays the corresponding LibCal Spaces tablet interface.

The application extends this existing interface through custom HTML, CSS, and JavaScript generated by the installation wizard.

A separate native tablet application is not required.

Each tablet remains assigned to its individual LibCal space, allowing staff to communicate with a specific room without affecting other rooms.

This is particularly useful for enclosed study pods or rooms where staff may not be able to easily communicate with patrons from a service desk.

![Greenburgh study pod tablet showing in-use status and the reservation time range](docs/screenshots/tablet-in-use.jpg)

*Example of Greenburgh Public Library's customized in-room tablet display, using a fictional reservation.*

### Automatic Reservation Reminders

The tablet can display visual reminders and play audible alerts as a reservation approaches its scheduled ending time.

The default warning intervals are:

- 10 minutes remaining.
- 5 minutes remaining.
- 2 minutes remaining.

These intervals can be customized or disabled during installation.

Automatic reminders encourage patrons to prepare to leave their reserved space on time, particularly when another patron has reserved the space immediately afterward.

![Five-minute reservation warning displayed on the Greenburgh study pod tablet](docs/screenshots/tablet-reservation-warning.jpg)

*Automatic five-minute warning with a visual prompt to wrap up; the warning intervals are configurable.*

### Staff-Triggered Overtime Chimes

When a patron remains in a space beyond the scheduled ending time of their reservation, authorized staff can send a remote overtime reminder to the associated tablet.

#### Example Workflow

1. A patron's study room reservation ends at 2:00 PM.
2. The patron remains in the room after the reservation has ended.
3. The staff dashboard identifies the overdue reservation.
4. A staff member triggers an overtime chime.
5. The in-room tablet displays an overtime reminder and plays an audible alert when audio has been enabled on the device.
6. The patron is reminded to gather their belongings and vacate the space.

This allows staff to remind patrons that their reservation has ended without immediately needing to physically visit the room.

The overtime notification text can be customized to match institutional policies and procedures.

![Tablet displaying a large red Reservation Ended reminder](docs/screenshots/tablet-overtime.jpg)

*Staff-triggered overtime reminder in Greenburgh's tablet customization. The message and return-key instructions are institution-specific.*

### Remote Tablet Messaging

Authorized staff can send generic operational messages directly from the dashboard to an individual room's tablet.

This allows communication with patrons while they are using a reserved space.

Example messages include:

- Please visit the Information Desk.
- Please keep your voices down and be mindful of others.
- Your reservation has ended. Please gather your belongings.
- Please return the room key to the service desk.
- The library will be closing shortly.

Libraries can configure their own message presets according to their policies, terminology, and service desk procedures.

Messages appear on the tablet using a dedicated visual notification with an acknowledgment button.

When audio is enabled, an audible notification can also draw attention to the message.

Staff can monitor the available message delivery and acknowledgment statuses from the dashboard.

An acknowledgment indicates that an acknowledgment request was successfully submitted. It does not verify the identity of the individual who acknowledged the message.

Only generic operational messages should be sent to tablets.

Do not send patron names, library card numbers, disciplinary details, or other confidential information.

![Staff tablet messaging dialog showing a preset message, recipient, notification preferences, and simulated acknowledgment status](docs/screenshots/staff-tablet-messaging.jpg)

*Staff interface: select a room, compose a message, set its expiration, and monitor delivery or acknowledgment.*

![Patron-facing tablet overlay displaying a message from library staff and an Acknowledge button](docs/screenshots/tablet-message.jpg)

*Patron interface: Greenburgh's customized tablet displays a generic staff message and an acknowledgment button.*

### How Tablet Communication Works

Each configured space is assigned an individual polling token.

The tablet periodically checks the institution's hosted dashboard for pending messages and chimes.

The default polling interval is three seconds.

When an authorized staff member sends a message or triggers a chime:

1. The dashboard queues the notification for the selected space.
2. The corresponding tablet checks for pending notifications.
3. The tablet retrieves the notification associated with its configured space.
4. The tablet displays the notification and plays audio when enabled.
5. Applicable delivery or acknowledgment information is returned to the dashboard.

```mermaid
sequenceDiagram
    participant S as Library Staff
    participant D as Staff Dashboard
    participant T as In-Room Tablet
    participant P as Patron

    S->>D: Send message to selected space
    D->>D: Queue notification
    T->>D: Poll for pending notifications
    D-->>T: Return queued message
    T->>P: Display message and optional sound
    T->>D: Submit displayed receipt
    P->>T: Select Acknowledge
    T->>D: Submit acknowledgment
    D-->>S: Update message status
```

Tablet polling credentials are separate from staff authentication and do not grant access to reservation records or incident reporting APIs.

Because tablet customization code is visible to browsers loading the page, polling tokens are not equivalent to secure device authentication.

Remote features must only be enabled on institutionally approved, controlled tablet environments.

### Closing Reminders

Libraries can configure different closing schedules for each day of the week.

For example, a library may stop accepting study room reservations before the building's scheduled closing time.

The tablet can display customized closing reminders that communicate these operational requirements to patrons.

Closing reminders are optional and configurable independently of staff-triggered messages and overtime chimes.

![Greenburgh tablet showing its final reservation ending at 8 PM, the second-floor closing at 8:15 PM, and library closing at 8:30 PM](docs/screenshots/tablet-closing-reminder.jpg)

*Greenburgh's customized end-of-day reminder illustrates how room, floor, and building closing times can be communicated. The generalized installation wizard supports configurable end times and notice text.*

### Tablet Display Customization

The tablet extension supports:

- Custom display titles.
- Configurable warning intervals.
- Custom overtime reminders.
- Custom staff message titles.
- Optional institutional branding images.
- Optional replacement of the native QR code with a branding image.
- Weekly closing schedules.
- Optional hiding of native LibCal check-in and check-out controls.
- Optional soft refresh behavior.
- Audible and visual reservation reminders.

Libraries that require patrons to check in and out at a staffed service desk may choose to hide the native tablet controls.

Libraries that permit self-service check-in and check-out may leave the native LibCal controls visible.

### Tablet Requirements

- A tablet or browser-capable display assigned to a LibCal space.
- Access to the LibCal tablet customization settings.
- A network connection to LibCal and the hosted dashboard.
- A compatible web browser.
- Audio playback enabled on the device if audible alerts are desired.
- An institutionally approved tablet environment.

Some browsers require an initial tap or interaction to enable audio playback.

Older tablets and Safari versions may have additional limitations.

The tablet integration was originally developed for Greenburgh Public Library's study pod tablets, including older iPad devices. Compatibility with every device and browser is not guaranteed.

The generalized integration must be tested on the actual hardware used by the institution before production deployment.

### Tablet Operational Limitations

Remote messages and chimes are temporary and are not stored in a persistent database.

Service restarts, redeployments, and scaling can clear queued notifications and in-memory message history.

Following a service restart, staff may need to successfully refresh the dashboard before remote tablet notifications become available.

The tablet integration is intended for routine operational communication. It is not an emergency notification system and must not replace established emergency procedures.

See the [LibCal tablet installation guide](integrations/libcal-tablet/README.md) for additional configuration instructions.

## Optional Incident Reporting

The incident reporting integration allows authorized staff to document issues involving reservable spaces without leaving the dashboard.

Reports can be associated with a specific LibCal reservation or submitted as a general incident when no reservation is relevant.

### Example Incident Categories

- Overstayed reservation.
- Reservation policy violation.
- Disruptive behavior.
- Items of value left behind.
- Equipment damage.
- Other incidents requiring documentation.

Libraries can customize incident categories and available actions taken through the installation wizard.

### Example Actions Taken

- Verbal reminder given.
- Written warning issued.
- Staff intervention required.
- Referred to supervisor.
- No action taken.
- Other or follow-up required.

### Reservation-Linked Incident Reports

When documenting an incident associated with a reservation, the dashboard can associate the report with relevant reservation information.

Depending on institutional privacy settings, reports may include:

- Space name.
- Reservation date and time.
- Booking reference.
- Patron name.
- Library card number.
- Incident category.
- Incident date and time.
- Incident description.
- Action taken.
- Additional notes.
- Reporting staff member.

Patron information should only be included when institutionally approved and necessary for the reporting purpose.

![Reservation-linked incident reporting form populated with a fictional booking, incident description, and action taken](docs/screenshots/reservation-incident.jpg)

*Reservation-linked reporting example using a fictional booking and masked example library card number.*

### General Incident Reports

Staff can also document an incident without linking it to a reservation.

This is useful for situations such as equipment damage or lost property discovered when a space is unoccupied.

Staff select the relevant space and provide the incident details.

The authenticated staff member's identity is associated with the report.

![General incident reporting form for an example room with no linked booking](docs/screenshots/general-incident.jpg)

*General incident reporting example without an associated reservation.*

### How Incident Reports Are Delivered

Incident reporting uses a separate Google Apps Script web application configured and controlled by the institution.

When an authorized staff member submits an incident report:

1. The dashboard validates the submitted report.
2. The dashboard signs the report using a shared secret.
3. The report is transmitted to the configured Google Apps Script web application.
4. Apps Script verifies the signed request and authorized recipient configuration.
5. The report is delivered by email to the designated recipients.
6. The dashboard receives the result of the submission.

```mermaid
flowchart LR
    A["Staff submits report"] --> B["Dashboard validates and signs report"]
    B --> C["Google Apps Script"]
    C --> D["Signature and recipient verification"]
    D --> E["Incident email"]
    E --> F["Authorized recipients"]
```

Each institution configures its own sender account, email recipients, incident categories, and privacy settings.

The mailer is designed for email delivery rather than centralized incident storage.

This application does not maintain a central incident reporting database.

<details>
<summary>View a sample incident report email</summary>

![Sample reservation-linked incident email showing a fictional reference, room, incident description, and action taken](docs/screenshots/incident-email.jpg)

*Generated by the actual mailer in a test environment; no email was sent. Patron fields depend on the library's privacy settings.*

</details>

### Incident Reporting Requirements

- An institutionally approved Google account or Google Workspace sender account.
- Permission to create and deploy a Google Apps Script web application.
- Permission to send email through Google Apps Script.
- Authorized institutional email recipients.
- Matching shared-secret configuration between the dashboard and mailer.

Google Apps Script email delivery is subject to provider quotas and institutional policies.

If the organization's Google Workspace policies do not permit the required web application deployment, incident reporting should remain disabled.

Incident emails may contain sensitive information. Institutions are responsible for establishing appropriate email access, retention, confidentiality, and reporting procedures.

See the [Google Apps Script incident mailer guide](integrations/google-apps-script/README.md).

## Feature Configuration

Tablet customization, remote chimes, remote messaging, and incident reporting are optional.

Libraries can enable the features most appropriate for their operational needs.

| Feature | Required? |
| --- | --- |
| LibCal reservation monitoring | Yes |
| Google Workspace staff authentication | Yes |
| Staff check-in and check-out | Optional |
| Overtime indicators | Optional |
| Customized tablet displays | Optional |
| Remote overtime chimes | Optional |
| Remote tablet messaging | Optional |
| Incident reporting | Optional |
| LibCal iframe embedding | Optional |
| Patron information display | Configurable |

Optional server routes and their associated dashboard controls remain disabled until explicitly enabled.

## Deployment Options

| Deployment Method | Status |
| --- | --- |
| Render — Free Web Service | Available (beta) |
| Render — Paid Web Service | Available (beta) |
| On-premises / self-hosted | Planned |

The recommended installation method is the guided offline installation wizard combined with the included Render Blueprint.

An on-premises deployment package is planned for institutions that prefer to operate the application on their own infrastructure.

## Prerequisites

Before installing the dashboard, you will need:

- An active Springshare LibCal Spaces installation.
- Approved access to the LibCal API.
- LibCal API client ID and client secret.
- LibCal location ID.
- LibCal category ID.
- An institutional Google Workspace domain.
- Authorized access to Google Cloud for OAuth configuration.
- A Render account.
- Access to an authorized copy of this GitHub repository.

If using tablet customization, you will also need access to the relevant LibCal tablet configuration settings.

If using incident reporting, you will also need access to Google Apps Script and an approved organizational sender account.

## Quick Start: Guided Installation

### Step 1 — Download the Installation Wizard

Download or clone this repository, extract the files, and double-click
`setup/index.html` to open the installer in a modern browser.

- [View the installation wizard](setup/index.html)
- [Download repository ZIP](https://github.com/justinlib114/libcal-spaces-dashboard/archive/refs/heads/main.zip)
- [View releases](https://github.com/justinlib114/libcal-spaces-dashboard/releases)

The installation wizard is a standalone local HTML file.

GitHub's file viewer displays its source code, so download and open the file locally instead.

No additional server or setup service is required to run the installation wizard.

### Step 2 — Configure Your Library

Follow the five-step installation wizard.

#### 1. Library

Enter your library's:

- Library name.
- Time zone.
- Singular and plural space labels.
- LibCal base URL.
- LibCal location ID.
- LibCal category ID.
- LibCal API credentials.
- Planned Render dashboard URL.

#### 2. Staff Sign-In

Configure Google Workspace authentication, including:

- Google OAuth client ID.
- Google OAuth client secret.
- Institutional Google Workspace domain.
- Authorized staff email addresses.
- Authorized OAuth redirect URI.

Only explicitly authorized staff with the matching verified Google Workspace domain can access the dashboard.

#### 3. Features

Select the features you want to enable, including:

- Staff check-in and check-out.
- Overtime indicators.
- LibCal embedding.
- Customized tablet displays.
- Overtime chimes.
- Tablet messaging.
- Incident reporting.
- Patron information display settings.

![Offline installation wizard with optional tablet customization, overtime chimes, messaging, incident reporting and privacy preferences](docs/screenshots/installation-wizard.jpg)

*The feature selection screen enables libraries to decide which integrations to configure. Optional features can be left disabled.*

<details>
<summary>View optional tablet and incident mailer configuration</summary>

![Wizard tablet configuration with example item IDs, message presets, and warning intervals](docs/screenshots/installer-tablets.jpg)

![Wizard incident mailer configuration with example recipients, categories, and masked shared secret](docs/screenshots/installer-mailer.jpg)

*The wizard generates tablet customization and Apps Script settings from separate, institution-specific inputs.*

</details>

#### 4. Integrations

Configure any selected optional integrations.

For tablet integration, the wizard can:

- Configure individual LibCal item IDs.
- Generate individual tablet tokens.
- Configure message presets.
- Configure warning intervals.
- Configure closing reminders.
- Configure branding and display preferences.
- Generate ready-to-paste tablet customization code.

For incident reporting, the wizard can:

- Configure authorized email recipients.
- Configure incident categories.
- Configure actions taken.
- Configure optional patron fields.
- Generate the shared incident mailer secret.
- Provide the Google Apps Script source.
- Generate required Apps Script properties.
- Accept the deployed Apps Script web application URL.

#### 5. Deploy

Review your completed configuration.

The wizard generates a private deployment configuration that contains the selected features and required application settings.

Copy the generated `SETUP_CONFIG_JSON` value and save a complete setup backup.

Optional integrations can be configured before initial deployment.

You may also deploy the core dashboard without optional integrations and enable them later.

### Step 3 — Deploy to Render

Complete the installation wizard before selecting the deployment button.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/justinlib114/libcal-spaces-dashboard)

The included `render.yaml` Blueprint configures a single Node.js web service using Render's Free plan.

1. Sign in to your Render account.
2. Review the proposed Blueprint configuration.
3. Confirm that the instance type is **Free**.
4. Paste the wizard-generated `SETUP_CONFIG_JSON` value when prompted.
5. Approve the deployment.

Render automatically generates a separate `SESSION_SECRET`.

There is no need to manually enter each individual application environment variable when using the guided installation method.

<details>
<summary>View the final deployment and complete setup backup screen</summary>

![Wizard deployment summary showing enabled integrations, private Render configuration, and complete setup backup controls](docs/screenshots/installer-deployment.jpg)

*The final wizard step provides the deployment bundle and a separate complete setup backup. Credentials are not displayed.*

</details>

Render must have access to the selected GitHub repository. If you deploy from a private copy, grant the appropriate Render GitHub integration permissions.

Review Render's current pricing, usage limits, and free instance restrictions before approving deployment.

Free instances may experience idle shutdowns and cold starts. Continuous tablet polling may consume the workspace's available free instance hours.

### Step 4 — Verify Your Deployment

After Render finishes deploying:

1. Confirm the actual Render service URL.
2. Register the matching Google OAuth redirect URI:

   ```
   https://your-service.onrender.com/auth/google/callback
   ```

3. Open the dashboard and sign in using an authorized staff account.
4. Refresh the dashboard.
5. Review Diagnostics.
6. Verify space availability and reservation information.
7. Test staff check-in and check-out using synthetic reservations.
8. Test selected tablet integrations.
9. Submit synthetic incident reports if incident reporting is enabled.

If Render assigns a different hostname than the one entered in the wizard, update the Google OAuth redirect URI and regenerate the tablet customization using the same wizard configuration without rotating its credentials.

Use synthetic reservations and test incident reports before connecting real patron records or enabling production write actions.

<details>
<summary>View example installation diagnostics</summary>

![Authenticated diagnostics showing the application version, library time zone, discovered rooms, configured tablets and enabled features](docs/screenshots/diagnostics.jpg)

*Installation diagnostics help staff verify the deployed configuration.*

</details>

Follow the [pilot acceptance checklist](docs/pilot-checklist.md) before using the application in a production library environment.

## Installation Wizard

The installation wizard runs entirely locally in your browser without a database or external setup service.

It does not create Google, LibCal, or Apps Script resources for you. These require institutional account access and authorization.

### Configuration Management

The wizard supports:

- Creating a new library installation.
- Importing an existing `SETUP_CONFIG_JSON`.
- Saving and restoring complete installation backups.
- Restoring tablet display preferences from previously generated tablet HTML.
- Modifying features without regenerating existing credentials.
- Preserving tablet tokens and incident mailer secrets.
- Intentionally rotating individual integration credentials.
- Exporting a private Render configuration.
- Exporting a private `.env` file for a new manually configured service.

### Configuration File Types

| Configuration Type | Purpose |
| --- | --- |
| `SETUP_CONFIG_JSON` | Application configuration value used in Render |
| Complete setup backup | Restores installation wizard settings, preferences, and integration credentials |
| Private `.env` export | Alternative configuration for a new manually configured deployment |
| Generated tablet HTML | Customized LibCal tablet integration |
| Apps Script properties | Configuration for the separate incident mailer |

The complete setup backup is not a replacement for the Render environment configuration.

Keep the wizard open until you save a complete setup backup on the final screen.

Closing or refreshing the installation wizard clears its current unsaved configuration. It does not stop or otherwise affect an existing deployed dashboard.

Complete setup backups contain sensitive credentials and are not encrypted.

Store them securely and never commit them to GitHub.

## Edit an Existing Setup

You do not need to create a new Render service to modify an existing installation.

1. Open `setup/index.html` locally.
2. Import your previously saved complete setup backup or Render configuration (`SETUP_CONFIG_JSON`).
3. Review and modify the desired settings.
4. Save an updated complete setup backup.
5. Copy the updated `SETUP_CONFIG_JSON` value.
6. Replace the existing value in your Render service's Environment settings.
7. Save the changes and redeploy the existing service.

The editor retains existing tablet tokens and the incident mailer secret.

A beta.2 Render JSON does not contain tablet display preferences or the automatically assigned Render hostname.

Enter the actual URL and, if available, restore preferences from previously generated tablet HTML.

Retain the existing Render `SESSION_SECRET`.

Rotate individual integration credentials only deliberately and coordinate the matching external configuration.

If you change only local tablet display preferences, you may regenerate and replace the tablet customization without redeploying the Render service.

The complete setup backup is a private editor backup, not a Render environment variable.

For existing services, individual environment variables remain supported and override the corresponding bundled configuration settings.

## Documentation

| Guide | Description |
| --- | --- |
| [Guided Installation](docs/guided-installation.md) | Complete installation wizard instructions |
| [Render Deployment](docs/render-deployment.md) | Cloud deployment and manual setup |
| [Configuration Reference](docs/configuration.md) | Environment variables and application settings |
| [Tablet Integration](integrations/libcal-tablet/README.md) | Tablet displays, chimes, and messaging |
| [Incident Reporting](integrations/google-apps-script/README.md) | Google Apps Script mailer setup |
| [Pilot Checklist](docs/pilot-checklist.md) | Testing and production-readiness requirements |
| [Troubleshooting](docs/troubleshooting.md) | Common installation and operational issues |
| [Changelog](CHANGELOG.md) | Version history and release changes |

## Local Development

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

The application intentionally uses secure cookies and an HTTPS canonical origin, so use a trusted HTTPS reverse proxy for real OAuth testing.

It listens on `PORT` (default 3000).

A fully supported on-premises deployment package and reverse proxy configuration are planned for a future release.

## Privacy and Security

The dashboard is intended for authorized library staff.

Authentication requires both a verified Google Workspace domain and an explicit staff email allowlist.

Libraries can configure whether patron names and library card information are displayed.

Libraries are responsible for reviewing their institutional requirements concerning patron information, confidentiality, data retention, third-party services, and cloud hosting.

Never commit or publicly share:

- LibCal API credentials.
- Google OAuth client secrets.
- Session secrets.
- Incident mailer shared secrets.
- Tablet polling tokens.
- Generated `SETUP_CONFIG_JSON` values.
- Private `.env` files.
- Complete installation backups.
- Personalized tablet customization files.
- Real patron information or sensitive logs.

Tablet messages should contain only generic operational information.

Incident reporting may contain sensitive information and must be configured according to institutional policies.

There is no central patron database or telemetry service.

However, individual deployments, hosting providers, LibCal, and email systems may process or retain information according to their respective configurations and policies.

Read [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

This release does not imply legal compliance or replace institutional privacy, retention, and security review.

## Operational Considerations

The current version uses a single Node.js process with ephemeral queues and counters.

Restarts, redeployments, and scaling invalidate these in-memory records.

Do not enable autoscaling.

The application does not provide persistent tablet-message history or a central incident reporting database.

Free Render instances may experience cold starts, idle shutdowns, and usage limitations.

Continuous tablet polling may affect free instance hour usage.

Institutions should evaluate these restrictions before relying on the application for daily operations.

Google Apps Script email delivery is subject to applicable recipient quotas and provider restrictions.

The dashboard and optional integrations are intended to support everyday library operations rather than replace established institutional procedures or emergency communication systems.

## Upgrades and Maintenance

Use a separate stable deployment branch and test upgrades in an isolated staging instance.

Automatic service deployments are disabled in the included Blueprint.

Review automatic Blueprint synchronization separately.

Before upgrading:

1. Save a complete installation backup.
2. Review the release notes and changelog.
3. Review any new configuration requirements.
4. Test the new release in a staging environment.
5. Coordinate any required tablet or incident mailer updates.
6. Redeploy your existing Render service.
7. Verify core functionality and enabled integrations.

Do not replace existing credentials simply to migrate to a newer version of the installation wizard.

## Roadmap

### Implemented Features

- [x] Configurable LibCal Spaces dashboard
- [x] Google Workspace staff authentication
- [x] Staff check-in and check-out
- [x] Reservation overtime indicators
- [x] Customizable tablet displays
- [x] Automatic reservation reminders
- [x] Remote overtime chimes
- [x] Remote tablet messaging
- [x] Tablet message acknowledgment
- [x] Configurable closing reminders
- [x] Email-based incident reporting
- [x] Render Blueprint deployment
- [x] Offline installation wizard
- [x] Configuration import and export
- [x] Complete installation backups
- [x] Selective credential rotation
- [x] Automated validation tests
- [x] Initial live functional testing at the originating library

### Planned and Pending

- [ ] Expanded end-to-end testing across independent library deployments
- [ ] Expanded tablet and browser compatibility testing
- [ ] External library pilot testing
- [ ] Stable release following beta feedback
- [ ] Supported on-premises deployment

## License

Copyright (c) 2026 Greenburgh Public Library.

The [Library Community License](LICENSE) keeps the dashboard free for
any library using it for its own operations, while reserving commercial
product rights in newly licensed material. New material offered under
these terms is source-available, rather than open source in the formal
licensing sense.

- Public, academic, school, special, private, nonprofit, and for-profit
  libraries may deploy, customize, and operate their own installations
  without paying a software license fee.
- Libraries may hire IT consultants or contractors to install or maintain
  dedicated library-controlled deployments, subject to the license.
- Library-to-library sharing of permitted customizations is welcome
  under the same terms and applicable notices.
- Vendors wishing to integrate newly licensed material into commercial
  software, hosted products, or paid software offerings must obtain
  separate written permission when the copyright holder's authorization
  is required. See [commercial licensing](COMMERCIAL_LICENSING.md).

The current license does not revoke separately granted rights. Preserve
applicable license and attribution notices.

This application is provided as-is, without warranty. Institutions are
responsible for reviewing its suitability, security, privacy, and compliance
with applicable policies before production use.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.

Never include real patron information, institutional credentials, or private installation settings in a GitHub issue or pull request.

## Support

For installation and operational assistance, see the
[troubleshooting guide](docs/troubleshooting.md).

For version changes and development history, see the
[changelog](CHANGELOG.md).

## Acknowledgments

Originally developed at Greenburgh Public Library to improve study pod management, staff workflows, and communication with patrons using reservable library spaces.

This project is intended to make these capabilities configurable and accessible to other institutions using LibCal Spaces.

---

LibCal and Springshare are associated with their respective owners.

This project is an independent integration and is not affiliated with or endorsed by Springshare.
