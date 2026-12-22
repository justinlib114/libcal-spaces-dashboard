// server.js — Study Pods Dashboard
const express = require("express");
const fetch = require("node-fetch");
const path = require("path");
const cors = require("cors");
if (require.main === module) require("dotenv").config({ quiet: true });

const { loadConfig, publicConfig } = require("./config");
const { localDateTimeToInstant } = require("./time");
const { createSpaceRegistry } = require("./space-registry");
const config = loadConfig();
const registry = createSpaceRegistry(config.tabletTokens);
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
const port = process.env.PORT || 3000;

// Only tablet polling and receipts need cross-origin requests.
app.use((req, res, next) => {
  if (/^\/api\/(pod-alert|tablet-messages\/receipt)\/\d+$/.test(req.path)) {
    return cors({ origin: config.tabletOrigin, methods: ["GET", "POST"],
      allowedHeaders: ["Content-Type", "X-Tablet-Token"], credentials: false })(req, res, next);
  }
  next();
});
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "no-referrer");
  next();
});

// Prevent stale browser caching for this app
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Bound anonymous tablet traffic without storing message content or tokens.
const tabletLimits = new Map();
app.use((req, res, next) => {
  if (!/^\/api\/(pod-alert|tablet-messages\/receipt)\/\d+$/.test(req.path)) return next();
  const now = Date.now();
  const ip = req.ip || "unknown";
  if (tabletLimits.size >= 10000) {
    for (const [key, entry] of tabletLimits) if (entry.until <= now) tabletLimits.delete(key);
    if (tabletLimits.size >= 10000 && !tabletLimits.has(ip))
      return res.status(429).json({ok: false, error: "Too many requests."});
  }
  let entry = tabletLimits.get(ip);
  if (!entry || entry.until <= now) { entry = { count: 0, until: now + 60000 }; tabletLimits.set(ip, entry); }
  if (++entry.count > 6000) return res.status(429).json({ok: false, error: "Too many requests."});
  next();
});
app.use(express.json({ limit: "32kb" }));

// Tablet messaging: only the token-bound receipt route is public.
// Message sending and status use the existing Google staff authentication.
const podMessages = require("./pod-messages")({
  config, registry,
  onMessageSent: ({ eid, id, sentAt }) => recordPodAlertSent(eid, id, sentAt, "message"),
});
podMessages.registerTabletReceipt(app);

// Google Workspace authentication
require("./staff-auth")(app, config);
// Basic per-staff write limit. No permanent identity or patron data storage.
const writeLimits = new Map();
app.use((req, res, next) => {
  if (req.method !== "POST" || !req.session?.user?.email) return next();
  const key = req.session.user.email;
  const now = Date.now();
  for (const [k, v] of writeLimits) if (now >= v.until) writeLimits.delete(k);
  const entry = writeLimits.get(key) || { count: 0, until: now + 60000 };
  if (++entry.count > 60) return res.status(429).json({ok: false, error: "Too many actions. Try again shortly."});
  writeLimits.set(key, entry);
  next();
});
app.get("/client-config.js", (req, res) => {
  // Authenticated non-secret browser configuration only. Never serialize config itself.
  res.type("application/javascript").send("window.dashboardConfig = " +
    JSON.stringify(publicConfig(config)).replace(/</g, "\\u003c") + ";");
});
app.get("/api/diagnostics", (req, res) => res.json({
  ok: true, libraryName: config.libraryName, timeZone: config.timeZone,
  signedInAs: req.session?.user?.email, version: require("./package.json").version,
  discoveredSpaces: registry.all().length, configuredTablets: registry.tablets().length,
  spaceRegistryReady: registry.all().length > 0,
  features: config.features
}));
podMessages.registerStaffRoutes(app);

app.use(express.static(path.join(__dirname, "public")));

const MAX_RANGE_DAYS = 31;

/* ============================
   Manual pod overtime alerts
============================ */
const podAlerts = new Map();
let podAlertSequence = 0;
const POD_ALERT_TTL_MS = 60 * 1000;

// Today's sent chime/message history is shared by all staff dashboards connected to
// this Render process. It is distinct from the 60-second tablet alert queue.
// In-memory records reset if Render restarts or redeploys the service.
const podAlertHistory = new Map();
const LIBRARY_TIME_ZONE = config.timeZone;
function getLibraryDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: LIBRARY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function pruneOldPodAlertHistory(today) {
  for (const [eid, record] of podAlertHistory.entries()) {
    if (record.date !== today) podAlertHistory.delete(eid);
  }
}

