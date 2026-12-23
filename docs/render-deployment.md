# Render deployment guide (cloud)

This is an independent, single-library deployment. There is no central service.
The included Blueprint uses a paid Starter web service, one Node.js process,
a public health check and automatic service deployments disabled. Confirm current
pricing in your Render account before approving provisioning. Free instances are
suitable only for evaluation: idle shutdown or restarts clear queues and can delay
staff operations.

## Prerequisites

- An authorized copy of the repository in GitHub, accessible to your Render account.
- Springshare LibCal Spaces API access approved by your library.
- A Google Workspace organization and authorized staff; an administrator may need
  to approve the OAuth application.
- A test category or space with synthetic bookings; do not first test in production.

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
Review the single web service and cost, fill each initial environment prompt,
and approve the deployment. Render generates the session signing secret.

The Blueprint runs `npm ci --include=dev && npm test && npm prune --omit=dev` and starts `npm start`. For execution
the application uses Render's automatically assigned `PORT`.
`RENDER_EXTERNAL_URL` supplies the canonical public origin unless you explicitly
set `APP_BASE_URL` to a custom HTTPS domain. Do not add `/dashboard` or a callback
path to the base URL. Avoid proxying from a different origin.

For plain manual Web Service provisioning, use Node runtime, Node 24.x,
build command `npm ci --include=dev && npm test && npm prune --omit=dev`, start command `npm start`,
health check `/ping`, one instance, and all required settings listed in
[configuration](configuration.md). Disable automatic service deploys.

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

## 6. Enable integrations separately

Set optional variables in Render Environment and redeploy. Enable one integration
at a time, after following its guide. Do not add secrets or personalized tablet
configurations to the public Git repository.

- [Tablet extension](../integrations/libcal-tablet/README.md)
- [Incident email](../integrations/google-apps-script/README.md)

## 7. Upgrades and rollback

Use a stable release branch or pinned Git commit for deployments; test in staging.
The Blueprint sets autoDeployTrigger to off. If applicable, also disable automatic
Blueprint synchronization in Render's Blueprint settings. Read release notes for
any new environment variables: Render prompts for sync:false settings at initial
deployment only, so upgrades may need variables added manually. Redeploy the chosen
commit from Render or roll back to the prior tested deploy. Coordinate matching
tablet code and Apps Script versions. In-memory state resets on every deployment.

## Official references

- https://render.com/docs/deploy-to-render
- https://render.com/docs/blueprint-spec
- https://render.com/docs/environment-variables
- https://render.com/docs/health-checks
- https://render.com/docs/free
