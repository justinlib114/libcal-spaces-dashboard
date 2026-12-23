# Optional LibCal tablet extension

**New installation:** the [offline wizard](../../docs/guided-installation.md)
generates the ready-to-paste configuration, credentials and matching Render settings
before the initial deployment. The manual setup below remains supported.

The complete, pasteable customization is [tablet-customization.html](tablet-customization.html).
It retains the existing Safari audio unlock, alert priority, visual alerts, message
acknowledgment and optional soft refresh mechanisms. Internal names are generalized.

## Important: test in a non-production space

The original behavior was developed for Greenburgh's LibCal displays and older
iPads. LibCal markup and browser behavior can vary. A real old iPad and real LibCal
tablet UI have not yet been tested against this generalized version.

## Setup

1. Confirm the tablet page and customization are accessible only to the intended
   audience; browser code is visible to anyone who can load the customized page.
   If this cannot be controlled, leave remote features disabled. **Never put the
   LibCal client secret, Google secret, session secret or incident secret into a tablet.**
2. Open your dashboard; refresh to discover space IDs. Find a tablet's ID through
   its LibCal space settings or URL.
3. Generate one unique 64-character hexadecimal token per space:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
4. Set TABLET_TOKENS_JSON in the Render environment to a JSON object mapping those
   space IDs to tokens. Enable ENABLE_OVERTIME_CHIMES and/or ENABLE_TABLET_MESSAGING,
   then redeploy. If tablet pages use another HTTPS origin, set LIBCAL_TABLET_ORIGIN.
5. Open the supplied customization in a text editor. Edit only the configuration
   block near the top: dashboardUrl (your canonical HTTPS address) and tabletToken
   for this specific tablet. If LibCal only supports a shared customization, use
   tabletTokens instead; every listed token is visible on shared pages, so evaluate
   this exposure carefully and don't enable on untrusted/public pages.
6. Make a backup of the current customization. Paste the full edited HTML into
   your LibCal tablet customization area, per your institution's configuration.
   Do not commit the edited file with tokens to Git.
7. Open the test tablet, tap the audio activation control, verify time zone and
   displayed booking times, and refresh the staff dashboard once (initial discovery).
8. Send a general, non-sensitive test message and verify displayed/acknowledged
   statuses. Test a chime if enabled. Test automatic 10/5/2 minute warnings and
   make sure native controls work if you leave them visible.

## Configurable tablet behavior

- hideNativeControls: default false; true hides LibCal's native check-in/out UI.
- softRefreshEnabled: default false; preserves normal LibCal page behavior. If enabled,
  test that the replaced display sections and native controls work; the old Greenburgh
  setup uses this with native check-in/out controls hidden. softRefreshMs defaults 15000.
- warningMinutes: defaults [10,5,2]; set [] to disable automatic warnings.
- customImageUrl/customImageAlt: optional HTTPS branding image. Empty preserves QR codes.
- closingSchedule: optional keyed by numeric weekday (0 Sunday ... 6 Saturday).
  For example, `1: {end: "20:00", notice: "The building closes at 8:30 PM."}`.
  Add a rule for each relevant weekday with the last reservation ending time.
- closingReminder: customizable plain-text instructions.
- overtimeMessage/messageTitle/displayTitle: generic customizable plain text.
- alertPollMs: default/minimum 3000 ms; alertDisplayMs: default 20000 ms.
- All tablet times rely on accurate device time and local time zone.

## Behavior and limitations

Messages and chimes are transient. A service restart loses queued messages and send
history. Acknowledgment means a receipt was submitted using a polling credential
and one-time message token; it is neither proof of a specific person nor proof of
an uncompromised physical device. Tokens can be copied from a tablet page and must
be rotated if exposed. Never send names, card numbers, sensitive personal details,
or disciplinary information to tablets. If you suspect leakage, disable the remote
feature and rotate the token in both Render and the customization.

After each server restart, staff must refresh successfully before configured tablets
are recognized (the server builds the space registry from the successful LibCal read).
Do not scale beyond one app instance. Generic polling credentials are separate from
the staff authentication and cannot access reservation or incident APIs.