// Record only successful queues, not delivery receipts, retries, or acknowledgments.
function recordPodAlertSent(eid, id, createdAt, type) {
  const today = getLibraryDateKey(new Date(createdAt));
  pruneOldPodAlertHistory(today);
  let history = podAlertHistory.get(eid);
  if (!history) {
    history = { date: today, alerts: [] };
    podAlertHistory.set(eid, history);
  }
  history.alerts.push({ id, createdAt, type });
}

// Return only the current Render process's daily history. No external I/O.
// Keep the existing count and sentAt properties; add counts and typed entries.
function buildPodAlertHistoryResponse(today) {
  const pods = {};
  for (const [eid, record] of podAlertHistory.entries()) {
    if (record.date !== today) continue;
    const entries = record.alerts.map(({ createdAt, type }) => ({
      sentAt: createdAt, type,
    })).sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
    const chimeCount = entries.filter((entry) => entry.type === "chime").length;
    const messageCount = entries.filter((entry) => entry.type === "message").length;
    pods[eid] = {
      count: entries.length, chimeCount, messageCount,
      sentAt: entries.map((entry) => entry.sentAt), entries,
    };
  }
  return { ok: true, date: today, timeZone: LIBRARY_TIME_ZONE, pods };
}

/* ============================
   Helpers
============================ */
function toYMD(d) {
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseYMD(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return isNaN(d.getTime()) || toYMD(d) !== String(s) ? null : d;
}

function daysBetweenInclusive(startDate, endDate) {
  const msPerDay = 24 * 60 * 60 * 1000;
  const a = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
  const b = Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
  return Math.floor((b - a) / msPerDay) + 1;
}

function parseIsoSafe(s) {
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function isSameLocalDay(dateValue, ymdString) {
  if (!dateValue || !ymdString) return false;
  const d = new Date(dateValue);
  if (isNaN(d.getTime())) return false;
  return getLibraryDateKey(d) === ymdString;
}

function normalizeCheckInStatus(value) {
  // Distinguish omitted/unrecognized API data from a known empty status.
  if (value === undefined || (value !== null && typeof value !== "string")) return "Status Unknown";
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw || raw === "-" || raw === "none" || raw === "null") return "Not Checked In";
  const v = raw.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (v === "not checked in") return "Not Checked In";
  if (v === "in" || v === "checked in") return "Checked In";
  if (v === "out" || v === "checked out") return "Checked Out";
  return "Status Unknown";
}

function extractPatronName(b) {
  const full = `${b.firstName || ""} ${b.lastName || ""}`.trim();
  if (full) return full;
  if (b.name) return String(b.name).trim();
  if (b.fullName) return String(b.fullName).trim();
  return "";
}

function extractPatronCard(b) {
  if (config.privacy.cardField) {
    const raw = b[config.privacy.cardField];
    return typeof raw === "string" || typeof raw === "number" ? String(raw).trim() : "";
  }
  const directCandidates = [b.account, b.barcode, b.card, b.card_number, b.library_card,
    b.libraryCard, b.patron_barcode, b.patronBarcode];
  for (const val of directCandidates) {
    if ((typeof val === "string" || typeof val === "number") && String(val).trim())
      return String(val).trim();
  }
  // Do not guess a custom form field by its numeric contents.
  return "";
}

function cloneReservation(bk) {
  if (!bk) return null;

  return {
    patron: config.privacy.showNames ? bk.patron || "" : "",
    account: config.privacy.cardMode === "full" ? bk.account || "" :
      config.privacy.cardMode === "masked" && bk.account ? "••••" + bk.account.slice(-4) : "",
    fromDate: bk.fromDate,
    toDate: bk.toDate,
    checkInStatus: bk.checkInStatus || "Status Unknown",
    status: bk.status || "",
    bookId: bk.bookId || "",
    hasCheckInCode: Boolean(bk.checkInCode),
    eid: bk.eid || "",
  };
}

const LIBCAL_TIMEOUT_MS = 12000;

async function getLibCalToken(signal) {
  const tokenUrl = config.libcalApi + "/oauth/token";
  const body = new URLSearchParams({
    client_id: config.libcalClientId,
    client_secret: config.libcalClientSecret,
    grant_type: "client_credentials",
  });

  const resp = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    timeout: LIBCAL_TIMEOUT_MS,
    redirect: "error",
    signal,
  });

  if (!resp.ok) {
    throw Object.assign(new Error(`Token error: HTTP ${resp.status}`), { httpStatus: resp.status });
  }

  const data = await resp.json();
  if (!data.access_token) throw new Error("LibCal returned no access token");
  return data.access_token;
}

