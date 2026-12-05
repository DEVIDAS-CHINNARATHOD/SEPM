import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { getDb, isDbUnavailableError } from '../../../lib/mongodb';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EXAM_DURATION_MS = 50 * 60 * 1000;

const ALLOWED_ACTIONS = new Set([
  'admin-login',
  'admin-data',
  'admin-schedule',
  'admin-declare-results',
  'logout',
  'start',
  'state',
  'heartbeat',
  'live-frame',
  'certificate-lookup',
  'answer',
  'violation',
  'submit',
  'feedback',
  'ai',
]);

const FEEDBACK_HELPFULNESS_OPTIONS = new Set([
  'Significantly helped',
  'Moderately helped',
  'Slightly helped',
  'Did not help',
]);

const FEEDBACK_AREA_OPTIONS = new Set([
  'SDLC & Agile methodologies',
  'UML & system modeling',
  'Software testing & QA',
  'Project planning & estimation',
  'Technical interview confidence',
]);

const hash = (value) => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('hex');
const equal = (a, b) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));

const globalForLive = globalThis;
if (!globalForLive._agileLiveStreams) {
  globalForLive._agileLiveStreams = new Map();
}
if (!globalForLive._agileLiveListeners) {
  globalForLive._agileLiveListeners = new Set();
}
if (!globalForLive._agileLiveFallbackSecret) {
  globalForLive._agileLiveFallbackSecret = randomBytes(32).toString('hex');
}

function getLiveSigningSecret() {
  const seed = `${process.env.ADMIN_PASSWORD || ''}|${process.env.MONGODB_URI || ''}`;
  return seed !== '|' ? hash(seed) : globalForLive._agileLiveFallbackSecret;
}

function signLiveToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getLiveSigningSecret()).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

