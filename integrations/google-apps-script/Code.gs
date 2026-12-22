/**
 * Spaces Dashboard — incident report mailer (email only).
 * Deploy as web app, execute as dedicated organizational sender, access Anyone
 * (only if organizational policy permits). Requests are authenticated by HMAC.
 * Required Script Properties (never in source): POD_INCIDENT_SHARED_SECRET,
 * POD_INCIDENT_ALLOWED_RECIPIENTS (comma-separated), LIBRARY_NAME,
 * ALLOWED_STAFF_DOMAIN. See the integration README.
 * Never log the request body, report data, staff identities or the secret.
 */
function jsonReply_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
function toHex_(bytes) {
  return bytes.map(function(value) { return ('0' + (value & 255).toString(16)).slice(-2); }).join('');
}
function equalHex_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !/^[a-f0-9]{64}$/.test(a) || b.length !== 64) return false;
  var difference = 0;
  for (var i = 0; i < 64; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}
function emailList_(list) {
  if (!Array.isArray(list) || !list.length || list.length > 20) return null;
  var result = [];
  for (var i = 0; i < list.length; i++) {
    if (typeof list[i] !== 'string') return null;
    var email = list[i].trim().toLowerCase();
    if (!/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(email)) return null;
    if (result.indexOf(email) === -1) result.push(email);
  }
  return result.sort();
}
function textField_(value, max, required, singleLine) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) return false;
  return !singleLine || !/[\r\n\u0000-\u001f]/.test(value);
}
function doGet() { return jsonReply_({ok: false, error: 'POST only'}); }
function doPost(e) {
  try {
    var properties = PropertiesService.getScriptProperties();
    var secret = properties.getProperty('POD_INCIDENT_SHARED_SECRET');
    var allowed = emailList_((properties.getProperty('POD_INCIDENT_ALLOWED_RECIPIENTS') || '').split(','));
    var libraryName = properties.getProperty('LIBRARY_NAME') || '';
    var domain = (properties.getProperty('ALLOWED_STAFF_DOMAIN') || '').trim().toLowerCase();
    if (!secret || secret.length < 32 || !allowed || !textField_(libraryName, 120, true, true) ||
        !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) return jsonReply_({ok: false, error: 'Not configured'});
    if (!e || !e.postData || !e.postData.contents || e.postData.contents.length > 30000)
      return jsonReply_({ok: false, error: 'Invalid request'});
    var envelope = JSON.parse(e.postData.contents);
    if (typeof envelope.payload !== 'string' || typeof envelope.signature !== 'string')
      return jsonReply_({ok: false, error: 'Invalid envelope'});
    var expected = toHex_(Utilities.computeHmacSha256Signature(envelope.payload, secret, Utilities.Charset.UTF_8));
    if (!equalHex_(envelope.signature, expected)) return jsonReply_({ok: false, error: 'Unauthorized'});
    var r = JSON.parse(envelope.payload);
    if (!r || !/^[a-zA-Z0-9-]{12,90}$/.test(r.reference || '') ||
        typeof r.issuedAt !== 'number' || !isFinite(r.issuedAt) || Math.abs(Date.now() - r.issuedAt) > 300000 ||
        ['linked', 'general'].indexOf(r.kind) === -1 ||
        r.libraryName !== libraryName ||
        !textField_(r.spaceLabel, 40, true, true) || !textField_(r.timeZone, 100, true, true) ||
        !textField_(r.podName, 250, true, true) || !textField_(r.incidentType, 80, true, true) ||
        !textField_(r.incidentAt, 200, true, true) || !textField_(r.submittedAt, 200, true, true) ||
        !textField_(r.reportedBy, 254, true, true) || !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(r.reportedBy) ||
        r.reportedBy.toLowerCase().split('@').pop() !== domain ||
        !textField_(r.description, 4000, true, false) || !textField_(r.actionType, 80, true, true) ||
        !textField_(r.actionDetails || '', 1500, false, false) ||
        !textField_(r.bookingId || '', 100, false, true) || !textField_(r.patronName || '', 200, false, true) ||
        !textField_(r.libraryCard || '', 100, false, true) || !textField_(r.reservationTime || '', 500, false, true)) {
      return jsonReply_({ok: false, error: 'Invalid report'});
    }
    var recipients = emailList_(r.recipients);
    if (!recipients || recipients.join(',') !== allowed.join(','))
      return jsonReply_({ok: false, error: 'Recipient configuration mismatch'});
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return jsonReply_({ok: false, error: 'Busy, retry'});
    try {
      var cache = CacheService.getScriptCache();
      var cacheKey = 'spacesIncident:' + r.reference;
      if (cache.get(cacheKey) === 'sent') return jsonReply_({ok: true, reference: r.reference, duplicate: true});
      var lines = [
        libraryName.toUpperCase() + ' — SPACE INCIDENT REPORT', '',
        'Reference: ' + r.reference,
        'Report type: ' + (r.kind === 'linked' ? 'Reservation-linked' : 'General'),
        r.spaceLabel + ': ' + r.podName,
        'Incident type: ' + r.incidentType,
        'Incident date/time (' + r.timeZone + '): ' + r.incidentAt,
        'Report submitted (' + r.timeZone + '): ' + r.submittedAt,
        'Reported by: ' + r.reportedBy, '',
        'LIBCAL RESERVATION / PATRON',
        'Booking ID: ' + (r.bookingId || 'Not linked'),
        'Reservation: ' + (r.reservationTime || 'Not linked'),
        'Patron name: ' + (r.patronName || 'Not provided'),
        'Library card number: ' + (r.libraryCard || 'Not provided'), '',
        'INCIDENT DESCRIPTION', r.description, '',
        'ACTION TAKEN', r.actionType, r.actionDetails || '(No additional details)', '',
        'Submitted from the authenticated Spaces Dashboard.'
      ];
      if (MailApp.getRemainingDailyQuota() < recipients.length)
        return jsonReply_({ok: false, error: 'Daily mail quota reached'});
      // Do not include patron, room or sensitive incident details in the subject.
      MailApp.sendEmail({to: recipients.join(','), subject: '[Spaces Dashboard] Incident report ' + r.reference,
        body: lines.join('\n'), name: libraryName + ' Spaces Dashboard', replyTo: r.reportedBy});
      // Best-effort retry protection; cache entries can expire/evict early.
      cache.put(cacheKey, 'sent', 21600);
      return jsonReply_({ok: true, reference: r.reference});
    } finally { lock.releaseLock(); }
  } catch (error) {
    console.error('Incident mailer failed:', error && error.name ? error.name : 'Error');
    return jsonReply_({ok: false, error: 'Email could not be sent'});
  }
}
function authorizeMailService() {
  var quota = MailApp.getRemainingDailyQuota();
  Logger.log('Mail service authorized; recipient quota available: ' + quota);
}