async function libCalPost(endpoint, params = {}) {
  const token = await getLibCalToken();
  const url = new URL(`${config.libcalApi}${endpoint}`);

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  const resp = await fetch(url.toString(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    timeout: LIBCAL_TIMEOUT_MS,
    redirect: "error",
  });

  const text = await resp.text();
  let data = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!resp.ok) {
    const error = new Error(
      `${resp.status} ${resp.statusText} - ${
        typeof data === "string" ? data : JSON.stringify(data)
      }`
    );
    error.httpStatus = resp.status;
    throw error;
  }

  return data;
}

// Each refresh performs a fresh, sequential read, as in the November 21 branch.
// No booking snapshots, action overrides, shared pending reads or token cache.
function libCalReadHeaders(token) {
  return { Authorization: `Bearer ${token}`, Accept: "application/json",
    "Cache-Control": "no-cache, no-store", Pragma: "no-cache" };
}

async function readLibCalRows(url, token, label, signal) {
  const response = await fetch(url, { headers: libCalReadHeaders(token), timeout: LIBCAL_TIMEOUT_MS, redirect: "error", signal });
  if (!response.ok) throw Object.assign(new Error(`${label}: HTTP ${response.status}`), { httpStatus: response.status });
  const rows = await response.json();
  if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== "object" || Array.isArray(row))) {
    throw new Error(`Unexpected ${label} response`);
  }
  return rows;
}

async function fetchPodItems(lid, cid, token, signal) {
  const items = [];
  for (let pageIndex = 0; pageIndex <= 20; pageIndex++) {
    const params = new URLSearchParams({ category_id: String(cid), visibility: "admin_only",
      page_size: "100", page_index: String(pageIndex) });
    const rows = await readLibCalRows(`${config.libcalApi}/space/items/${lid}?${params}`, token, "Items", signal);
    if (rows.some(row => !/^\d+$/.test(String(row.id)) || !Number.isSafeInteger(Number(row.id)) || Number(row.id) < 1)) throw new Error("Invalid item ID in LibCal response");
    items.push(...rows);
    if (rows.length < 100) return items;
  }
  throw new Error("Items pagination limit reached");
}

async function fetchBookings({ lid, cid, startDate, rangeDays }, token, signal) {
  const bookings = [];
  for (let page = 1; page <= 20; page++) {
    const params = new URLSearchParams({ lid: String(lid), cid: String(cid), date: toYMD(startDate),
      days: String(rangeDays - 1), limit: "500", page: String(page), include_cancel: "0",
      include_denied: "0", include_tentative: "0", include_remote: "0", check_in_status: "1", form_answers: "1" });
    const rows = await readLibCalRows(`${config.libcalApi}/space/bookings?${params}`, token, "Bookings", signal);
    bookings.push(...rows);
    if (rows.length < 500) return bookings;
  }
  throw new Error("Bookings pagination limit reached");
}

function inReservationRange(b, scope, itemIds) {
  if (!b || !itemIds.has(String(b.eid))) return false;
  const start = parseIsoSafe(b.fromDate);
  const end = parseIsoSafe(b.toDate);
  if (!start || !end || end <= start) return false;
  return getLibraryDateKey(start) <= scope.endKey &&
    getLibraryDateKey(new Date(end.getTime() - 1)) >= scope.startKey;
}

async function getBookingsUpdates(lid, token, signal) {
  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000 + 60 * 1000).toISOString();
  const params = new URLSearchParams({ date: sinceIso, lid: String(lid) });
  return readLibCalRows(`${config.libcalApi}/space/bookings/updates?${params}`, token, "Booking updates", signal);
}

