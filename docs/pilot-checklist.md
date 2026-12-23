# Staging and pilot acceptance checklist

Use synthetic data, separate OAuth credentials and a non-production category.
Keep backups of the existing tablet customization and mailer before changes.

## Guided installation
- [ ] Open the standalone setup page locally; it does not request external assets.
- [ ] Configure only core features and confirm the single JSON prompt deploys.
- [ ] Prepare a separate full-feature test configuration and compare generated
  tablet tokens and mailer properties with the deployment settings.
- [ ] Confirm the actual Render hostname and update OAuth redirect URI and tablet
  customization if necessary, without accidentally rotating credentials.
- [ ] Confirm no generated configuration or secrets enter Git or shared logs.

## Core dashboard
- [ ] Deploy to a separate Render service. Health check returns OK.
- [ ] OAuth succeeds for allowlisted staff and rejects unauthorized staff/domains.
- [ ] Signed-out staff-only APIs do not return patron data.
- [ ] Missing/invalid configuration fails safely.
- [ ] Multiple or renamed rooms appear after a successful refresh.
- [ ] Newly booked, updated, canceled and checked-in/out reservations refresh correctly.
- [ ] Early check-in and overdue indicators match LibCal; stale data is explicitly labeled.
- [ ] Verify library dates around midnight and daylight saving transitions.
- [ ] Validate check-in/out on synthetic reservations and confirm the new server-side
  lookup accepts the local API response and cannot operate on another category.
- [ ] Verify hidden/masked/full card settings using synthetic IDs only.
- [ ] Confirm optional features remain unavailable when disabled.
- [ ] Test embedded mode if required; use standalone mode otherwise.

## Tablets
- [ ] Ensure page access and limited token exposure are acceptable.
- [ ] Configure token for each test tablet; invalid token cannot receive messages.
- [ ] Verify audio unlock, all automatic thresholds, chimes and custom messages.
- [ ] Verify acknowledgment and expiry; replace a message and test priority alerts.
- [ ] Verify reset after restart, staff refresh/discovery and polling recovery.
- [ ] Test on actual devices (including iPad/Safari if required), LibCal markup and
  screen sizes; confirm no unintended overlap.
- [ ] Verify closing schedules, custom image, and native controls/soft refresh choices.

## Mailer
- [ ] Deploy new Apps Script with organization-owned account; authorize MailApp.
- [ ] Match recipient allowlists and shared secret; use authorized test recipients.
- [ ] Test linked and general incident reports and date/time formatting.
- [ ] Verify unauthorized HMAC and unexpected recipients are refused.
- [ ] Verify names/cards omitted by default, email subject has no sensitive details.
- [ ] Confirm email delivery and reference; test repeat reference and failure workflow.
- [ ] Review provider quotas, retention and approved secure email workflow.

## Publication gate
- [ ] Dependency audit and tests pass; review security issues independently.
- [ ] Institutional authorization and licensing are confirmed.
- [ ] Public repository contains no credentials, installation-specific files, patron
  records, logs or unsafe Git history.
- [ ] Confirm documentation and deploy button point to correct repository/branch.
- [ ] Beta pilot with at least one additional institution before a stable release.
