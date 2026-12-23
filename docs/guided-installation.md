# Guided cloud installation (beta.3 and later)

The installation wizard replaces most hand-edited variables and integration code
with one guided process. It generates configuration for an independent library
installation; it is not a hosted service and doesn't create external accounts.

## Before starting

- Get your library's approval to use LibCal APIs, Google Workspace and cloud
  hosting. Have a test category or isolated space available.
- Create or identify the LibCal API client, location and category IDs.
- Choose a planned Render service name. Google requires the exact final provider
  hostname or custom domain for the OAuth callback; Render can assign a different
  hostname. Use an authorized organizational Google OAuth Web client.
- Do not connect production tablets to a beta service. Remote features require
  controlled and approved tablet pages because polling tokens are browser-visible.
- For incident reporting, identify a dedicated organizational sender and authorized
  test recipients.

## 1. Open the wizard

Download or clone the repository; extract it, then double-click
`setup/index.html` to open it in a current browser. It is a single offline file;
no Node installation, server, login, or paid service is needed to run it. GitHub
shows HTML as code, so open the downloaded file itself. Do not enter credentials
into an untrusted copy of the installer.

Keep the tab open until you reach the final screen and save a **complete setup
backup**. Entries remain only in page memory; reloading or closing clears the
wizard, not the deployed service. Reopen the saved complete backup later to
restore prior settings and credentials instead of creating new ones.

There are two private JSON formats:
- **Render configuration** (`libcal-setup-config.json`): the version 1 settings
  object used as the value of SETUP_CONFIG_JSON.
- **Complete setup** (`libcal-spaces-complete-setup.json`): the versioned editor
  backup, including local tablet display options, closing notices, form values
  and integration credentials (including inactive ones). Import it into the
  wizard, not Render. Neither JSON includes the existing Render SESSION_SECRET.
  Both are unencrypted and must be protected like passwords.

## 2. Follow the five steps

1. **Library:** location, category, API credentials, time zone, branding labels,
   intended HTTPS dashboard URL. Leave the custom-domain checkbox off for the
   standard Render hostname.
2. **Staff sign-in:** Google OAuth client ID/secret, Workspace domain and exact
   authorized staff emails. Copy the planned callback URL into Google Cloud;
   verify it against Render's final hostname after deployment.
3. **Features:** choose only what you need. Tablet customization can work locally
   without remote chimes or messaging. Card display defaults to hidden, incident
   patron fields and patron names in logs default off.
4. **Integrations:** if selected, configure the tablet displays and create the
   Apps Script mailer, as described below. Skip entirely for a basic installation.
5. **Deploy:** review, copy the single private settings value and save the
   complete private setup backup. All selected server features are already configured.

### Tablets (optional)

- For staff-triggered messages/chimes enter individual space/item IDs. The wizard
  creates independent random tokens for new IDs and preserves saved tokens for
  existing IDs. The tablet origin defaults to
  the LibCal base URL; override only if it is genuinely different.
- Configure generic message presets, automatic warning intervals, optional
  branding, native controls, refresh, and the final reservation end/closing
  notice for each applicable weekday. Clear message presets to offer no preset messages.
- Click Prepare tablet code. Choose an individual space and copy the full HTML
  to an isolated LibCal tablet customization or download it. Individual output
  exposes only that space's polling token. A shared customization is available
  if your platform does not support separate configurations; it includes all
  selected polling tokens, so use only with controlled pages.
- The generated code has the same generalized tablet behavior as beta.1.
  It must still be tested on your actual devices. Local-only code does not
  include remote tokens or a dashboard URL.
- If the final Render hostname changes, return to the Library step and update
  the planned dashboard URL in the same open wizard, work through to Integrations,
  generate the corrected tablet code, and replace the old test customization.
  The credentials remain the same; there is no additional Render environment
  change for a standard Render hostname.

### Incident email (optional)

- In the Integrations step, select your approved recipient addresses and incident
  categories. Create a new Apps Script project using the dedicated organizational
  sender account. Copy the generic Code.gs from the wizard; optionally download
  the restricted-scope manifest.
- Click Generate script properties and copy the four values into **Project
  Settings → Script Properties**. Do not hardcode the generated secret in Code.gs.
- Run `authorizeMailService`, approve mail permission and deploy as a web app
  executing as the sender. Render must be allowed to POST without an interactive
  Google sign-in (typically Anyone, if permitted). The signed HMAC envelope and
  independent recipient list authenticate each report. If institutional policy does
  not permit this web app, deselect incident reporting.
- Paste the **/exec** URL into the wizard; it validates the format and uses the
  same generated secret and recipient list in the final deployment settings.
- If you change the library name, domain or recipients after preparing properties,
  update the Apps Script properties to match before deploying. If you closed the
  tab, import the saved complete setup or deployment JSON to recover the existing
  secret. If you never saved it and never deployed, the Apps Script property
  must match a newly generated secret.

## 3. Deploy with one value