function overlayBookingStatuses(bookings, updates, itemIds) {
  const counts = new Map();
  const byId = new Map();
  for (const b of bookings) {
    if (!b.bookId) continue;
    const id = String(b.bookId);
    counts.set(id, (counts.get(id) || 0) + 1);
  }
  for (const u of updates) {
    if (!u.bookId || !counts.has(String(u.bookId))) continue;
    const id = String(u.bookId);
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(u);
  }
  const stats = { statusChanges: 0, checkInChanges: 0, cancellationsApplied: 0,
    ambiguousMatches: 0, conflictingUpdates: 0, ignoredBlankUpdates: 0 };
  const result = bookings.map(b => {
    if (!b.bookId || !itemIds.has(String(b.eid))) return b;
    const id = String(b.bookId);
    const rows = (byId.get(id) || []).filter(u => {
      if (u.eid != null && String(u.eid).trim()) return String(u.eid) === String(b.eid);
      if (counts.get(id) === 1) return true;
      stats.ambiguousMatches++;
      return false;
    });
    // Match original response-order overlay. No verified update timestamp or
    // order contract is available; never rank lifecycle states artificially.
    // Apply the last usable value of each field, without blank/null overwrites.
    let status = b.status;
    let check = b.check_in_status;
    const seenStatus = new Set(), seenCheck = new Set();
    for (const u of rows) {
      if (typeof u.status === "string" && u.status.trim() && !/^(?:-|none|null)$/i.test(u.status.trim())) {
        status = u.status.trim();
        seenStatus.add(status.toLowerCase());
      } else if (Object.hasOwn(u, "status")) stats.ignoredBlankUpdates++;
      if (typeof u.check_in_status === "string" && u.check_in_status.trim() && !/^(?:-|none|null)$/i.test(u.check_in_status.trim()) && normalizeCheckInStatus(u.check_in_status) !== "Status Unknown") {
        check = u.check_in_status;
        seenCheck.add(normalizeCheckInStatus(check));
      } else if (Object.hasOwn(u, "check_in_status")) stats.ignoredBlankUpdates++;
    }
    if (seenStatus.size > 1 || seenCheck.size > 1) stats.conflictingUpdates++;
    if (String(status || "").toLowerCase() !== String(b.status || "").toLowerCase()) {
      stats.statusChanges++;
      if (/^cancel(?:l)?ed$/i.test(String(status))) stats.cancellationsApplied++;
    }
    if (normalizeCheckInStatus(check) !== normalizeCheckInStatus(b.check_in_status)) stats.checkInChanges++;
    return { ...b, status, check_in_status: check };
  });
  return { bookings: result, stats };
}

async function readFreshReservations(scope, source) {
  const started = Date.now();
  const timings = { source };
  // Bound the entire sequential read, including pagination, below the browser timeout.
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 65_000);
  let stage = "token";
  async function timed(name, fn) {
    stage = name;
    const start = Date.now();
    try { return await fn(); } finally { timings[`${name}Ms`] = Date.now() - start; }
  }
  try {
    const token = await timed("token", () => getLibCalToken(controller.signal));
    const items = await timed("items", () => fetchPodItems(scope.lid, scope.cid, token, controller.signal));
    const bookings = await timed("bookings", () => fetchBookings(scope, token, controller.signal));
    const updateToken = await timed("updatesToken", () => getLibCalToken(controller.signal));
    const updates = await timed("updates", () => getBookingsUpdates(scope.lid, updateToken, controller.signal));
    const processingStart = Date.now();
    const merged = overlayBookingStatuses(bookings, updates, new Set(items.map(it => String(it.id))));
    timings.processingMs = Date.now() - processingStart;
    return { items, bookings: merged.bookings, completedAt: Date.now() };
  } catch (error) {
    // Do not publish an incomplete refresh. The browser keeps its last good
    // table, so an updates outage cannot resurrect a known cancellation.
    console.warn("LIBCAL REFRESH FAILED", { ...timings, stage, totalMs: Date.now() - started,
      httpStatus: error.httpStatus || null, timedOut: controller.signal.aborted || error.type === "request-timeout" || error.type === "body-timeout" });
    throw new Error(`LibCal ${stage} request failed; retry shortly.`);
  } finally {
    clearTimeout(deadline);
  }
}

/* ============================
   Pages
============================ */
app.get("/", (req, res) => res.redirect("/dashboard"));

app.get("/dashboard", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "dashboard.html"));
});

app.get("/ping", (req, res) => res.send("OK"));

