# Optional incident email integration

**New installation:** the [offline wizard](../../docs/guided-installation.md)
generates the ready-to-paste configuration, credentials and matching Render settings
before the initial deployment. The manual setup below remains supported.

This is a separate Google Apps Script Web App. It accepts only HMAC-signed reports,
validates authorized recipients against its own configuration, and emails designated
staff. There is no incident database. Do not activate with real patron information
until institutionally approved.

1. Create a new Apps Script project using an authorized, dedicated organizational
   sender account. Copy the contents of Code.gs into the script. If using the
   provided appsscript.json manifest, enable manifest editing and replace it.
2. Under Project Settings > Script Properties, set:
   - POD_INCIDENT_SHARED_SECRET: long random secret, same value in Render.
   - POD_INCIDENT_ALLOWED_RECIPIENTS: comma-separated emails (1–20), exactly
     matching POD_INCIDENT_RECIPIENTS on Render.
   - LIBRARY_NAME: exactly the organization's LIBRARY_NAME on Render.
   - ALLOWED_STAFF_DOMAIN: same Google Workspace domain as the dashboard.
   Store these values as properties only, never hardcode them.
3. Run authorizeMailService once as the organizational sender and grant the mail
   scope if prompted. Follow organizational approval rules.
4. Deploy > New deployment > Web app. Execute as the dedicated sender account.
   Access must allow the Render server to POST without an interactive Google login
   (usually "Anyone" if organizational policy permits). This endpoint is internet-
   accessible but independently requires a signed HMAC envelope and fresh timestamp.
   If your Google Workspace blocks anonymous web apps, leave this integration disabled.
5. Copy the deployed /exec URL into Render as POD_INCIDENT_SCRIPT_URL. Set
   POD_INCIDENT_SHARED_SECRET, POD_INCIDENT_RECIPIENTS and ENABLE_INCIDENT_REPORTING=true.
   Redeploy. Google OAuth used for staff sign-in is separate from the mailer.
6. Start with synthetic incident reports and authorized test recipients. Confirm email
   delivery, sender identity, subject/body, time zone and retry behavior.
   Do not put real sensitive data in test messages.

Reports are signed with HMAC SHA-256, expire after a five-minute timestamp window,
and are serialized through a script lock. A reference is cached for up to six hours
after a successful send, but Apps Script cache can evict entries early, and a crash
between sending and caching could allow a duplicate. This is best-effort duplicate
protection, not reliable exactly-once delivery. On ambiguous delivery, check the
reference at the receiving mailbox before retrying.

Email bodies can contain sensitive free text or optional patron fields, so apply
approved retention, access restriction and secure email handling. The subject
contains the reference only, not patron or incident category details. Email
providers may retain copies; review their policy and quotas. To disable the
integration, turn off ENABLE_INCIDENT_REPORTING and undeploy the Apps Script if
no longer needed. Rotate HMAC secrets on both sides as part of an approved change.

Official documentation: https://developers.google.com/apps-script/guides/web
