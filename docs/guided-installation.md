# Guided cloud installation (beta.2)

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

Keep the tab open during the entire setup. Its secrets are generated once per
session and retained only in memory. Reloading or closing it generates new
credentials; any previously prepared tablet or mailer would then no longer match.

## 2. Follow the five steps

1. **Library:** location, category, API credentials, time zone, branding labels,
   intended HTTPS dashboard URL. Leave the custom-domain checkbox off for the
   standard Render hostname.
2. **Staff sign-in:** Google OAuth client ID/secret, Workspace domain and exact
   authorized staff emails. Copy the planned callback URL into Google Cloud;
   verify it against Render's final hostname after deployment.
3. **Features:** choose only what you need. Tablet customization can work locally
   without remote chimes or messaging. Card display defaults to hidden, incident
   patron fields default off, and patron names in logs are disabled.
4. **Integrations:** if selected, configure the tablet displays and create the
   Apps Script mailer, as described below. Skip entirely for a basic installation.
5. **Deploy:** review, copy the single private settings value and optionally
   save a private backup. All selected server features are already configured.

### Tablets (optional)

- For staff-triggered messages/chimes enter individual space/item IDs. The wizard
  generates an independent random token for each. The tablet origin defaults to
  the LibCal base URL; override only if it is genuinely different.
- Configure generic message presets, automatic warning intervals, optional
  branding, native controls, refresh, and the final reservation end/closing
  notice for each applicable weekday.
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
  update the Apps Script properties to match before deploying. If you close the
  tab before saving, reconfigure the external integration with the new secrets.

## 3. Deploy with one value

Create a new Render Blueprint using the authorized GitHub repository and its root
`render.yaml`. Confirm a single **Free** web service. The only application
configuration prompt is `SETUP_CONFIG_JSON`. Click Copy SETUP_CONFIG_JSON in the
wizard and paste the value, without extra quotes. The Blueprint independently
generates `SESSION_SECRET`.

If you create a regular **new** Web Service instead, download the wizard's private
.env and use Render's environment-variable import if available (or set
SETUP_CONFIG_JSON and SESSION_SECRET individually); use the build/start/health
settings in [render-deployment.md](render-deployment.md). The .env includes a
separate random session secret for this manual method.

Save the private JSON and personalized tablet code in an approved secure
location if you need to retain the deployment settings. Do not publish them to Git,
share screenshots of secrets or use online JSON editors. Delete unnecessary copies
and clear the clipboard when finished. The JSON is not encrypted.

After deployment verify the actual URL in Render and register its exact OAuth
redirect URI. Sign in, refresh the dashboard and run the [pilot checklist](pilot-checklist.md).
The wizard validates the format of settings, not the validity of live credentials,
institutional permissions, external mail delivery or real tablet behavior.

## Existing deployments

The wizard is designed for **new installations**. Version beta.2 still supports
all separate environment variables used before. To upgrade an existing beta.1
service without migrating configuration:

1. Back up configuration privately and use a test branch/repo. Keep existing
   OAuth, LibCal, session, tablet and mailer credentials unchanged.
2. Review the changed Blueprint (including its Free plan). Disable automated
   Blueprint sync if needed before updating an already-provisioned service. Render
   only prompts for `sync: false` values during initial Blueprint creation.
3. Deploy the updated application code. It works with the existing explicit
   environment variables and no bundle. Verify service startup and existing login.
4. For an existing service that you deliberately want to convert, configure it
   with the private `SETUP_CONFIG_JSON` value; then remove only overlapping
   individual settings after testing their equivalent bundle values. Explicit
   values always override bundled settings, even when empty. Retain the current
   SESSION_SECRET. Do not rotate active tablet/mailer secrets unless intentionally
   coordinating all their external configuration. The wizard generates *new*
   credentials and does not import your current secrets.

Avoid opening another continuously running beta instance in the same workspace
without checking free-hour limits. Use one test instance while validating, and
disconnect test tablet polling when finished.

## Maintainers

`npm run build:setup` produces `setup/index.html` from the source under
`setup/src/`, the actual config parser and both integration templates. Commit
the generated HTML alongside its source; automated tests reject stale output.
No CDN, external scripts or third-party setup service is involved.
