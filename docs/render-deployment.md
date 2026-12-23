# Render deployment guide (cloud)

This is an independent, single-library deployment. There is no central service.
The included Blueprint uses a Free web service, one Node.js process,
a public health check and automatic service deployments disabled. Confirm current
pricing and the Free plan in your Render account before approving provisioning.
Free instances are intended for evaluation: idle shutdown or restarts clear queues
and can delay staff operations. Free instance hours are shared across a workspace;
continuous tablet polling may use them quickly. Review bandwidth/build allowances
and spend limits if a payment method is attached.

## Prerequisites

- An authorized copy of the repository in GitHub, accessible to your Render account.
- Springshare LibCal Spaces API access approved by your library.
- A Google Workspace organization and authorized staff; an administrator may need
  to approve the OAuth application.
- A test category or space with synthetic bookings; do not first test in production.

## Recommended: use the offline setup wizard

Open `setup/index.html` locally and follow the [guided installation](guided-installation.md).
It collects the core settings, optional tablet and mailer integrations, and produces
one `SETUP_CONFIG_JSON` value for a new Blueprint. The sections below explain the
underlying account setup and the manual alternative.

## 1. Configure LibCal

Use your LibCal administrator account and the API management interface to create
a client authorized for the space item, booking, booking update and (if enabled)
check-in/checkout endpoints. Consult your site's authenticated API documentation
for the exact scopes and item/location/category IDs.
Record your HTTPS LibCal origin, API client ID/secret, location ID, category ID.
Use as narrow an API client scope as your institution's LibCal configuration allows.

## 2. Prepare Google sign-in

In Google Cloud, create or select an organization-controlled project. Configure
the OAuth consent screen for your organization (Internal when available), then
create an OAuth client of type Web application. Request only institutional identity
(email and OpenID). You will add the exact callback URL after Render provides its
service hostname. Do not use a patron-facing Google project/client.

Record client ID, client secret, Workspace hosted domain, and a comma-separated
list of staff email addresses. Only the configured domain AND listed addresses
pass authentication. Personal Gmail accounts and other domains are not supported.

## 3. Deploy the Blueprint

In your Render dashboard, create a Blueprint from the repository root
(`render.yaml`), or use the repository's Deploy to Render button once published.
Review the single Free web service and cost. Paste the complete private JSON value
from the wizard into the initial `SETUP_CONFIG_JSON` prompt, then approve the deployment.
No individual feature variables are needed for a new wizard-based install. Render
generates the session signing secret separately. If you prefer manual configuration,
create a new Web Service instead and supply the individual variables.

The Blueprint runs `npm ci --include=dev && npm test && npm prune --omit=dev` and starts `npm start`. For execution
the application uses Render's automatically assigned `PORT`.
`RENDER_EXTERNAL_URL` supplies the canonical public origin unless you explicitly
set `APP_BASE_URL` to a custom HTTPS domain. Do not add `/dashboard` or a callback
path to the base URL. Avoid proxying from a different origin.

For plain manual Web Service provisioning, use Node runtime, Node 24.x,
build command `npm ci --include=dev && npm test && npm prune --omit=dev`, start command `npm start`,
health check `/ping`, one instance, the Free instance type, and either import
the wizard's private .env export (where the environment import is available) or
supply the individual variables listed in [configuration](configuration.md).
Disable automatic service deploys. Do not replace an existing session secret with
the one from the manual new-service export.

## 4. Register the exact OAuth redirect URI

Open your newly deployed service in Render, copy its HTTPS address
(e.g. `https://your-service.onrender.com`), then in the Google OAuth client web
application settings add this exact Authorized redirect URI:

`https://your-service.onrender.com/auth/google/callback`

If you set a custom APP_BASE_URL use that exact origin instead.
Do not use the example domain in a real deployment. Sign-in fails until the redirect
URI is registered correctly. The app can respond to /ping before Google login works.

## 5. Validate core functionality

Visit /dashboard and sign in using an allowlisted institutional account.
Refresh; verify current, next and last bookings; Diagnostics reports the number
of spaces discovered on the most recent **successful** refresh. It does not
prove every external integration works. Verify Google denies an unlisted staff
account and signed-out booking APIs return 401. Use the pilot checklist.

If you want read-only testing initially, add ENABLE_CHECK_IN_OUT=false in Render
Environment, save and deploy, then use synthetic bookings to validate.
Enable write actions only once your department authorizes testing.

## 6. Validate selected integrations

The wizard prepares optional integrations before deployment. For an existing or
manually configured service, set optional variables in Render Environment and
redeploy after following the relevant guide. Do not add secrets or personalized
tablet configurations to the public Git repository.

- [Tablet extension](../integrations/libcal-tablet/README.md)
- [Incident email](../integrations/google-apps-script/README.md)

## 7. Upgrades and rollback

Use a stable release branch or pinned Git commit for deployments; test in staging.
The Blueprint sets autoDeployTrigger to off. If applicable, also disable automatic
Blueprint synchronization in Render's Blueprint settings. Read release notes for
any new environment variables: Render prompts for sync:false settings at initial
deployment only, so upgrades may need variables added manually. Redeploy the chosen
commit from Render or roll back to the prior tested deploy. Coordinate matching
tablet code and Apps Script versions. The beta.2 Blueprint changes its initial
prompts for NEW services only; existing individually configured services do not
need to migrate. Explicit environment variables override the corresponding bundle
settings. Do not blindly remove credentials or let automated Blueprint sync change
a working service; follow the [upgrade notes](guided-installation.md#existing-deployments).
In-memory state resets on every deployment.

## Official references

- https://render.com/docs/deploy-to-render
- https://render.com/docs/blueprint-spec
- https://render.com/docs/environment-variables
- https://render.com/docs/health-checks
- https://render.com/docs/free
