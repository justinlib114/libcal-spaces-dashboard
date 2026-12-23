# Privacy and data flow

This is an independent application installed and operated by each library. It
does not send information to a central Greenburgh system, analytics endpoint or
central database. No legal compliance certification is claimed.

| Flow | Information |
| --- | --- |
| LibCal to server | Space IDs/names, booking ID/time/status/check-in code, names and available card fields; the booking API requests form answers for compatible deployments. |
| Server to authenticated staff browser | Space list, relevant current/next/last reservation timing and status, booking IDs, check-in-code availability boolean, optional names and optional card display. No actual check-in code or patron email. |
| Google OAuth | Staff identity (subject, email), login challenge, timestamps; signed secure session cookie contains minimal staff identity, not OAuth access/refresh tokens. Signed cookies are not encrypted. |
| Render/server logs | Operational events, staff identities, space/booking IDs and action timestamps/ranges; patron names excluded unless explicitly enabled; no intended card numbers, check-in codes, message body or incident description. |
| Tablet poll | Chime alerts and active generic messages, receipt token and expiry; no booking data or patron identifiers. Per-space polling credentials are browser-visible when included in tablet customization. |
| Email integration (optional) | Authorized recipients, organization, reference, reported-by identity, incident description/actions, reservation IDs and times when linked, optional names/cards. Stored/transmitted by the email provider and recipients, not an app database. |

Booking information is processed during reads; staff browsers retain the current
table in memory until refreshed/navigated away. Application responses use no-store.
Daily chime/message history and active queues are transient single-process
memory state. Message text is cleared on acknowledgment, expiry or replacement.
Host logs and institutional emails may have independent retention or backups.
Failed API responses are sanitized before returning to the browser.

The default public package hides card numbers, omits them and patron names from
incident emails, and does not place patron names in reservation action logs.
Patron names in the staff table are enabled by default and can be disabled.
Free-text reports and tablet messages can still contain voluntarily entered
sensitive data; limit access and instruct staff not to send such data to public
displays. A remote acknowledgment is not a verified patron identity.

Before use, review hosting/vendor agreements, API access, institutional records
retention and confidentiality rules, email access, and applicable local law.
Determine whether you may use Render and Google to process reservation information.
Only enable the features necessary for approved operations. Remove staff access
promptly when employment or duties change. Limit access to host logs and mailboxes.

The offline setup wizard does not send entries to a setup service, store them in
browser web storage, or automatically publish to Render, LibCal or Google. User
copy/download actions create sensitive artifacts; store them in approved private
locations, never in the repository. The wizard is for installation configuration,
not for patron records.

Complete editor backups preserve prior or inactive integration credentials as well
as display settings. These private, unencrypted files should be accessible only
to installation administrators and must not be committed to Git.