Create a new Render Blueprint using the authorized GitHub repository and its root
`render.yaml`. Confirm a single **Free** web service. The only application
configuration prompt is `SETUP_CONFIG_JSON`. Click Copy SETUP_CONFIG_JSON in the
wizard and paste the value, without extra quotes. The Blueprint independently
generates `SESSION_SECRET`.

If you create a regular **new** Web Service instead, use a fresh setup and download the wizard's private
.env and use Render's environment-variable import if available (or set
SETUP_CONFIG_JSON and SESSION_SECRET individually); use the build/start/health
settings in [render-deployment.md](render-deployment.md). The .env includes a
separate random session secret for this manual method.

Save the complete setup, private Render JSON and personalized tablet code in an approved secure
location if you need to retain the deployment settings. Do not publish them to Git,
share screenshots of secrets or use online JSON editors. Delete unnecessary copies
and clear the clipboard when finished. The JSON is not encrypted.

After deployment verify the actual URL in Render and register its exact OAuth
redirect URI. Sign in, refresh the dashboard and run the [pilot checklist](pilot-checklist.md).
The wizard validates the format of settings, not the validity of live credentials,
institutional permissions, external mail delivery or real tablet behavior.

## Existing deployments: restore and edit

1. Open the offline installer. On the first page, under **Already have a
   configuration?**, choose your saved complete setup file or the beta.2
   `libcal-setup-config.json`. Alternatively, expand **Or paste SETUP_CONFIG_JSON**
   and paste only the value from Render, then click Import configuration.
2. A complete backup restores all editor fields and saved credentials. For an
   older Render JSON, enter your existing service's HTTPS URL if blank and
   re-confirm remote tablet approval if applicable. If the saved setup has never
   been deployed, check **This setup has not been deployed yet** for new Blueprint instructions.
3. Older Render JSON lacks tablet display preferences (including local-only
   selection), warning intervals, branding and weekly schedules. If you saved
   the wizard-generated beta.2 tablet HTML, choose it under **Restore tablet
   preferences from HTML**. The editor parses its JSON configuration as text,
   never executes it, and requires token and URL consistency. Either individual
   or shared generated code is accepted, including local-only customizations.
   If the file is unavailable, keep the installed tablet code unchanged or
   review the preferences manually before preparing replacement code.
4. Review the desired changes. Existing tokens and incident credentials are
   retained. A complete editor backup also remembers disabled integrations and
   previously removed tablet IDs so they can be re-enabled without rotating.
5. On the final screen click **Save complete setup** for future editing, then
   **Copy SETUP_CONFIG_JSON** for Render if you changed server settings.
   Do not paste the complete editor backup into Render.
6. For an existing deployment, edit the existing service's SETUP_CONFIG_JSON,
   keep its SESSION_SECRET, and redeploy after coordinating any external changes.
   If you changed only display preferences, replace the appropriate generated
   tablet customization rather than redeploying Render unnecessarily.

### Credential management

No credential is rotated on import. New tablet IDs generate new tokens when
preparing tablet code or deployment settings. Under Integrations → Manage tablet
credentials choose a space and click Rotate selected token. Under Manage incident
mailer credential click Rotate incident secret. Both require confirmation.

When rotating an individual tablet token, regenerate and install its customized
HTML (or the shared HTML containing all configured tokens) when applying the
new Render value. All other tablet credentials remain unchanged. When rotating
the incident secret, use Generate script properties to copy the new
POD_INCIDENT_SHARED_SECRET into the existing Apps Script project and replace the
Render value in the same change window. A mismatch will temporarily prevent
alerts or email reports. Changing recipients, library name, or Workspace domain
also requires matching Apps Script properties; changing the canonical URL may
require updating OAuth and tablet customization.

LibCal and Google client secrets are managed by their respective providers; edit
the corresponding wizard fields if replacing them. The editor never rotates
SESSION_SECRET. For imported configurations .env generation is intentionally
unavailable so a fresh session secret cannot overwrite a running service.
Clear the clipboard when done and retain the latest complete backup securely.

### Upgrade from older deployments

Beta.3 uses the identical beta.2 server configuration schema and Blueprint.
You can use its standalone editor with a running beta.2 application without an
application redeployment merely to edit the settings. For older separate-variable
configurations keep their values until verifying equivalent bundled settings.
Explicit individual environment variables override corresponding bundle values,
even if empty. Render does not repeat Blueprint initial secret prompts on later
syncs; preserve the separate SESSION_SECRET and avoid automatic changes to
production infrastructure.

Avoid opening another continuously running beta instance in the same workspace
without checking free-hour limits. Use one test instance while validating, and
disconnect test tablet polling when finished.

## Maintainers

`npm run build:setup` produces `setup/index.html` from the source under
`setup/src/`, the actual config parser and both integration templates. Commit
the generated HTML alongside its source; automated tests reject stale output.
No CDN, external scripts or third-party setup service is involved.
