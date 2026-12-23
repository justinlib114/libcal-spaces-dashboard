# Troubleshooting

**Service fails to start:** Inspect Render logs for the missing configuration key.
Use .env.example for naming and format. Never copy real secrets into support requests.
Ensure the Node engine is 24.x and the lockfile is included.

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
