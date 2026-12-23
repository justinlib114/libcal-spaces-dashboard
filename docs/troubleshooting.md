# Troubleshooting

**Service fails to start:** Inspect Render logs for the missing configuration key.
Use .env.example for naming and format. Never copy real secrets into support requests.
Ensure the Node engine is 24.x and the lockfile is included.
For a new wizard deployment, paste the exact single-line `SETUP_CONFIG_JSON` in
Render (without added quotation marks). If existing separate variables are set,
they override their corresponding bundled settings. Redo or adjust configuration
privately; do not paste it into support requests.

**Unable to open installer:** Extract the ZIP, then open `setup/index.html` locally
in a modern browser rather than GitHub's source viewer. The file contains all
its own code. Clipboard access may be blocked by the browser; use the visible
manual copy fallback or download the private file. If an external Apps Script
step is incomplete, keep the wizard open so the generated secret stays unchanged.

**Google redirect_uri_mismatch:** Add the exact canonical HTTPS origin plus
/auth/google/callback to your OAuth Web client. APP_BASE_URL overrides the default
Render hostname. A direct visit to the service URL may not work if you configured
a different custom domain.

**Staff login denied:** Staff email must be explicitly allowlisted and Google must
return the matching verified hosted domain. Change ALLOWED_STAFF_EMAILS, redeploy.
Do not share staff accounts.

**Repeated sign-in in LibCal iframe:** By default framing is disabled. Enable
ALLOW_LIBCAL_EMBED only after approval. Some browsers block third-party cookies
even with embedding enabled; open the dashboard in its own tab.

**No spaces / failed refresh:** Verify LibCal credentials, location/category and
permissions for space items, bookings and updates endpoints. Check Diagnostics
after a successful refresh. The existing reservation table is preserved on
refresh failure, with a stale-data notification.

**Check-in/out rejected:** The action resolves the displayed booking by ID, space
ID and start date within the configured scope. A changed/canceled reservation,
missing API code, or different category can be rejected. Refresh and compare
with LibCal admin. Do not bypass scope checks.

**No tablet send options:** Set both the feature flag and a unique token for the
discovered space. Refresh staff dashboard after a service restart. The dashboard
doesn't send notifications to spaces without tokens.

**Tablet doesn't show message/chime:** Inspect the tablet origin, token, current
space ID and canonical dashboard URL. Confirm real audio has been unlocked by a
tap. Check browser network requests without posting tokens or message contents.
Chimes and messages disappear on service restart or expiry. Older Safari may not
support all required cross-origin browser features; test each device.

**Incident report failed:** Confirm both recipient lists exactly match, the script
properties and Render HMAC secret match, the script is deployed at /exec, and the
organizational sender authorized MailApp. Verify mail quota and delivery mailbox
before retrying the same report reference. If anonymous Apps Script web apps are
disallowed by policy, disable incident reporting.

**New settings applied but behavior unchanged:** Save changes and redeploy in
Render; use matching extension/mailer versions. Clear any local tablet browser
cache only when needed and re-unlock audio. Service restarts clear transient queues.

**Reopening a setup:** Open setup/index.html and select the complete private
backup or paste the deployment JSON. The older deployment JSON does not save
tablet display settings or the automatically assigned Render hostname. Restore
these from matching generated tablet HTML if available, otherwise enter the
hostname and review tablet preferences. The complete setup backup is not a
valid SETUP_CONFIG_JSON value. Keep the existing SESSION_SECRET.

**Tablet or mailer stops responding after configuration change:** Ensure that
both ends use matching credentials. Re-import the latest saved complete backup
or deployed JSON rather than starting over, and rotate only when intentionally
coordinating the external code/properties with the Render deployment.