/* ============================
   API: pods status for date range
============================ */
app.get("/api/pods-status", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");
    res.set("Surrogate-Control", "no-store");

    const lid = config.locationId;
    const cid = config.categoryId;

    if (!lid || !cid) {
      return res.status(500).json({
        error: "Missing PODS_LOCATION_ID or PODS_CATEGORY_ID in env",
      });
    }

    const today = new Date();
    const defaultStart = getLibraryDateKey(today);
    const defaultEnd = defaultStart;

    const startRaw = req.query.start || defaultStart;
    const endRaw = req.query.end || defaultEnd;

    const startDate = parseYMD(startRaw);
    const endDate = parseYMD(endRaw);

    if (!startDate || !endDate) {
      return res.status(400).json({ error: "Invalid start/end. Use YYYY-MM-DD." });
    }
    if (endDate < startDate) {
      return res.status(400).json({ error: "End date must be on/after start date." });
    }

    const rangeDays = daysBetweenInclusive(startDate, endDate);
    if (rangeDays > MAX_RANGE_DAYS) {
      return res.status(400).json({
        error: `Date range too large. Max is ${MAX_RANGE_DAYS} days.`,
      });
    }

    const scope = { lid, cid, startDate, rangeDays, startKey: toYMD(startDate), endKey: toYMD(endDate) };
    const source = ["manual", "automatic", "action", "initial"].includes(req.query.source) ? req.query.source : "unspecified";
    const fresh = await readFreshReservations(scope, source);
    const { items, bookings } = fresh;
    registry.replace(items);
    for (const eid of podAlerts.keys()) if (!registry.hasTablet(eid)) podAlerts.delete(eid);
    for (const eid of podAlertHistory.keys()) if (!registry.has(eid)) podAlertHistory.delete(eid);

    const now = new Date();
    const todayYmd = getLibraryDateKey(now);

    const byEid = new Map();
    const itemIds = new Set(items.map(it => String(it.id)));

    for (const b of bookings) {
      if (!inReservationRange(b, scope, itemIds)) continue;
      if (String(b.status || "").toLowerCase() !== "confirmed") continue;

      const eid = b.eid != null ? Number(b.eid) : null;
      if (eid == null) continue;

      const start = parseIsoSafe(b.fromDate);
      const end = parseIsoSafe(b.toDate);
      if (!start || !end) continue;

      if (!byEid.has(eid)) byEid.set(eid, []);

      byEid.get(eid).push({
        start,
        end,
        fromDate: b.fromDate,
        toDate: b.toDate,
        patron: extractPatronName(b),
        account: extractPatronCard(b),
        checkInStatus: normalizeCheckInStatus(b.check_in_status),
        status: b.status || "",
        bookId: b.bookId || "",
        numericId: b.id || "",
        checkInCode: b.check_in_code || "",
        eid,
      });
    }

    for (const [eid, list] of byEid.entries()) {
      list.sort((a, b) => a.start.getTime() - b.start.getTime());
      byEid.set(eid, list);
    }

    const results = items
      .map((it) => {
        const eid = it.id != null ? Number(it.id) : null;
        const name = it.name || "(Unnamed space)";
        const list = eid != null ? byEid.get(eid) || [] : [];

        let active = null;
        let next = null;
        let last = null;

        for (const bk of list) {
          const nowMs = now.getTime();
          const startMs = bk.start.getTime();
          const endMs = bk.end.getTime();
          const isCheckedOut = bk.checkInStatus === "Checked Out";
          const endedOrFormer = endMs <= nowMs || isCheckedOut;

          if (!active && nowMs >= startMs && nowMs < endMs && !isCheckedOut) {
            active = bk;
          }

          if (endedOrFormer && isSameLocalDay(bk.end, todayYmd)) {
            if (!last || endMs > last.end.getTime()) {
              last = bk;
            }
          }
        }

        // A checked-in reservation can begin a little early. Promote it only
        // when there is no current non-checked-out reservation, and only today.
        if (!active) {
          active = list.find(bk => bk.checkInStatus === "Checked In" &&
            bk.start > now && bk.end > now && isSameLocalDay(bk.start, todayYmd)) || null;
        }
        next = list.find(bk => bk !== active && bk.start > now &&
          bk.checkInStatus !== "Checked Out") || null;

        return {
          eid,
          name,
          tabletConfigured: registry.hasTablet(eid),
          status: active ? "Reserved" : "Available",
          active: cloneReservation(active),
          next: cloneReservation(next),
          last: cloneReservation(last),
        };
      })
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));

    res.json({
      range: { start: toYMD(startDate), end: toYMD(endDate), days: rangeDays },
      now: new Date(fresh.completedAt).toISOString(),
      count: results.length,
      results,
    });
  } catch (e) {
    console.error("PODS STATUS FAILED");
    res.status(503).json({
      error: "Failed to build spaces status",
      detail: "Upstream request was unsuccessful.",
    });
  }
});