function verifyLiveToken(raw) {
  if (typeof raw !== 'string') return null;
  const dot = raw.indexOf('.');
  if (dot <= 0) return null;
  const encoded = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = createHmac('sha256', getLiveSigningSecret()).update(encoded).digest('hex');
  if (sig.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getLiveSnapshot(now = Date.now()) {
  const cutoff = now - 45000;
  const list = [];
  for (const [key, entry] of globalForLive._agileLiveStreams.entries()) {
    if (!entry || entry.updatedAt < cutoff) {
      globalForLive._agileLiveStreams.delete(key);
    } else {
      list.push(entry);
    }
  }
  return list.sort((a, b) => a.section.localeCompare(b.section) || a.usn.localeCompare(b.usn));
}

function broadcastLiveSnapshot() {
  const now = Date.now();
  const payload = `event: snapshot\ndata: ${JSON.stringify({
    streams: getLiveSnapshot(now),
    serverNow: now,
  })}\n\n`;
  for (const send of globalForLive._agileLiveListeners) {
    try {
      send(payload);
    } catch {
      globalForLive._agileLiveListeners.delete(send);
    }
  }
}

function scheduleLiveBroadcast() {
  if (globalForLive._agileLiveTimer) return;
  const elapsed = Date.now() - (globalForLive._agileLiveLastPush || 0);
  const delay = elapsed >= 700 ? 0 : 700 - elapsed;
  globalForLive._agileLiveTimer = setTimeout(() => {
    globalForLive._agileLiveTimer = null;
    globalForLive._agileLiveLastPush = Date.now();
    broadcastLiveSnapshot();
  }, delay);
}

function isValidLiveFrame(frame) {
  return (
    typeof frame === 'string' &&
    frame.length <= 50000 &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(frame)
  );
}

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function deterministicShuffleOptions(options, seed) {
  const arr = [...options];
  for (let i = arr.length - 1; i > 0; i--) {
    const digest = createHash('sha256').update(`${seed}:${i}`).digest();
    const j = digest.readUInt32BE(0) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const reply = (data, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });

function isSecureRequest(req) {
  const proto = req.headers.get('x-forwarded-proto');
  if (proto) {
    return proto.split(',')[0].trim() === 'https';
  }
  return req.nextUrl?.protocol === 'https:';
}

function getRequestOrigin(req) {
  const host =
    req.headers.get('x-forwarded-host') ||
    req.headers.get('host') ||
    process.env.VERCEL_URL ||
    '';
  if (!host) return '';
  const cleanHost = host.split(',')[0].trim();
  const isLocal = cleanHost.startsWith('localhost') || cleanHost.startsWith('127.0.0.1');
  const protoHeader = req.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const proto = protoHeader || (isLocal ? 'http' : 'https');
  return `${proto}://${cleanHost}`;
}

function setCookie(res, req, key, value, maxAge = 86400) {
  res.cookies.set(key, value, {
    httpOnly: true,
    sameSite: 'strict',
    secure: isSecureRequest(req),
    path: '/',
    maxAge,
  });
  return res;
}

async function parseJsonBody(req) {
  const text = await req.text();
  if (!text) return {};
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('INVALID_BODY');
  }
  return parsed;
}

function sanitizeSubmittedQuestion(q) {
  const { source: _source, sourceAnswer: _sourceAnswer, reviewNote: _reviewNote, ...rest } = q;
  return rest;
}

function validateSelected(q, rawSelected) {
  const selected = Array.isArray(rawSelected)
    ? [...new Set(rawSelected.filter((x) => typeof x === 'string'))]
    : [];
  const invalid =
    selected.some((x) => !q.options.some((o) => o.id === x)) ||
    (q.type === 'mcq' && selected.length > 1);
  return { selected, invalid };
}

function isValidPhotoDataUrl(photo) {
  return (
    typeof photo === 'string' &&
    photo.length <= 350000 &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photo)
  );
}

function validateFeedback(body) {
  const overallRating = Number(body.overallRating);
  if (!Number.isInteger(overallRating) || overallRating < 1 || overallRating > 5) {
    return { error: 'Please select a rating from 1 to 5.' };
  }
  const placementHelpfulness =
    typeof body.placementHelpfulness === 'string' ? body.placementHelpfulness.trim() : '';
  if (!FEEDBACK_HELPFULNESS_OPTIONS.has(placementHelpfulness)) {
    return { error: 'Please select how helpful this NPTEL content was for placement readiness.' };
  }
  const rawAreas = Array.isArray(body.helpedAreas) ? body.helpedAreas : [];
  const helpedAreas = [
    ...new Set(
      rawAreas
        .filter((x) => typeof x === 'string')
        .map((x) => x.trim())
        .filter((x) => FEEDBACK_AREA_OPTIONS.has(x))
    ),
  ];
  if (helpedAreas.length === 0) {
    return { error: 'Please select at least one area where the NPTEL content helped you.' };
  }
  const howItHelped = typeof body.howItHelped === 'string' ? body.howItHelped.trim() : '';
  if (howItHelped.length < 5 || howItHelped.length > 1000) {
    return { error: 'Please share how it has helped you (5 to 1000 characters).' };
  }
  return {
    feedback: {
      overallRating,
      placementHelpfulness,
      helpedAreas,
      howItHelped,
    },
  };
}

function buildSchedulePayload(cfg, now) {
  if (!cfg?.startAt || !cfg?.endAt) {
    return {
      configured: false,
      startAt: null,
      endAt: null,
      durationMinutes: 50,
      resultsDeclared: false,
      resultsDeclaredAt: null,
      status: 'unconfigured',
      serverNow: now,
    };
  }
  const status = now < cfg.startAt ? 'upcoming' : now < cfg.endAt ? 'live' : 'ended';
  return {
    configured: true,
    startAt: cfg.startAt,
    endAt: cfg.endAt,
    durationMinutes: cfg.durationMinutes || 50,
    resultsDeclared: Boolean(cfg.resultsDeclared),
    resultsDeclaredAt: cfg.resultsDeclaredAt || null,
    status,
    serverNow: now,
  };
}

export async function GET(req, { params }) {
  try {
    const { action } = await params;
    const now = Date.now();

    if (action === 'live-stream') {
      const adminSession = verifyLiveToken(req.cookies.get('live_admin')?.value);
      if (adminSession?.role !== 'admin') {
        return reply({ error: 'Admin login required for live stream' }, 401);
      }

      if (req.nextUrl.searchParams.get('mode') === 'snapshot') {
        return reply({ streams: getLiveSnapshot(now), serverNow: now, storage: 'memory-no-db' });
      }

      const encoder = new TextEncoder();
      let cleanup = null;
      const stream = new ReadableStream({
        start(controller) {
          const send = (chunkText) => {
            controller.enqueue(encoder.encode(chunkText));
          };
          const initial = `event: snapshot\ndata: ${JSON.stringify({
            streams: getLiveSnapshot(Date.now()),
            serverNow: Date.now(),
          })}\n\n`;
          send(initial);
          globalForLive._agileLiveListeners.add(send);

          const pingTimer = setInterval(() => {
            try {
              send(': ping\n\n');
            } catch {
              cleanup?.();
            }
          }, 15000);

          cleanup = () => {
            clearInterval(pingTimer);
            globalForLive._agileLiveListeners.delete(send);
          };
          req.signal?.addEventListener('abort', cleanup, { once: true });
        },
        cancel() {
          cleanup?.();
        },
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    }

    if (action === 'health') {
      const db = await getDb({ withIndexes: true });
      await db.command({ ping: 1 });
      const questionCount = await db.collection('questions').countDocuments();
      const cfg = await db.collection('settings').findOne({ _id: 'examConfig' });
      return reply({
        ok: true,
        db: 'connected',
        seeded: questionCount > 0,
        questionCount,
        scheduleConfigured: Boolean(cfg?.startAt),
        aiConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
        adminConfigured: Boolean(process.env.ADMIN_PASSWORD),
      });
    }

    if (action === 'schedule') {
      const db = await getDb({ withIndexes: true });
      const cfg = await db.collection('settings').findOne({ _id: 'examConfig' });
      return reply(buildSchedulePayload(cfg, now));
    }

    if (action === 'verify') {
      const verifyId = req.nextUrl.searchParams.get('id')?.trim();
      if (!verifyId || !/^[a-f0-9]{16,64}$/i.test(verifyId)) {
        return reply({ verified: false, error: 'Invalid verification ID' }, 400);
      }
      const db = await getDb({ withIndexes: true });
      const attempt = await db.collection('attempts').findOne(
        { verifyId, status: 'submitted' },
        {
          projection: {
            _id: 0,
            name: 1,
            usn: 1,
            section: 1,
            score: 1,
            total: 1,
            order: 1,
            startedAt: 1,
            submittedAt: 1,
            examEndAt: 1,
            resultsAt: 1,
            verifyId: 1,
            verifyUrl: 1,
            qrCode: 1,
            photo: 1,
          },
        }
      );
      if (!attempt) {
        return reply({ verified: false, error: 'Certificate not found' }, 404);
      }
      const resultsAt = attempt.resultsAt || attempt.examEndAt || 0;
      if (resultsAt && now < resultsAt) {
        return reply(
          {
            verified: false,
            error: 'Results and certificates unlock after the 50-minute assessment window ends.',
          },
          403
        );
      }
      const total = attempt.total || attempt.order?.length || 50;
      return reply({
        verified: true,
        institution: 'HKBK College of Engineering',
        course: 'Software Engineering and Project Management (BCS501)',
        digitalSignature: 'Digitally Signed & Verified',
        name: attempt.name,
        usn: attempt.usn,
        section: attempt.section,
        score: attempt.score ?? 0,
        total,
        submittedAt: attempt.submittedAt,
        verifyId: attempt.verifyId,
        verifyUrl: attempt.verifyUrl || '',
        qrCode: attempt.qrCode || '',
        photo: attempt.photo || '',
      });
    }

    return reply({ error: 'Method not allowed' }, 405);
  } catch (err) {
    console.error(err);
    if (isDbUnavailableError(err)) {
      return reply(
        {
          ok: false,
          db: 'unavailable',
          error: 'Database unavailable. Check MongoDB Atlas configuration and network access.',
        },
        503
      );
    }
    return reply({ ok: false, error: 'Request failed' }, 500);
  }
}

export async function POST(req, { params }) {
  try {
    const { action } = await params;
    if (!ALLOWED_ACTIONS.has(action)) {
      return reply({ error: 'Unknown action' }, 404);
    }

    let body;
    try {
      body = await parseJsonBody(req);
    } catch {
      return reply({ error: 'Invalid JSON payload' }, 400);
    }

    if (action === 'live-frame') {
      const studentSession = verifyLiveToken(req.cookies.get('live_student')?.value);
      if (studentSession?.role !== 'student' || !studentSession.usn) {
        return reply({ error: 'Active exam stream session required' }, 401);
      }
      const frame = isValidLiveFrame(body.frame) ? body.frame : '';
      const entry = {
        usn: studentSession.usn,
        name: studentSession.name,
        email: studentSession.email,
        section: studentSession.section,
        index: Math.max(0, Number(body.index) || 0),
        total: Math.max(1, Number(body.total) || studentSession.total || 50),
        camOn: Boolean(body.camOn),
        focused: body.focused !== false,
        fullscreen: Boolean(body.fullscreen),
        warnings: Math.max(0, Number(body.warnings) || 0),
        frame,
        updatedAt: Date.now(),
      };
      globalForLive._agileLiveStreams.set(studentSession.usn, entry);
      scheduleLiveBroadcast();
      return reply({ ok: true, serverNow: entry.updatedAt, storage: 'memory-no-db' });
    }

    const db = await getDb();
    const attempts = db.collection('attempts');
    const questions = db.collection('questions');
    const admins = db.collection('admins');
    const settings = db.collection('settings');
    const getAllQuestions = () => questions.find({}).sort({ assignment: 1, number: 1 }).toArray();
    const now = Date.now();

    if (action === 'admin-login') {
      const adminPassword = process.env.ADMIN_PASSWORD;
      if (!adminPassword) {
        return reply({ error: 'Admin login is not configured' }, 503);
      }
      if (typeof body.password !== 'string' || !equal(body.password, adminPassword)) {
        return reply({ error: 'Invalid credentials' }, 401);
      }
      const adminToken = token();
      await admins.insertOne({ _id: hash(adminToken), expiresAt: new Date(now + 86400000) });
      const res = setCookie(reply({ ok: true }), req, 'admin', adminToken);
      return setCookie(
        res,
        req,
        'live_admin',
        signLiveToken({ role: 'admin', exp: now + 86400000 })
      );
    }

    if (action === 'admin-data') {
      const adminToken = req.cookies.get('admin')?.value;
      if (!adminToken || !(await admins.findOne({ _id: hash(adminToken), expiresAt: { $gt: new Date() } }))) {
        return reply({ error: 'Admin login required' }, 401);
      }
      const [rows, cfg] = await Promise.all([
        attempts
          .find({}, { projection: { _id: 0, secret: 0, order: 0, photo: 0, qrCode: 0 } })
          .sort({ score: -1, usn: 1 })
          .toArray(),
        settings.findOne({ _id: 'examConfig' }),
      ]);
      const res = reply({ rows, schedule: buildSchedulePayload(cfg, now), serverNow: now });
      if (!verifyLiveToken(req.cookies.get('live_admin')?.value)) {
        setCookie(res, req, 'live_admin', signLiveToken({ role: 'admin', exp: now + 86400000 }));
      }
      return res;
    }

    if (action === 'admin-schedule') {
      const adminToken = req.cookies.get('admin')?.value;
      if (!adminToken || !(await admins.findOne({ _id: hash(adminToken), expiresAt: { $gt: new Date() } }))) {
        return reply({ error: 'Admin login required' }, 401);
      }
      if (body.clear === true) {
        await settings.deleteOne({ _id: 'examConfig' });
        return reply({ ok: true, schedule: buildSchedulePayload(null, now) });
      }
      const startAt = Number(body.startAt);
      if (!Number.isFinite(startAt) || startAt <= 0) {
        return reply({ error: 'Enter a valid exam start date and time' }, 400);
      }
      const endAt = startAt + EXAM_DURATION_MS;
      const doc = {
        _id: 'examConfig',
        startAt,
        endAt,
        durationMinutes: 50,
        resultsDeclared: false,
        resultsDeclaredAt: null,
        updatedAt: now,
      };
      await settings.replaceOne({ _id: 'examConfig' }, doc, { upsert: true });
      return reply({ ok: true, schedule: buildSchedulePayload(doc, now) });
    }

    if (action === 'admin-declare-results') {
      const adminToken = req.cookies.get('admin')?.value;
      if (!adminToken || !(await admins.findOne({ _id: hash(adminToken), expiresAt: { $gt: new Date() } }))) {
        return reply({ error: 'Admin login required' }, 401);
      }
      const cfg = await settings.findOne({ _id: 'examConfig' });
      if (!cfg?.startAt || !cfg?.endAt) {
        return reply({ error: 'Schedule the assessment first before declaring results' }, 400);
      }
      const declare = body.declare !== false;
      const updatedCfg = {
        ...cfg,
        resultsDeclared: declare,
        resultsDeclaredAt: declare ? now : null,
        updatedAt: now,
      };
      await settings.replaceOne({ _id: 'examConfig' }, updatedCfg, { upsert: true });
      if (declare) {
        await attempts.updateMany(
          { status: 'submitted', resultsAt: { $gt: now } },
          { $set: { resultsAt: now } }
        );
      } else {
        await attempts.updateMany(
          { status: 'submitted', examStartAt: cfg.startAt },
          { $set: { resultsAt: cfg.endAt } }
        );
      }
      const rows = await attempts
        .find({}, { projection: { _id: 0, secret: 0, order: 0, photo: 0, qrCode: 0 } })
        .sort({ score: -1, usn: 1 })
        .toArray();
      return reply({ ok: true, schedule: buildSchedulePayload(updatedCfg, now), rows, serverNow: now });
    }

    if (action === 'logout') {
      const adminToken = req.cookies.get('admin')?.value;
      if (adminToken) {
        await admins.deleteOne({ _id: hash(adminToken) });
      }
      const res = setCookie(reply({ ok: true }), req, 'admin', '', 0);
      return setCookie(res, req, 'live_admin', '', 0);
    }

    if (action === 'start') {
      const cfg = await settings.findOne({ _id: 'examConfig' });
      const schedule = buildSchedulePayload(cfg, now);
      if (schedule.status === 'unconfigured') {
        return reply(
          { error: 'Assessment schedule has not been set by the administrator yet.' },
          403
        );
      }
      if (schedule.status === 'upcoming') {
        return reply(
          { error: 'Assessment has not started yet. Wait for the countdown to reach zero.' },
          403
        );
      }
      if (schedule.status === 'ended') {
        return reply(
          { error: 'The 50-minute assessment window has ended.' },
          403
        );
      }

      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const usn = String(body.usn || '').trim().toUpperCase();
      const section = String(body.section || '').trim().toUpperCase();
      const photo = body.photo;

      if (
        !name ||
        name.length > 100 ||
        !/^[-.\w+]+@hkbk\.edu\.in$/.test(email) ||
        !/^\d[A-Z]{2}\d{2}[A-Z]{2}\d{3}$/.test(usn) ||
        !['A', 'B', 'C'].includes(section)
      ) {
        return reply({ error: 'Enter valid name, college email, USN and section' }, 400);
      }

      if (!isValidPhotoDataUrl(photo)) {
        return reply(
          { error: 'Camera verification photo is required to start the assessment' },
          400
        );
      }

      const qs = await getAllQuestions();
      if (!qs.length) {
        return reply({ error: 'Question bank not available in database' }, 503);
      }

      const studentToken = token();
      const verifyId = randomBytes(12).toString('hex');
      const origin = getRequestOrigin(req);
      const verifyPath = `/verify?id=${encodeURIComponent(verifyId)}`;
      const verifyUrl = origin ? `${origin}${verifyPath}` : verifyPath;
      const qrCode = await QRCode.toDataURL(verifyUrl, {
        width: 280,
        margin: 1,
        color: { dark: '#004d26', light: '#ffffff' },
      });

      const examEndAt = cfg.endAt;
      const attempt = {
        _id: hash(studentToken),
        verifyId,
        verifyUrl,
        qrCode,
        photo,
        name,
        email,
        usn,
        section,
        order: shuffleArray(qs.map((q) => q._id)),
        total: qs.length,
        index: 0,
        deadline: Math.min(now + 60000, examEndAt),
        startedAt: now,
        lastSeenAt: now,
        camOn: true,
        liveFocused: true,
        liveFullscreen: true,
        examStartAt: cfg.startAt,
        examEndAt,
        resultsAt: examEndAt,
        answers: {},
        violations: [],
        status: 'active',
        version: 0,
      };

      try {
        await attempts.insertOne(attempt);
      } catch (err) {
        if (err.code === 11000) {
          return reply({ error: 'An attempt already exists for this email or USN' }, 409);
        }
        throw err;
      }

      const res = setCookie(reply({ ok: true }), req, 'student', studentToken);
      return setCookie(
        res,
        req,
        'live_student',
        signLiveToken({
          role: 'student',
          usn,
          name,
          email,
          section,
          total: qs.length,
          exp: now + 86400000,
        })
      );
    }

    if (action === 'certificate-lookup') {
      const usn = String(body.usn || '').trim().toUpperCase();
      if (!/^\d[A-Z]{2}\d{2}[A-Z]{2}\d{3}$/.test(usn)) {
        return reply({ error: 'Enter a valid USN (e.g. 1HK23CS001)' }, 400);
      }
      const found = await attempts.findOne({ usn });
      if (!found) {
        return reply({ error: 'No assessment record found for this USN.' }, 404);
      }
      if (found.status !== 'submitted') {
        return reply(
          { error: 'Assessment is still in progress. Complete and submit the assessment first.' },
          403
        );
      }
      const unlockAt = found.resultsAt || found.examEndAt || 0;
      if (unlockAt && now < unlockAt) {
        return reply(
          {
            error:
              'Certificates unlock after the 50-minute assessment window ends (or when declared early by admin).',
          },
          403
        );
      }

      let verifyId = found.verifyId;
      let verifyUrl = found.verifyUrl;
      let qrCode = found.qrCode;
      if (!verifyId || !qrCode) {
        verifyId = verifyId || randomBytes(12).toString('hex');
        const origin = getRequestOrigin(req);
        const verifyPath = `/verify?id=${encodeURIComponent(verifyId)}`;
        verifyUrl = origin ? `${origin}${verifyPath}` : verifyPath;
        qrCode = await QRCode.toDataURL(verifyUrl, {
          width: 280,
          margin: 1,
          color: { dark: '#0b253c', light: '#ffffff' },
        });
        await attempts.updateOne(
          { _id: found._id },
          { $set: { verifyId, verifyUrl, qrCode } }
        );
      }

      const total = found.total || found.order?.length || 50;
      const certAttempt = {
        name: found.name,
        usn: found.usn,
        section: found.section,
        score: found.score ?? 0,
        total,
        status: 'submitted',
        submittedAt: found.submittedAt,
        verifyId,
        verifyUrl: verifyUrl || '',
        qrCode: qrCode || '',
        photo: found.photo || '',
        feedback: found.feedback || null,
      };
      const res = reply({
        ok: true,
        attempt: certAttempt,
        total,
        feedbackRequired: !found.feedback,
      });
      if (!found.feedback) {
        setCookie(
          res,
          req,
          'cert_lookup',
          signLiveToken({ role: 'cert_lookup', usn: found.usn, exp: now + 3600000 })
        );
      }
      return res;
    }

    const studentToken = req.cookies.get('student')?.value;
    let attempt = null;
    let fromCertLookup = false;

    if (studentToken) {
      attempt = await attempts.findOne({ _id: hash(studentToken) });
      if (!attempt) {
        return reply({ error: 'Session not found' }, 401);
      }
    } else if (action === 'feedback') {
      const certSession = verifyLiveToken(req.cookies.get('cert_lookup')?.value);
      if (certSession?.role !== 'cert_lookup' || !certSession.usn) {
        return reply({ error: 'Look up your USN first to submit feedback' }, 401);
      }
      attempt = await attempts.findOne({ usn: certSession.usn });
      if (!attempt) {
        return reply({ error: 'Assessment record not found' }, 404);
      }
      if (attempt.feedback) {
        return reply(
          { error: 'Feedback already submitted for this USN. Download your certificate directly.' },
          409
        );
      }
      fromCertLookup = true;
    } else {
      return reply({ error: 'Start an assessment first' }, 401);
    }

    if (action === 'heartbeat') {
      if (attempt.status === 'active') {
        await attempts.updateOne(
          { _id: attempt._id, status: 'active' },
          {
            $set: {
              lastSeenAt: now,
              camOn: Boolean(body.camOn),
              liveFocused: body.focused !== false,
              liveFullscreen: Boolean(body.fullscreen),
            },
          }
        );
      }
      return reply({ ok: true, status: attempt.status, serverNow: now });
    }

    const qs = await getAllQuestions();
    if (!qs.length) {
      return reply({ error: 'Question bank not available in database' }, 503);
    }
    const questionMap = Object.fromEntries(qs.map((q) => [q._id, q]));
    const examEndAt = attempt.examEndAt || attempt.startedAt + EXAM_DURATION_MS;
    let resultsAt = attempt.resultsAt || examEndAt;

    const finish = async (reason) => {
      const cfg = await settings.findOne({ _id: 'examConfig' });
      if (cfg?.resultsDeclared && (!attempt.examStartAt || cfg.startAt === attempt.examStartAt)) {
        resultsAt = Math.min(resultsAt, now);
      }
      attempt.status = 'submitted';
      attempt.reason = reason;
      attempt.submittedAt = now;
      attempt.examEndAt = examEndAt;
      attempt.resultsAt = resultsAt;
      if (globalForLive._agileLiveStreams.delete(attempt.usn)) {
        scheduleLiveBroadcast();
      }
      if (!attempt.verifyId) {
        attempt.verifyId = randomBytes(12).toString('hex');
      }
      if (!attempt.qrCode) {
        const origin = getRequestOrigin(req);
        const verifyPath = `/verify?id=${encodeURIComponent(attempt.verifyId)}`;
        const verifyUrl = origin ? `${origin}${verifyPath}` : verifyPath;
        attempt.verifyUrl = verifyUrl;
        attempt.qrCode = await QRCode.toDataURL(verifyUrl, {
          width: 280,
          margin: 1,
          color: { dark: '#004d26', light: '#ffffff' },
        });
      }
      const orderSet = new Set(attempt.order);
      const attemptQuestions = qs.filter((q) => orderSet.has(q._id));
      attempt.total = attemptQuestions.reduce((sum, q) => sum + (q.marks || 1), 0);
      attempt.score = attemptQuestions.reduce((sum, q) => {
        const expected = JSON.stringify([...q.correct].sort());
        const actual = JSON.stringify([...(attempt.answers[q._id] || [])].sort());
        return sum + (expected === actual ? q.marks || 1 : 0);
      }, 0);
    };

    let changed = false;
    const version = attempt.version;

    if (attempt.status === 'active') {
      if (now >= examEndAt) {
        await finish('time');
        changed = true;
      } else {
        while (now >= attempt.deadline && attempt.index < attempt.order.length) {
          attempt.index++;
          attempt.deadline = Math.min(attempt.deadline + 60000, examEndAt);
          changed = true;
        }

        if (attempt.index >= attempt.order.length) {
          await finish('time');
          changed = true;
        } else if (action === 'violation') {
          if (!attempt.violations.length || now - attempt.violations.at(-1).at > 1800) {
            const violationType =
              typeof body.type === 'string' && body.type.trim()
                ? body.type.trim().slice(0, 80)
                : 'Security event';
            attempt.violations.push({ type: violationType, at: now });
            changed = true;
            if (attempt.violations.length >= 5) {
              await finish('security');
            }
          }
        } else if (action === 'answer' && body.id === attempt.order[attempt.index]) {
          const q = questionMap[body.id];
          if (!q) {
            return reply({ error: 'Question not found' }, 404);
          }
          const isSkip = body.skip === true;
          const { selected, invalid } = validateSelected(q, isSkip ? [] : body.selected);
          if (invalid) {
            return reply({ error: 'Invalid selection' }, 400);
          }
          if (body.next && !isSkip && selected.length === 0) {
            return reply({ error: 'Select an answer or click Skip to continue' }, 400);
          }
          attempt.answers[q._id] = selected;
          changed = true;
          if (body.next) {
            attempt.index++;
            attempt.deadline = Math.min(now + 60000, examEndAt);
            if (attempt.index >= attempt.order.length) {
              await finish('completed');
            }
          }
        } else if (action === 'submit') {
          if (attempt.index < attempt.order.length - 1) {
            return reply(
              { error: `Attempt or skip all ${attempt.order.length} questions before submitting` },
              400
            );
          }
          const lastId = attempt.order[attempt.index];
          const lastQ = questionMap[lastId];
          if (lastQ) {
            const isSkip = body.skip === true;
            if (isSkip) {
              attempt.answers[lastId] = [];
            } else if (body.selected !== undefined) {
              const { selected, invalid } = validateSelected(lastQ, body.selected);
              if (invalid) {
                return reply({ error: 'Invalid selection' }, 400);
              }
              if (selected.length === 0) {
                return reply(
                  { error: 'Select an answer or skip the final question before submitting' },
                  400
                );
              }
              attempt.answers[lastId] = selected;
            } else if (
              !Array.isArray(attempt.answers[lastId]) ||
              attempt.answers[lastId].length === 0
            ) {
              return reply(
                { error: 'Select an answer or skip the final question before submitting' },
                400
              );
            }
          }
          attempt.index = attempt.order.length;
          await finish('completed');
          changed = true;
        }
      }
    } else if (action === 'feedback') {
      if (now < resultsAt) {
        return reply(
          { error: 'Feedback and certificates unlock after the 50-minute assessment window.' },
          403
        );
      }
      const validated = validateFeedback(body);
      if (validated.error) {
        return reply({ error: validated.error }, 400);
      }
      attempt.feedback = {
        ...validated.feedback,
        submittedAt: now,
      };
      changed = true;
    }

    if (action === 'feedback' && attempt.status !== 'submitted') {
      return reply({ error: 'Available after assessment submission' }, 403);
    }

    if (changed) {
      attempt.version++;
      const result = await attempts.replaceOne({ _id: attempt._id, version }, attempt);
      if (!result.modifiedCount) {
        return reply({ error: 'Concurrent update; retry' }, 409);
      }
    }

    if (action === 'ai') {
      if (attempt.status !== 'submitted') {
        return reply({ error: 'Available after submission' }, 403);
      }
      if (now < resultsAt) {
        return reply(
          { error: 'Results and AI explanations unlock after the 50-minute assessment window.' },
          403
        );
      }
      const q = questionMap[body.id];
      if (!q) {
        return reply({ error: 'Question not found' }, 404);
      }
      const apiKey = process.env.GROQ_API_KEY?.trim();
      if (!apiKey) {
        return reply({ error: 'AI not configured' }, 503);
      }
      const correctOptions = (q.options || []).filter((o) => (q.correct || []).includes(o.id));
      const aiPayload = {
        question: q.question,
        type: q.type,
        options: q.options,
        correctIds: q.correct,
        correctAnswerText: correctOptions.map((o) => `${o.id}) ${o.text}`),
        storedSolution: q.solution || '',
      };
      const candidateModels = [
        ...new Set(
          [
            process.env.GROQ_MODEL?.trim(),
            'openai/gpt-oss-120b',
            'openai/gpt-oss-20b',
            'qwen/qwen3.8-27b',
            'llama-3.3-70b-versatile',
          ].filter(Boolean)
        ),
      ];

      let aiRes = null;
      let aiData = null;
      for (const model of candidateModels) {
        aiRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: 'system',
                content:
                  'You are a Software Engineering tutor. Start with "Correct Answer: " followed by the exact correct option(s) from correctAnswerText (never contradict correctIds), then give a short 2-3 sentence explanation in plain English of why the correct answer is right and why the other options are wrong. Do not use markdown.',
              },
              { role: 'user', content: JSON.stringify(aiPayload) },
            ],
            max_tokens: 900,
          }),
          signal: AbortSignal.timeout(10000),
        });
        aiData = await aiRes.json().catch(() => null);
        if (aiRes.ok && aiData?.choices?.[0]?.message?.content) {
          break;
        }
        const errCode = aiData?.error?.code;
        if (aiRes.status !== 404 && errCode !== 'model_not_found') {
          break;
        }
      }

      if (!aiRes?.ok) {
        const msg = aiData?.error?.message || `AI request failed (${aiRes?.status || 502})`;
        return reply({ error: msg }, 502);
      }
      const explanation = aiData?.choices?.[0]?.message?.content?.trim();
      if (!explanation) {
        return reply({ error: 'AI returned an empty explanation' }, 502);
      }
      return reply({ explanation });
    }

    const { _id, order, version: _ignoredVersion, photo, qrCode, verifyUrl, ...activeAttempt } =
      attempt;

    if (attempt.status === 'submitted') {
      if (fromCertLookup) {
        const total = attempt.total || order?.length || 50;
        const res = reply({
          ok: true,
          attempt: {
            name: attempt.name,
            usn: attempt.usn,
            section: attempt.section,
            score: attempt.score ?? 0,
            total,
            status: 'submitted',
            submittedAt: attempt.submittedAt,
            verifyId: attempt.verifyId,
            verifyUrl: attempt.verifyUrl || '',
            qrCode: attempt.qrCode || '',
            photo: photo || '',
            feedback: attempt.feedback || null,
          },
          total,
          feedbackRequired: false,
          serverNow: now,
        });
        return setCookie(res, req, 'cert_lookup', '', 0);
      }
      if (now < resultsAt) {
        return reply({
          attempt: {
            name: attempt.name,
            usn: attempt.usn,
            section: attempt.section,
            status: 'submitted',
            reason: attempt.reason,
            submittedAt: attempt.submittedAt,
            total: attempt.total || order?.length || 50,
            violations: attempt.violations || [],
          },
          resultsLocked: true,
          resultsAt,
          serverNow: now,
        });
      }

      const orderList = order || [];
      const orderIndex = Object.fromEntries(orderList.map((id, idx) => [id, idx]));
      const orderSet = new Set(orderList);
      const submittedQuestions = qs
        .filter((q) => orderSet.has(q._id))
        .sort((x, y) => (orderIndex[x._id] ?? 0) - (orderIndex[y._id] ?? 0))
        .map(sanitizeSubmittedQuestion);
      return reply({
        attempt: { ...activeAttempt, photo, qrCode, verifyUrl },
        questions: submittedQuestions,
        total: attempt.total || submittedQuestions.length,
        aiConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
        resultsLocked: false,
        resultsAt,
        serverNow: now,
      });
    }

    const currentQuestion = questionMap[attempt.order[attempt.index]];
    if (!currentQuestion) {
      return reply({ error: 'Question not found' }, 500);
    }
    const {
      correct: _correct,
      solution: _solution,
      source: _source,
      sourceAnswer: _sourceAnswer,
      reviewNote: _reviewNote,
      ...rawQuestion
    } = currentQuestion;
    const question = {
      ...rawQuestion,
      options: deterministicShuffleOptions(
        rawQuestion.options || [],
        `${attempt.verifyId || attempt._id}:${rawQuestion._id}`
      ),
    };

    const res = reply({
      attempt: activeAttempt,
      question,
      total: attempt.order.length,
      examEndAt,
      serverNow: now,
    });
    if (!verifyLiveToken(req.cookies.get('live_student')?.value)) {
      setCookie(
        res,
        req,
        'live_student',
        signLiveToken({
          role: 'student',
          usn: attempt.usn,
          name: attempt.name,
          email: attempt.email,
          section: attempt.section,
          total: attempt.order.length,
          exp: now + 86400000,
        })
      );
    }
    return res;
  } catch (err) {
    console.error(err);
    if (isDbUnavailableError(err)) {
      return reply(
        { error: 'Database unavailable. Check MongoDB Atlas configuration and network access.' },
        503
      );
    }
    return reply({ error: 'Server error. Check configuration and try again.' }, 500);
  }
}