/* ============================
   API: reservation actions
============================ */
app.post("/api/reservation-action", async (req, res) => {
  let actionDetails = null;
  try {
    const action = String(req.body?.action || "").trim().toLowerCase();
    if (!config.features.checkInOut) return res.status(404).json({ok: false, error: "Feature disabled."});
    const bookId = typeof req.body?.bookId === "string" ? req.body.bookId.trim() : "";
    const eid = String(req.body?.eid || "").trim();
    const fromDate = typeof req.body?.fromDate === "string" ? req.body.fromDate : "";
    if (!["checkin", "checkout"].includes(action) || !bookId || bookId.length > 100 ||
        !registry.has(eid) || !fromDate || fromDate.length > 50) {
      return res.status(400).json({ ok: false, error: "Invalid reservation reference. Refresh the dashboard." });
    }
    const booking = await lookupScopedBooking({bookId, eid, fromDate});
    if (!booking || String(booking.status || "").toLowerCase() !== "confirmed" || !booking.check_in_code) {
      return res.status(409).json({ ok: false, error: "Reservation is no longer actionable. Refresh the dashboard." });
    }
    const checkInCode = String(booking.check_in_code);
    const patron = config.privacy.showNames ? extractPatronName(booking) : "";
    const podName = registry.name(eid);
    const timeRange = libraryReservationRange(booking.fromDate, booking.toDate);
    const endpoint = action === "checkin" ? "/space/checkin" : "/space/checkout";
    actionDetails = {
      action, spaceId: eid, bookId, podName, timeRange,
      ...(config.privacy.logNames ? {patronName: extractPatronName(booking).slice(0, 150)} : {}),
      performedBy: req.session?.user?.email || "unknown",
    };

    let result;
    let alreadyCompleted = false;
    try {
      result = await libCalPost(endpoint, { id: bookId, code: checkInCode });
    } catch (error) {
      // Only the explicit LibCal 400 already-in/out response is a confirmed
      // state, not a successful new action. Other failures remain failures.
      const expected = action === "checkin" ? /\bthis booking has already been checked in\b/i
        : /\bthis booking has already been checked out\b/i;
      if (error.httpStatus !== 400 || !expected.test(error.message)) throw error;
      alreadyCompleted = true;
      result = null;
    }
    console.log("RESERVATION ACTION", {
      ...actionDetails,
      outcome: alreadyCompleted ? "already completed" : "success",
      completedAt: new Date().toISOString(),
    });
    res.json({
      ok: true,
      action,
      alreadyCompleted,
      message: alreadyCompleted
        ? `LibCal confirms this reservation is already ${action === "checkin" ? "checked in" : "checked out"}. Status refreshed.`
        : `${action === "checkin" ? "Checked in" : "Checked out"} ${patron || "patron"}${podName ? ` (${podName})` : ""}${timeRange ? ` for ${timeRange}` : ""}.`,
    });
  } catch (e) {
    console.error("Reservation action error", {
      ...actionDetails,
      actionFailed: true,
      httpStatus: e.httpStatus || null,
      completedAt: new Date().toISOString(),
    });
    res.status(500).json({
      ok: false,
      error: "Reservation action failed.",
      detail: "Upstream request was unsuccessful.",
    });
  }
});


/* ============================
   API: manual pod overtime alert
============================ */
app.post("/api/pod-alert", (req, res) => {
  try {
    if (!config.features.chimes) return res.status(404).json({ok: false, error: "Feature disabled."});
    const eid = String(req.body?.eid || "").trim();
    const podName = registry.name(eid);

    if (!registry.hasTablet(eid)) {
      return res.status(400).json({
        ok: false,
        error: "Invalid or unconfigured space ID.",
      });
    }

    const alert = {
      id: `${Date.now()}-${++podAlertSequence}`,
      eid,
      podName,
      createdAt: new Date().toISOString(),
    };

    podAlerts.set(eid, alert);

    // Record every successfully created alert, even when staff trigger the
    // same pod repeatedly. The tablet queue itself still keeps only the latest.
    recordPodAlertSent(eid, alert.id, alert.createdAt, "chime");

    // Staff identity comes from the verified Google Workspace session.
    // Log it privately in Render; do not add it to the public tablet alert.
    const sentBy = req.session?.user?.email || "unknown";
    console.log("POD OVERTIME ALERT", { ...alert, sentBy });

    res.set("Cache-Control", "no-store");
    res.json({
      ok: true,
      alert,
    });
  } catch (e) {
    console.error("Pod overtime alert error:", e);
    res.status(500).json({
      ok: false,
      error: "Failed to send overtime alert.",
      detail: "Upstream request was unsuccessful.",
    });
  }
});

// Staff-only, read-only counts and timestamps for the current library day.
// This route deliberately does not match the unauthenticated tablet polling
// exception in staff-auth.js, so it still requires a staff Google login.
app.get("/api/pod-alert-history", (req, res) => {
  if (!config.features.chimes && !config.features.messages) return res.status(404).json({ok: false, error: "Feature disabled."});
  const today = getLibraryDateKey();
  pruneOldPodAlertHistory(today);
  res.set("Cache-Control", "no-store");
  res.json({
    ...buildPodAlertHistoryResponse(today),
    historySource: "memory",
  });
});

app.get("/api/pod-alert/:eid", (req, res) => {
  res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");

  const eid = String(req.params.eid || "").trim();

  if (!eid || !/^\d+$/.test(eid)) {
    return res.status(400).json({
      ok: false,
      error: "Invalid or unconfigured space ID.",
    });
  }

  if (!config.features.chimes && !config.features.messages) return res.status(404).json({ok: false, error: "Feature disabled."});
  if (req.get("Origin") !== config.tabletOrigin || !registry.verifyToken(eid, req.get("X-Tablet-Token")))
    return res.status(403).json({ok: false, error: "Invalid tablet credential."});
  const alert = config.features.chimes ? podAlerts.get(eid) : null;

  if (!alert) {
    return res.json({
      ok: true,
      alert: null,
      message: podMessages.publicMessage(eid),
    });
  }

  const createdAtMs = new Date(alert.createdAt).getTime();
  const ageMs = Date.now() - createdAtMs;

  if (!Number.isFinite(createdAtMs) || ageMs > POD_ALERT_TTL_MS) {
    podAlerts.delete(eid);

    return res.json({
      ok: true,
      alert: null,
      message: podMessages.publicMessage(eid),
    });
  }

  res.json({
    ok: true,
    alert,
    message: podMessages.publicMessage(eid),
  });
});



/* =========================================================
   STAFF INCIDENT REPORTS (Email-only; no incident database)
   All requests pass through the existing Google staff auth.
   The matching POST path is also guarded by Origin and JSON checks.
   Patron data is never logged to Render.
========================================================= */
const crypto = require("node:crypto");
const INCIDENT_TYPES = new Set(config.incidentTypes);
const ACTION_TYPES = new Set(config.actionTypes);
function stringField(input, maxLen) {
  return typeof input === "string" && input.length <= maxLen
    ? input.trim()
    : null;
}

function libraryDateTime(iso) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: LIBRARY_TIME_ZONE,
    year: "numeric", month: "long", day: "numeric",
    hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true,
    timeZoneName: "short",
  }).format(new Date(iso));
}

function libraryReservationRange(fromDate, toDate) {
  return `${libraryDateTime(fromDate)} to ${libraryDateTime(toDate)}`;
}

// Resolve linked reservation data from LibCal itself rather than trusting
// patron name, card number or booking details sent by a browser.
async function lookupScopedBooking({ bookId, eid, fromDate }) {
  if (!registry.has(eid)) return null;
  const lid = String(config.locationId || "").trim();
  const cid = String(config.categoryId || "").trim();
  if (!lid || !cid) throw new Error("Missing LibCal location/category configuration.");
  const from = new Date(fromDate);
  if (!Number.isFinite(from.getTime())) throw new Error("Invalid reservation date.");
  const day = getLibraryDateKey(from);
  const token = await getLibCalToken();

  for (let page = 1; page <= 10; page++) {
    const params = new URLSearchParams({
      lid, cid, date: day, days: "0", limit: "500", page: String(page),
      include_cancel: "1", include_denied: "0", include_tentative: "0",
      include_remote: "0", form_answers: "1", check_in_status: "1",
    });
    const url = `${config.libcalApi}/space/bookings?${params.toString()}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      timeout: 12000, redirect: "error",
    });
    if (!resp.ok) throw new Error(`LibCal reservation lookup failed (HTTP ${resp.status}).`);
    const bookings = await resp.json();
    if (!Array.isArray(bookings)) throw new Error("Unexpected LibCal booking response.");

    const matches = bookings.filter(b => b && String(b.bookId || "") === bookId &&
      String(b.eid || "") === eid && Date.parse(b.fromDate) === from.getTime());
    if (matches.length > 1) throw new Error("Ambiguous booking reference.");
    if (matches.length === 1) {
      if (!matches[0].fromDate || !matches[0].toDate) throw new Error("Incomplete LibCal reservation details.");
      return matches[0];
    }
    if (bookings.length < 500) break;
  }
  return null;
}

async function deliverIncidentEmail(report) {
  const mailer = config.incident;
  const recipients = mailer.recipients;
  const payloadString = JSON.stringify({
    ...report,
    recipients,
    issuedAt: Date.now(),
  });
  const signature = crypto
    .createHmac("sha256", mailer.secret)
    .update(payloadString, "utf8")
    .digest("hex");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(mailer.url, {
      method: "POST",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body: JSON.stringify({ payload: payloadString, signature }),
      signal: controller.signal,
      redirect: "follow",
    });
    if (!response.ok) throw new Error(`Email service HTTP ${response.status}`);
    const result = await response.json().catch(() => null);
    if (!result || result.ok !== true || result.reference !== report.reference) {
      throw new Error("Email service did not confirm sending the report.");
    }
  } finally {
    clearTimeout(timeout);
  }
}

app.post("/api/incident-report", async (req, res) => {
  try {
    if (!config.features.incidents) return res.status(404).json({ok: false, error: "Feature disabled."});
    const body = req.body || {};
    const kind = stringField(body.kind, 15);
    const podId = stringField(body.podId, 12);
    const incidentType = stringField(body.incidentType, 80);
    const description = stringField(body.description, 4000);
    const actionType = stringField(body.actionType, 80);
    const actionDetails = stringField(body.actionDetails || "", 1500);
    const incidentLocal = stringField(body.incidentAtLocal, 16);
    const reference = stringField(body.reference, 90);

    if (!reference || !/^[a-zA-Z0-9-]{12,90}$/.test(reference)) {
      return res.status(400).json({ ok: false, error: "Invalid incident reference." });
    }
    if ((!registry.has(podId) && podId !== "multiple") || (kind === "linked" && podId === "multiple")) {
      return res.status(400).json({ ok: false, error: "Select a valid space." });
    }
    if (!INCIDENT_TYPES.has(incidentType) || !description || description.length < 10 || !ACTION_TYPES.has(actionType) || actionDetails === null) {
      return res.status(400).json({ ok: false, error: "Complete all required incident fields." });
    }
    const incidentDate = localDateTimeToInstant(incidentLocal, LIBRARY_TIME_ZONE);
    if (!incidentDate || !Number.isFinite(incidentDate.getTime()) ||
        incidentDate.getTime() > Date.now() + 10 * 60 * 1000 ||
        incidentDate.getTime() < new Date("2015-01-01T00:00:00Z").getTime()) {
      return res.status(400).json({ ok: false, error: "Enter a valid, unambiguous incident date/time in the library time zone (not in the future)." });
    }
    if (kind !== "linked" && kind !== "general") {
      return res.status(400).json({ ok: false, error: "Invalid incident report type." });
    }

    let reservation = null;
    if (kind === "linked") {
      const bookId = stringField(body.bookId, 100);
      const fromDate = stringField(body.fromDate, 50);
      if (!bookId || !fromDate) {
        return res.status(400).json({ ok: false, error: "Missing linked reservation reference." });
      }
      const booking = await lookupScopedBooking({ bookId, eid: podId, fromDate });
      if (booking) reservation = {
        bookId, podName: registry.name(podId),
        patronName: config.privacy.includeIncidentNames ? extractPatronName(booking) : "",
        libraryCard: config.privacy.includeIncidentCards ? extractPatronCard(booking) : "",
        reservationTime: libraryReservationRange(booking.fromDate, booking.toDate)
      };
      if (!reservation) {
        return res.status(404).json({
          ok: false,
          error: "Couldn't verify the reservation in LibCal. Use General Incident if this is an older or unavailable booking.",
        });
      }
    } else {
      const patronName = stringField(body.patronName || "", 150);
      const libraryCard = stringField(body.libraryCard || "", 40);
      if (patronName === null || libraryCard === null) {
        return res.status(400).json({ ok: false, error: "Patron details exceed allowed length." });
      }
      reservation = {
        bookId: "",
        podName: registry.name(podId) || "Multiple spaces / Other",
        patronName: config.privacy.includeIncidentNames ? patronName : "",
        libraryCard: config.privacy.includeIncidentCards ? libraryCard : "",
        reservationTime: "Not linked to a reservation",
      };
    }

    const submittedAt = new Date().toISOString();
    const report = {
      reference,
      kind,
      libraryName: config.libraryName,
      spaceLabel: config.spaceLabel,
      timeZone: config.timeZone,
      podName: reservation.podName,
      bookingId: reservation.bookId,
      patronName: reservation.patronName,
      libraryCard: reservation.libraryCard,
      reservationTime: reservation.reservationTime,
      incidentType,
      incidentAt: libraryDateTime(incidentDate.toISOString()),
      submittedAt: libraryDateTime(submittedAt),
      reportedBy: req.session.user.email,
      description,
      actionType,
      actionDetails,
    };
    await deliverIncidentEmail(report);
    // Intentionally log only the unique report reference. Never log patron PII.
    console.log("POD INCIDENT REPORT ACCEPTED", { reference });
    return res.json({ ok: true, reference, message: "Incident email accepted for sending to designated recipients." });
  } catch (error) {
    // Generic failure to avoid potentially revealing patron information in logs.
    console.error("Incident report delivery failed:", error.name || "Error");
    return res.status(502).json({
      ok: false,
      error: "Incident report could not be emailed. No confirmation was received. Retry the same form or contact a supervisor.",
    });
  }
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  res.status(error.status === 413 ? 413 : error.status === 400 ? 400 : 500)
    .json({ok: false, error: "Request could not be processed."});
});

if (require.main === module) app.listen(port, "0.0.0.0", () => {
  console.log(`Spaces Dashboard listening on port ${port}`);
});
module.exports = app;
