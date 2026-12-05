'use client';

import { useEffect, useRef, useState } from 'react';

function formatDuration(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  if (hours > 0) return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  return `${pad(mins)}m ${pad(secs)}s`;
}

function toLocalInputValue(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

const PLACEMENT_HELPFULNESS_OPTIONS = [
  'Significantly helped',
  'Moderately helped',
  'Slightly helped',
  'Did not help',
];

const FEEDBACK_AREA_OPTIONS = [
  'SDLC & Agile methodologies',
  'UML & system modeling',
  'Software testing & QA',
  'Project planning & estimation',
  'Technical interview confidence',
];

function ProtectedCanvasText({
  text,
  watermark,
  fontSize = 16,
  fontWeight = '400',
  lineHeight = 24,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const [boxWidth, setBoxWidth] = useState(640);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 40) setBoxWidth(w);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = Math.max(180, boxWidth);
    const padX = 2;
    const padY = 4;
    const maxW = Math.max(100, width - padX * 2);
    const font = `${fontWeight} ${fontSize}px Arial, Helvetica, sans-serif`;
    ctx.font = font;

    const lines = [];
    for (const para of String(text || '').split('\n')) {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) {
        lines.push('');
        continue;
      }
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxW) {
          current = candidate;
        } else if (!current) {
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxW && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
    }
    if (!lines.length) lines.push('');

    const height = Math.max(lineHeight + padY * 2, lines.length * lineHeight + padY * 2);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(0, 107, 54, 0.045)';
    ctx.lineWidth = 1;
    for (let x = -height; x < width + height; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height * 0.6, height);
      ctx.stroke();
    }

    if (watermark) {
      ctx.save();
      ctx.font = '700 14px Arial, Helvetica, sans-serif';
      ctx.fillStyle = 'rgba(0, 107, 54, 0.16)';
      ctx.translate(width / 2, height / 2);
      ctx.rotate(-0.18);
      const stepX = Math.max(220, ctx.measureText(watermark).width + 52);
      for (let y = -height; y <= height; y += 40) {
        for (let x = -width; x <= width; x += stepX) {
          ctx.fillText(watermark, x, y);
        }
      }
      ctx.restore();
    }

    ctx.font = font;
    ctx.fillStyle = '#111827';
    ctx.textBaseline = 'top';
    lines.forEach((line, idx) => {
      ctx.fillText(line, padX, padY + idx * lineHeight);
    });
  }, [text, watermark, fontSize, fontWeight, lineHeight, boxWidth]);

  return (
    <span ref={wrapRef} className="canvas-text-wrap" aria-label="Protected assessment content">
      <canvas ref={canvasRef} />
    </span>
  );
}

export default function Page() {
  const [view, V] = useState('home');
  const [data, D] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [scheduleInput, setScheduleInput] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());
  const [error, E] = useState('');
  const [busy, B] = useState(false);
  const [selected, S] = useState([]);
  const [seconds, T] = useState(60);
  const [examSeconds, setExamSeconds] = useState(3000);
  const [rows, R] = useState([]);
  const [section, F] = useState('all');
  const [sort, O] = useState('rank');
  const [ai, I] = useState({});
  const [aiStatus, setAiStatus] = useState({});
  const [warning, W] = useState('');
  const [examFocused, setExamFocused] = useState(true);
  const [adminNow, setAdminNow] = useState(Date.now());
  const [adminTab, setAdminTab] = useState('overview');
  const [liveStreams, setLiveStreams] = useState([]);
  const [streamStatus, setStreamStatus] = useState('idle');
  const [streamPaused, setStreamPaused] = useState(false);
  const [streamNow, setStreamNow] = useState(Date.now());

  const [cameraOn, setCameraOn] = useState(false);
  const [photo, setPhoto] = useState('');
  const [cameraErr, setCameraErr] = useState('');

  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackHelpfulness, setFeedbackHelpfulness] = useState('');
  const [feedbackAreas, setFeedbackAreas] = useState([]);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackBusy, setFeedbackBusy] = useState(false);

  const [certUsn, setCertUsn] = useState('');
  const [certLookup, setCertLookup] = useState(null);
  const [certLookupError, setCertLookupError] = useState('');
  const [certLookupBusy, setCertLookupBusy] = useState(false);

  const queue = useRef(Promise.resolve());
  const pendingCount = useRef(0);
  const lastViolationAt = useRef(0);
  const active = useRef(false);
  const clockOffset = useRef(0);
  const lastExpireSyncAt = useRef(0);
  const lastUnlockSyncAt = useRef(0);
  const lastScheduleSyncAt = useRef(0);
  const regVideoRef = useRef(null);
  const examVideoRef = useRef(null);
  const streamRef = useRef(null);

  const q = data?.question;
  const a = data?.attempt;
  const totalQuestions = data?.total || a?.total || data?.questions?.length || 50;
  const isLastQuestion = Boolean(a && data?.total && a.index >= data.total - 1);

  function serverNowEstimate() {
    return Date.now() + clockOffset.current;
  }

  function remainingSeconds(deadline) {
    if (!deadline) return 0;
    return Math.max(0, Math.ceil((deadline - serverNowEstimate()) / 1000));
  }

  function stopCamera() {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (regVideoRef.current) regVideoRef.current.srcObject = null;
    if (examVideoRef.current) examVideoRef.current.srcObject = null;
    setCameraOn(false);
  }

  async function enableCamera({ clearPhoto = true } = {}) {
    setCameraErr('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraErr('Camera API is not supported in this browser.');
      return;
    }
    try {
      if (!streamRef.current || !streamRef.current.active) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } },
          audio: false,
        });
        streamRef.current = stream;
      }
      setCameraOn(true);
      if (clearPhoto) setPhoto('');
    } catch {
      setCameraOn(false);
      setCameraErr('Camera access denied. Please allow camera permission.');
    }
  }

  function attachVideoStream() {
    const stream = streamRef.current;
    const el = view === 'exam' ? examVideoRef.current : regVideoRef.current;
    if (el && stream) {
      if (el.srcObject !== stream) {
        el.srcObject = stream;
      }
      el.play?.().catch(() => {});
    }
  }

  useEffect(() => {
    attachVideoStream();
  }, [view, cameraOn]);

  useEffect(() => {
    if (view === 'exam') {
      if (!streamRef.current || !streamRef.current.active) {
        enableCamera({ clearPhoto: false });
      } else {
        setCameraOn(true);
        attachVideoStream();
      }
    } else if (view !== 'register') {
      stopCamera();
    }
  }, [view]);

  useEffect(() => () => stopCamera(), []);

  function capturePhotoFromVideo() {
    const video = regVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return '';
    const size = 280;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const side = Math.min(vw, vh);
    const sx = (vw - side) / 2;
    const sy = (vh - side) / 2;
    ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    setPhoto(dataUrl);
    return dataUrl;
  }

  async function loadSchedule() {
    try {
      const r = await fetch('/api/schedule', { cache: 'no-store' });
      const j = await r.json();
      if (typeof j.serverNow === 'number') {
        clockOffset.current = j.serverNow - Date.now();
      }
      setSchedule(j);
      if (j.startAt && !scheduleInput) {
        setScheduleInput(toLocalInputValue(j.startAt));
      }
    } catch {
      // Ignore transient network errors when polling schedule.
    }
  }

  async function call(action, body = {}) {
    const r = await fetch('/api/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const text = await r.text();
    let j = {};
    try {
      j = text ? JSON.parse(text) : {};
    } catch {
      if (!r.ok) throw Error(`Request failed (${r.status})`);
    }
    if (!r.ok) {
      const err = Error(j.error || `Request failed (${r.status})`);
      err.status = r.status;
      throw err;
    }
    return j;
  }

  function apply(j) {
    if (typeof j.serverNow === 'number') {
      clockOffset.current = j.serverNow - Date.now();
    }
    D(j);
    if (j.attempt.status === 'submitted') {
      active.current = false;
      V('result');
      lastUnlockSyncAt.current = 0;
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      return;
    }
    active.current = true;
    V('exam');
    S(j.attempt.answers[j.question._id] || []);
    const examEnd = j.examEndAt || j.attempt.examEndAt || j.attempt.deadline;
    T(remainingSeconds(Math.min(j.attempt.deadline, examEnd)));
    setExamSeconds(remainingSeconds(examEnd));
    lastExpireSyncAt.current = 0;
  }

  function act(action, body = {}) {
    const task = queue.current.then(async () => {
      pendingCount.current += 1;
      B(true);
      E('');
      try {
        let res;
        try {
          res = await call(action, body);
        } catch (err) {
          if (err.status === 409) {
            res = await call(action, body);
          } else {
            throw err;
          }
        }
        apply(res);
      } catch (err) {
        E(err.message);
      } finally {
        pendingCount.current -= 1;
        if (pendingCount.current <= 0) {
          pendingCount.current = 0;
          B(false);
        }
      }
    });
    queue.current = task.catch(() => {});
    return task;
  }

  useEffect(() => {
    loadSchedule();
    call('state').then(apply).catch(() => {});
  }, []);

  // Live 1s clock for home/register schedule countdown and locked-results countdown
  useEffect(() => {
    if (view !== 'home' && view !== 'register' && !(view === 'result' && data?.resultsLocked)) {
      return;
    }
    const tick = setInterval(() => {
      const est = serverNowEstimate();
      setNowMs(est);

      if ((view === 'home' || view === 'register') && schedule?.configured) {
        const crossedStart = schedule.status === 'upcoming' && est >= schedule.startAt;
        const crossedEnd = schedule.status === 'live' && est >= schedule.endAt;
        if ((crossedStart || crossedEnd) && Date.now() - lastScheduleSyncAt.current > 1500) {
          lastScheduleSyncAt.current = Date.now();
          loadSchedule();
        }
      }

      if (view === 'result' && data?.resultsLocked && data?.resultsAt && est >= data.resultsAt) {
        if (Date.now() - lastUnlockSyncAt.current > 2000) {
          lastUnlockSyncAt.current = Date.now();
          act('state');
        }
      }
    }, 500);
    return () => clearInterval(tick);
  }, [view, schedule, data?.resultsLocked, data?.resultsAt]);

  // Refresh schedule periodically on home/register, and poll state while results are locked
  useEffect(() => {
    if (view === 'home' || view === 'register') {
      const poll = setInterval(loadSchedule, 15000);
      return () => clearInterval(poll);
    }
    if (view === 'result' && data?.resultsLocked) {
      const poll = setInterval(() => {
        call('state').then(apply).catch(() => {});
      }, 5000);
      return () => clearInterval(poll);
    }
  }, [view, data?.resultsLocked]);

  // Exam timer (per-question 60s + 50-minute overall window)
  useEffect(() => {
    if (view !== 'exam' || !a?.deadline) return;
    const examEnd = data?.examEndAt || a?.examEndAt || a.deadline;
    const timer = setInterval(() => {
      const qSec = remainingSeconds(Math.min(a.deadline, examEnd));
      const eSec = remainingSeconds(examEnd);
      T(qSec);
      setExamSeconds(eSec);
      if ((qSec === 0 || eSec === 0) && Date.now() - lastExpireSyncAt.current > 2000) {
        lastExpireSyncAt.current = Date.now();
        act('state');
      }
    }, 250);
    return () => clearInterval(timer);
  }, [view, a?.deadline, data?.examEndAt, a?.examEndAt]);

  // Proctoring event listeners
  useEffect(() => {
    if (view !== 'exam') return;
    setExamFocused(!document.hidden && document.hasFocus());
    const violation = (type) => {
      if (!active.current || Date.now() - lastViolationAt.current < 2200) return;
      lastViolationAt.current = Date.now();
      W(type);
      act('violation', { type });
    };
    const visibility = () => {
      setExamFocused(!document.hidden && document.hasFocus());
      if (document.hidden) violation('Tab or app switched');
    };
    const full = () => {
      if (!document.fullscreenElement) violation('Fullscreen exited');
    };
    const blur = () => {
      setExamFocused(false);
      violation('Window lost focus');
    };
    const focus = () => {
      setExamFocused(!document.hidden);
    };
    const block = (e) => {
      e.preventDefault();
      violation(e.type + ' attempt');
    };
    const key = (e) => {
      const lower = e.key.toLowerCase();
      if (
        e.key === 'F12' ||
        e.key === 'PrintScreen' ||
        ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'f', 'u', 'p', 's'].includes(lower)) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['s', 'i', 'c', 'j'].includes(lower))
      ) {
        e.preventDefault();
        violation(e.key === 'PrintScreen' ? 'Screenshot attempt' : 'Restricted shortcut');
      }
    };
    const back = () => {
      history.pushState({}, '');
      violation('Back navigation');
    };

    history.pushState({}, '');
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('fullscreenchange', full);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    window.addEventListener('popstate', back);
    document.addEventListener('keydown', key);
    for (const x of ['copy', 'cut', 'paste', 'contextmenu', 'dragstart']) {
      document.addEventListener(x, block);
    }

    return () => {
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('fullscreenchange', full);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      window.removeEventListener('popstate', back);
      document.removeEventListener('keydown', key);
      for (const x of ['copy', 'cut', 'paste', 'contextmenu', 'dragstart']) {
        document.removeEventListener(x, block);
      }
    };
  }, [view]);

  // Live proctoring heartbeat during exam
  useEffect(() => {
    if (view !== 'exam') return;
    const sendHeartbeat = () => {
      call('heartbeat', {
        camOn: cameraOn,
        focused: examFocused,
        fullscreen: Boolean(document.fullscreenElement),
      }).catch(() => {});
    };
    sendHeartbeat();
    const hb = setInterval(sendHeartbeat, 15000);
    return () => clearInterval(hb);
  }, [view, cameraOn, examFocused]);

  // Zero-MongoDB live camera & progress stream from student to server memory
  useEffect(() => {
    if (view !== 'exam') return;
    const captureLiveThumbnail = () => {
      const video = examVideoRef.current;
      if (!video || !video.videoWidth || !video.videoHeight) return '';
      const size = 160;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '';
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const side = Math.min(vw, vh);
      const sx = (vw - side) / 2;
      const sy = (vh - side) / 2;
      ctx.save();
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, sx, sy, side, side, 0, 0, size, size);
      ctx.restore();
      return canvas.toDataURL('image/jpeg', 0.45);
    };

    const sendFrame = () => {
      call('live-frame', {
        index: a?.index || 0,
        total: totalQuestions,
        camOn: cameraOn,
        focused: examFocused,
        fullscreen: Boolean(document.fullscreenElement),
        warnings: (a?.violations || []).length,
        frame: cameraOn ? captureLiveThumbnail() : '',
      }).catch(() => {});
    };

    const initialTimer = setTimeout(sendFrame, 600);
    const frameTimer = setInterval(sendFrame, 4000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(frameTimer);
    };
  }, [view, cameraOn, examFocused, a?.index, totalQuestions, a?.violations?.length]);

  // Live assessment monitor polling in admin dashboard
  useEffect(() => {
    if (view !== 'admin' || adminTab !== 'overview') return;
    const poll = setInterval(async () => {
      if (document.hidden) return;
      try {
        const res = await call('admin-data');
        if (res.rows) R(res.rows);
        if (res.schedule) setSchedule(res.schedule);
        if (res.serverNow) setAdminNow(res.serverNow);
      } catch {
        // Ignore transient polling errors
      }
    }, 5000);
    return () => clearInterval(poll);
  }, [view, adminTab]);

  // Zero-MongoDB live stream subscription (SSE + snapshot fallback) in admin Live Stream Wall
  useEffect(() => {
    if (view !== 'admin' || adminTab !== 'stream') return;
    if (streamPaused) {
      setStreamStatus('paused');
      return;
    }

    let closed = false;
    let es = null;
    let fallbackTimer = null;

    const fetchSnapshot = async () => {
      if (closed || document.hidden) return;
      try {
        const r = await fetch('/api/live-stream?mode=snapshot', { cache: 'no-store' });
        if (!r.ok) return;
        const j = await r.json();
        if (!closed) {
          setLiveStreams(j.streams || []);
          setStreamNow(j.serverNow || Date.now());
          setStreamStatus('snapshot');
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const startFallback = () => {
      if (fallbackTimer || closed) return;
      fetchSnapshot();
      fallbackTimer = setInterval(fetchSnapshot, 4000);
    };

    if (typeof EventSource !== 'undefined') {
      try {
        es = new EventSource('/api/live-stream');
        es.addEventListener('snapshot', (ev) => {
          if (closed) return;
          try {
            const j = JSON.parse(ev.data);
            setLiveStreams(j.streams || []);
            setStreamNow(j.serverNow || Date.now());
            setStreamStatus('sse');
          } catch {
            // Ignore malformed chunk
          }
        });
        es.onerror = () => {
          if (closed) return;
          setStreamStatus('snapshot');
          startFallback();
        };
      } catch {
        startFallback();
      }
    } else {
      startFallback();
    }

    const clock = setInterval(() => {
      if (!closed) setStreamNow(Date.now());
    }, 1000);

    return () => {
      closed = true;
      es?.close();
      if (fallbackTimer) clearInterval(fallbackTimer);
      clearInterval(clock);
    };
  }, [view, adminTab, streamPaused]);

  function getScheduleStatus() {
    if (!schedule || !schedule.configured) return 'unconfigured';
    if (nowMs < schedule.startAt) return 'upcoming';
    if (nowMs < schedule.endAt) return 'live';
    return 'ended';
  }

  const liveScheduleStatus = getScheduleStatus();

  async function start(e) {
    e.preventDefault();
    E('');
    if (liveScheduleStatus !== 'live') {
      E('Assessment can only be started during the scheduled 50-minute window.');
      return;
    }
    const formValues = Object.fromEntries(new FormData(e.target));
    let capturedPhoto = photo;
    if (!capturedPhoto && cameraOn) {
      capturedPhoto = capturePhotoFromVideo();
    }
    if (!capturedPhoto) {
      E('Please allow camera access and capture your photo before starting the assessment.');
      return;
    }

    B(true);
    try {
      await document.documentElement.requestFullscreen?.().catch(() => {});
      await call('start', { ...formValues, photo: capturedPhoto });
      apply(await call('state'));
    } catch (err) {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      E(err.message);
    } finally {
      B(false);
    }
  }

  async function admin(e) {
    e.preventDefault();
    E('');
    B(true);
    try {
      await call('admin-login', { password: new FormData(e.target).get('password') });
      const res = await call('admin-data');
      R(res.rows);
      if (res.serverNow) setAdminNow(res.serverNow);
      if (res.schedule) {
        setSchedule(res.schedule);
        setScheduleInput(res.schedule.startAt ? toLocalInputValue(res.schedule.startAt) : '');
      }
      V('admin');
    } catch (err) {
      E(err.message);
    } finally {
      B(false);
    }
  }

  async function saveSchedule(customStartAt) {
    E('');
    const startAt =
      typeof customStartAt === 'number'
        ? customStartAt
        : scheduleInput
          ? new Date(scheduleInput).getTime()
          : NaN;
    if (!Number.isFinite(startAt) || startAt <= 0) {
      E('Select a valid start date and time.');
      return;
    }
    B(true);
    try {
      const res = await call('admin-schedule', { startAt });
      setSchedule(res.schedule);
      setScheduleInput(toLocalInputValue(res.schedule.startAt));
    } catch (err) {
      E(err.message);
    } finally {
      B(false);
    }
  }

  async function clearSchedule() {
    E('');
    B(true);
    try {
      const res = await call('admin-schedule', { clear: true });
      setSchedule(res.schedule);
      setScheduleInput('');
    } catch (err) {
      E(err.message);
    } finally {
      B(false);
    }
  }

  async function declareResults(declare = true) {
    E('');
    B(true);
    try {
      const res = await call('admin-declare-results', { declare });
      if (res.schedule) setSchedule(res.schedule);
      if (res.rows) R(res.rows);
    } catch (err) {
      E(err.message);
    } finally {
      B(false);
    }
  }

  function optionTexts(item, ids) {
    return (ids || [])
      .map((id) => item.options.find((o) => o.id === id)?.text)
      .filter(Boolean);
  }

  function getQuestionOutcome(item) {
    const picked = a.answers[item._id] || [];
    if (!picked.length) return 'Skipped';
    const expected = [...item.correct].sort().join(',');
    const actual = [...picked].sort().join(',');
    return expected === actual ? 'Correct' : 'Incorrect';
  }

  function getDetailedExplanation(item) {
    if (ai[item._id]) return ai[item._id];
    if (item.solution && item.solution.trim()) return item.solution.trim();
    const correctTexts = optionTexts(item, item.correct);
    return correctTexts.length
      ? `The correct answer is: ${correctTexts.join('; ')}.`
      : 'Detailed explanation not available.';
  }

  async function downloadCertificate(targetData = data) {
    const certData = targetData || data;
    const certAttempt = certData?.attempt || a;
    if (!certAttempt?.feedback) {
      setFeedbackError('');
      setFeedbackModalOpen(true);
      return;
    }
    const [{ jsPDF }, QRCode, sealBytes] = await Promise.all([
      import('jspdf'),
      import('qrcode'),
      fetch('/verified-seal.png')
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((buf) => (buf ? new Uint8Array(buf) : null))
        .catch(() => null),
    ]);
    const p = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = 297;
    const pageH = 210;
    const total = certData.total || certAttempt.total || certData.questions.length;
    const pct = total ? Math.round((certAttempt.score / total) * 100) : 0;
    const verifyId = certAttempt.verifyId || `${certAttempt.usn}-${certAttempt.submittedAt}`;
    const verifyUrl = `${window.location.origin}/verify?id=${encodeURIComponent(verifyId)}`;
    const qrDataUrl =
      certAttempt.qrCode ||
      (await QRCode.toDataURL(verifyUrl, {
        width: 280,
        margin: 1,
        color: { dark: '#0b253c', light: '#ffffff' },
      }));

    // Clean white base
    p.setFillColor(255, 255, 255);
    p.rect(0, 0, pageW, pageH, 'F');

    // Subtle side wave lines (left & right decorative accents)
    p.setDrawColor(235, 240, 244);
    p.setLineWidth(0.35);
    for (let k = 0; k < 6; k++) {
      const steps = 20;
      for (let s = 0; s < steps; s++) {
        const t1 = s / steps;
        const t2 = (s + 1) / steps;
        const y1 = 56 + t1 * 96;
        const y2 = 56 + t2 * 96;
        const xL1 = 12 + k * 4.2 + Math.sin(t1 * Math.PI * 1.4 + k * 0.25) * 6.5;
        const xL2 = 12 + k * 4.2 + Math.sin(t2 * Math.PI * 1.4 + k * 0.25) * 6.5;
        p.line(xL1, y1, xL2, y2);

        const xR1 = pageW - 12 - k * 4.2 - Math.sin(t1 * Math.PI * 1.4 + k * 0.25) * 6.5;
        const xR2 = pageW - 12 - k * 4.2 - Math.sin(t2 * Math.PI * 1.4 + k * 0.25) * 6.5;
        p.line(xR1, y1, xR2, y2);
      }
    }

    // Thin lime outer border frame (10mm inset)
    p.setDrawColor(154, 219, 52);
    p.setLineWidth(0.55);
    p.rect(10, 10, pageW - 20, pageH - 20);

    // Top-left geometric corner ribbons (lime + deep navy)
    p.setFillColor(163, 230, 53);
    p.triangle(0, 0, 54, 0, 0, 54, 'F');
    p.setFillColor(11, 37, 60);
    p.triangle(0, 14, 34, 0, 0, 44, 'F');
    p.triangle(14, 0, 38, 0, 0, 38, 'F');
    p.setFillColor(163, 230, 53);
    p.triangle(20, 0, 34, 0, 16, 18, 'F');
    p.setFillColor(11, 37, 60);
    p.triangle(0, 36, 22, 16, 0, 48, 'F');

    // Bottom-right geometric corner ribbons (lime + deep navy)
    p.setFillColor(163, 230, 53);
    p.triangle(pageW, pageH, pageW - 60, pageH, pageW, pageH - 58, 'F');
    p.setFillColor(255, 255, 255);
    p.triangle(pageW - 44, pageH, pageW - 36, pageH, pageW - 36, pageH - 12, 'F');
    p.setFillColor(11, 37, 60);
    p.triangle(pageW, pageH - 12, pageW - 42, pageH, pageW, pageH - 50, 'F');
    p.setFillColor(163, 230, 53);
    p.triangle(pageW - 56, pageH, pageW - 34, pageH - 22, pageW - 30, pageH, 'F');
    p.setFillColor(11, 37, 60);
    p.triangle(pageW, pageH - 34, pageW - 24, pageH - 10, pageW, pageH - 52, 'F');

    // Top header: Big HKBK + College of Engineering below + Dept of CSE on right | Agile Assessment AI
    p.setFont('helvetica', 'bold');
    p.setTextColor(11, 37, 60);
    p.setFontSize(22);
    p.text('HKBK', 71, 26, { align: 'center' });
    p.setTextColor(55, 65, 81);
    p.setFontSize(5.2);
    p.text('COLLEGE OF ENGINEERING', 71, 30.8, { align: 'center' });

    p.setDrawColor(156, 163, 175);
    p.setLineWidth(0.35);
    p.line(90, 18.5, 90, 33);

    p.setFont('helvetica', 'bold');
    p.setTextColor(31, 41, 55);
    p.setFontSize(7.4);
    p.text('DEPARTMENT OF', 94, 21.8);
    p.text('COMPUTER SCIENCE', 94, 25.8);
    p.text('AND ENGINEERING', 94, 29.8);

    p.setDrawColor(107, 114, 128);
    p.setLineWidth(0.45);
    p.line(136, 17, 136, 35);

    // Small geometric emblem mark for Agile Assessment AI
    p.setFillColor(11, 37, 60);
    p.circle(147, 26, 5, 'F');
    p.setFillColor(163, 230, 53);
    p.triangle(144.2, 27.8, 147, 22.8, 149.8, 27.8, 'F');

    p.setFont('helvetica', 'bold');
    p.setTextColor(17, 24, 39);
    p.setFontSize(13);
    p.text('Agile Assessment AI', 155, 25);
    p.setFont('helvetica', 'normal');
    p.setTextColor(75, 85, 99);
    p.setFontSize(7.2);
    p.text('BCS501 · SEPM ASSESSMENT', 155, 30.2);

    // Candidate verification photo on top-right
    if (certAttempt.photo) {
      const imgFormat = certAttempt.photo.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      p.setDrawColor(11, 37, 60);
      p.setLineWidth(0.55);
      p.rect(252, 16, 27, 27);
      p.addImage(certAttempt.photo, imgFormat, 252.8, 16.8, 25.4, 25.4);
      p.setFont('helvetica', 'bold');
      p.setTextColor(75, 85, 99);
      p.setFontSize(6.5);
      p.text('CANDIDATE PHOTO', 265.5, 46.8, { align: 'center' });
    }

    // Main title: CERTIFICATE
    p.setFont('helvetica', 'bold');
    p.setTextColor(17, 24, 39);
    p.setFontSize(34);
    p.text('CERTIFICATE', pageW / 2, 60, { align: 'center' });

    // Side lime lines + slanted lime ribbon banner: OF COMPLETION
    p.setDrawColor(163, 230, 53);
    p.setLineWidth(0.75);
    p.line(68, 69.5, 94, 69.5);
    p.line(203, 69.5, 229, 69.5);

    p.setFillColor(179, 236, 66);
    p.triangle(98, 65, 204, 65, 94, 74, 'F');
    p.triangle(204, 65, 200, 74, 94, 74, 'F');

    p.setFont('helvetica', 'bold');
    p.setTextColor(17, 24, 39);
    p.setFontSize(11);
    p.text('O F   C O M P L E T I O N', pageW / 2, 71, { align: 'center' });

    // Recipient intro + italic serif name
    p.setFont('helvetica', 'normal');
    p.setTextColor(55, 65, 81);
    p.setFontSize(11.5);
    p.text('This is to certify that', pageW / 2, 85, { align: 'center' });

    p.setFont('times', 'bolditalic');
    p.setTextColor(11, 37, 60);
    p.setFontSize(26);
    p.text(certAttempt.name, pageW / 2, 98, { align: 'center' });

    // Lime rule below name
    p.setDrawColor(163, 230, 53);
    p.setLineWidth(0.55);
    p.line(66, 102.5, 231, 102.5);

    p.setFont('helvetica', 'bold');
    p.setTextColor(55, 65, 81);
    p.setFontSize(9.5);
    p.text(`USN: ${certAttempt.usn}   |   Section: ${certAttempt.section}`, pageW / 2, 108.5, {
      align: 'center',
    });

    // Assessment completion statement
    p.setFont('helvetica', 'normal');
    p.setTextColor(31, 41, 55);
    p.setFontSize(11);
    p.text(
      'has successfully completed the Software Engineering and Project Management (BCS501)',
      pageW / 2,
      117.5,
      { align: 'center' }
    );
    p.text(
      'assessment at the Department of Computer Science and Engineering,',
      pageW / 2,
      123.5,
      { align: 'center' }
    );
    p.text(
      `HKBK College of Engineering, Bengaluru, with a verified score of ${certAttempt.score} / ${total} (${pct}%).`,
      pageW / 2,
      129.5,
      { align: 'center' }
    );

    const issuedDate = new Date(certAttempt.submittedAt).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    // Date & Location row with simple drawn icons
    const rowY = 141.5;
    p.setDrawColor(11, 37, 60);
    p.setLineWidth(0.45);
    p.rect(103, rowY - 3.6, 4.2, 4.2);
    p.line(103, rowY - 2.2, 107.2, rowY - 2.2);
    p.setFont('helvetica', 'bold');
    p.setTextColor(17, 24, 39);
    p.setFontSize(10);
    p.text(issuedDate, 110, rowY);

    p.setDrawColor(156, 163, 175);
    p.setLineWidth(0.4);
    p.line(154, rowY - 4, 154, rowY + 1.5);

    p.setFillColor(11, 37, 60);
    p.circle(162, rowY - 2.3, 1.5, 'F');
    p.triangle(160.7, rowY - 1.6, 163.3, rowY - 1.6, 162, rowY + 0.6, 'F');
    p.text('Bengaluru', 166, rowY);

    // Center uploaded verified seal (no repeated course/dept/college text beside it)
    if (sealBytes) {
      p.addImage(sealBytes, 'PNG', 133.5, 149, 30, 27.4);
    } else {
      p.setDrawColor(0, 140, 60);
      p.setLineWidth(1.1);
      p.circle(148.5, 163, 12);
      p.setFont('helvetica', 'bold');
      p.setTextColor(0, 140, 60);
      p.setFontSize(7.5);
      p.text('VERIFIED', 148.5, 164, { align: 'center' });
    }
    p.setFont('helvetica', 'bold');
    p.setTextColor(0, 107, 54);
    p.setFontSize(7.5);
    p.text('DIGITALLY SIGNED & VERIFIED', 148.5, 181.5, { align: 'center' });

    // Bottom-right QR code (left of the corner ribbon)
    p.setDrawColor(11, 37, 60);
    p.setLineWidth(0.35);
    p.rect(213, 149, 28, 28);
    p.addImage(qrDataUrl, 'PNG', 213.8, 149.8, 26.4, 26.4);
    p.setFillColor(17, 24, 39);
    p.roundedRect(216.5, 178.5, 21, 4.5, 1, 1, 'F');
    p.setFont('helvetica', 'bold');
    p.setTextColor(255, 255, 255);
    p.setFontSize(5.8);
    p.text('SCAN TO VERIFY', 227, 181.6, { align: 'center' });

    // Bottom-left certificate ID & issued date
    p.setFont('helvetica', 'normal');
    p.setTextColor(75, 85, 99);
    p.setFontSize(7.8);
    p.text(`Certificate ID: ${verifyId}   |   Issued: ${issuedDate}`, 24, 189);

    p.save(`${certAttempt.usn}-certificate.pdf`);
  }

  function handleCertificateClick() {
    if (a?.feedback) {
      downloadCertificate();
      return;
    }
    setFeedbackError('');
    setFeedbackModalOpen(true);
  }

  function toggleFeedbackArea(area) {
    setFeedbackAreas((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  }

  async function submitFeedback(e) {
    e.preventDefault();
    setFeedbackError('');
    if (!feedbackRating || feedbackRating < 1 || feedbackRating > 5) {
      setFeedbackError('Please select a rating from 1 to 5.');
      return;
    }
    if (!feedbackHelpfulness) {
      setFeedbackError('Please select how helpful this NPTEL content was for placement readiness.');
      return;
    }
    if (feedbackAreas.length === 0) {
      setFeedbackError('Please select at least one area where the NPTEL content helped you.');
      return;
    }
    const comment = feedbackComment.trim();
    if (comment.length < 5) {
      setFeedbackError('Please write a brief note (at least 5 characters) on how it has helped you.');
      return;
    }

    setFeedbackBusy(true);
    try {
      const res = await call('feedback', {
        overallRating: feedbackRating,
        placementHelpfulness: feedbackHelpfulness,
        helpedAreas: feedbackAreas,
        howItHelped: comment,
      });
      if (res.questions) {
        apply(res);
      } else {
        setCertLookup(res);
      }
      setFeedbackModalOpen(false);
      await downloadCertificate(res);
    } catch (err) {
      setFeedbackError(err.message);
    } finally {
      setFeedbackBusy(false);
    }
  }

  async function lookupCertificateByUsn(e) {
    e.preventDefault();
    setCertLookupError('');
    setCertLookup(null);
    const usn = certUsn.trim().toUpperCase();
    if (!/^\d[A-Z]{2}\d{2}[A-Z]{2}\d{3}$/.test(usn)) {
      setCertLookupError('Enter a valid USN (e.g. 1HK23CS001).');
      return;
    }
    setCertLookupBusy(true);
    try {
      const res = await call('certificate-lookup', { usn });
      setCertLookup(res);
      if (res.feedbackRequired) {
        setFeedbackError('');
        setFeedbackModalOpen(true);
      } else {
        await downloadCertificate(res);
      }
    } catch (err) {
      setCertLookupError(err.message);
    } finally {
      setCertLookupBusy(false);
    }
  }

  async function downloadReport() {
    const { jsPDF } = await import('jspdf');
    const p = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const total = data.total || a.total || data.questions.length;
    const pct = total ? Math.round((a.score / total) * 100) : 0;

    p.setTextColor(0, 107, 54);
    p.setFont('helvetica', 'bold');
    p.setFontSize(18);
    p.text('HKBK College of Engineering', 16, 20);
    p.setTextColor(17, 24, 39);
    p.setFontSize(13.5);
    p.text('BCS501 · Software Engineering and Project Management — Report', 16, 28);

    p.setFont('helvetica', 'normal');
    p.setFontSize(10.5);
    const meta = [
      `Student: ${a.name} (${a.usn}) · Section ${a.section}`,
      `Score: ${a.score}/${total} (${pct}%) · Submission: ${a.reason} · Security Events: ${(a.violations || []).length}`,
      `Submitted: ${new Date(a.submittedAt).toLocaleString()}`,
    ];
    let y = 37;
    for (const line of meta) {
      p.text(line, 16, y);
      y += 6;
    }
    p.setDrawColor(0, 107, 54);
    p.line(16, y, 194, y);
    y += 8;

    data.questions.forEach((item, idx) => {
      const outcome = getQuestionOutcome(item);
      const pickedIds = a.answers[item._id] || [];
      const userAns = optionTexts(item, pickedIds).join('; ') || 'Skipped';
      const correctAns = optionTexts(item, item.correct).join('; ');
      const detail = getDetailedExplanation(item);

      const qLines = p.splitTextToSize(`Q${idx + 1}. ${item.question}`, 176);
      const optLinesList = item.options.map((o) => {
        const isSelected = pickedIds.includes(o.id);
        const isCorrect = item.correct.includes(o.id);
        const flags = [];
        if (isSelected) flags.push('Selected');
        if (isCorrect) flags.push('Correct');
        const tag = flags.length ? ` [${flags.join(', ')}]` : '';
        return {
          isCorrect,
          isSelected,
          lines: p.splitTextToSize(`  ${o.id}) ${o.text}${tag}`, 172),
        };
      });
      const uLines = p.splitTextToSize(`Your Selection (${outcome}): ${userAns}`, 176);
      const cLines = p.splitTextToSize(`Actual Correct Answer: ${correctAns}`, 176);
      const dLines = p.splitTextToSize(`Detailed Answer: ${detail}`, 176);

      const totalOptionLines = optLinesList.reduce((acc, o) => acc + o.lines.length, 0);
      const blockHeight =
        (qLines.length + totalOptionLines + uLines.length + cLines.length + dLines.length) * 4.6 + 10;

      if (y + blockHeight > 282) {
        p.addPage();
        y = 18;
      }

      p.setFont('helvetica', 'bold');
      p.setTextColor(17, 24, 39);
      p.setFontSize(10);
      p.text(qLines, 16, y);
      y += qLines.length * 4.6 + 1.5;

      p.setFont('helvetica', 'normal');
      p.setFontSize(9.5);
      for (const opt of optLinesList) {
        if (opt.isCorrect) {
          p.setTextColor(0, 107, 54);
        } else if (opt.isSelected) {
          p.setTextColor(153, 27, 27);
        } else {
          p.setTextColor(55, 65, 81);
        }
        p.text(opt.lines, 16, y);
        y += opt.lines.length * 4.5;
      }
      y += 1;

      p.setFont('helvetica', 'bold');
      p.setTextColor(
        outcome === 'Correct' ? 0 : 153,
        outcome === 'Correct' ? 107 : 27,
        outcome === 'Correct' ? 54 : 27
      );
      p.text(uLines, 16, y);
      y += uLines.length * 4.6;

      p.setTextColor(0, 107, 54);
      p.text(cLines, 16, y);
      y += cLines.length * 4.6;

      p.setFont('helvetica', 'normal');
      p.setTextColor(31, 41, 55);
      p.text(dLines, 16, y);
      y += dLines.length * 4.6 + 5;

      p.setDrawColor(229, 231, 235);
      p.line(16, y - 2, 194, y - 2);
    });

    p.save(`${a.usn}-assessment-report.pdf`);
  }

  function renderScheduleBanner() {
    if (!schedule) {
      return (
        <div className="schedule-banner warn">
          <strong>Checking assessment schedule…</strong>
        </div>
      );
    }
    if (liveScheduleStatus === 'unconfigured') {
      return (
        <div className="schedule-banner warn">
          <strong>Assessment Not Scheduled Yet</strong>
          <p style={{ margin: '6px 0 0' }}>
            The administrator has not set the exam start date and time yet. The assessment cannot
            start until it is scheduled.
          </p>
        </div>
      );
    }
    if (liveScheduleStatus === 'upcoming') {
      return (
        <div className="schedule-banner">
          <small>TIME REMAINING TO START EXAM</small>
          <div className="countdown">{formatDuration(schedule.startAt - nowMs)}</div>
          <p className="muted" style={{ margin: 0 }}>
            Scheduled window: {new Date(schedule.startAt).toLocaleString()} –{' '}
            {new Date(schedule.endAt).toLocaleTimeString()} (50 minutes)
          </p>
        </div>
      );
    }
    if (liveScheduleStatus === 'live') {
      return (
        <div className="schedule-banner">
          <small>ASSESSMENT WINDOW LIVE · CLOSES IN</small>
          <div className="countdown">{formatDuration(schedule.endAt - nowMs)}</div>
          <p className="muted" style={{ margin: 0 }}>
            Ends at {new Date(schedule.endAt).toLocaleString()}. Results unlock after the 50-minute
            window completes.
          </p>
        </div>
      );
    }
    return (
      <div className="schedule-banner warn">
        <strong>Assessment Window Ended</strong>
        <p style={{ margin: '6px 0 0' }}>
          The scheduled 50-minute window ended at {new Date(schedule.endAt).toLocaleString()}. Wait
          for the administrator to schedule a new session.
        </p>
      </div>
    );
  }

  const filtered = rows
    .filter((r) => section === 'all' || r.section === section)
    .sort((x, y) =>
      sort === 'usn'
        ? x.usn.localeCompare(y.usn)
        : (y.score ?? -1) - (x.score ?? -1) || x.usn.localeCompare(y.usn)
    );

  function csv() {
    const fields = [
      'name',
      'email',
      'usn',
      'section',
      'score',
      'status',
      'reason',
      'startDateTime',
      'endDateTime',
      'warningsCount',
      'feedbackRating',
      'feedbackHelpfulness',
      'feedbackAreas',
      'feedbackComment',
      'violations',
    ];
    const valueFor = (r, k) => {
      if (k === 'startDateTime') return formatDateTime(r.startedAt);
      if (k === 'endDateTime') {
        return r.submittedAt ? formatDateTime(r.submittedAt) : 'In Progress';
      }
      if (k === 'warningsCount') return (r.violations || []).length;
      if (k === 'feedbackRating') return r.feedback?.overallRating ?? '';
      if (k === 'feedbackHelpfulness') return r.feedback?.placementHelpfulness ?? '';
      if (k === 'feedbackAreas') return (r.feedback?.helpedAreas || []).join('; ');
      if (k === 'feedbackComment') return r.feedback?.howItHelped ?? '';
      return r[k];
    };
    const cell = (v) =>
      '"' +
      String(v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v)
        .replace(/^[=+\-@]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const blob = new Blob(
      [fields.join(',') + '\n' + filtered.map((r) => fields.map((k) => cell(valueFor(r, k))).join(',')).join('\n')],
      { type: 'text/csv' }
    );
    const url = URL.createObjectURL(blob);
    const el = document.createElement('a');
    el.href = url;
    el.download = 'student-results.csv';
    el.click();
    URL.revokeObjectURL(url);
  }

  const feedbackRows = filtered.filter((r) => r.feedback);
  const avgFeedbackRating = feedbackRows.length
    ? (
        feedbackRows.reduce((sum, r) => sum + (Number(r.feedback.overallRating) || 0), 0) /
        feedbackRows.length
      ).toFixed(1)
    : '—';
  const helpedCount = feedbackRows.filter(
    (r) =>
      r.feedback.placementHelpfulness === 'Significantly helped' ||
      r.feedback.placementHelpfulness === 'Moderately helped'
  ).length;
  const areaCounts = {};
  for (const r of feedbackRows) {
    for (const area of r.feedback.helpedAreas || []) {
      areaCounts[area] = (areaCounts[area] || 0) + 1;
    }
  }
  const topFeedbackArea =
    Object.entries(areaCounts).sort((x, y) => y[1] - x[1])[0]?.[0] || '—';

  return (
    <>
      <header>
        <strong>
          Agile Assessment <em>AI</em>
        </strong>
        <span>HKBK College of Engineering · BCS501</span>
        {view !== 'exam' && (
          <nav>
            <button
              className="plain"
              onClick={() => {
                V('home');
                E('');
                loadSchedule();
              }}
            >
              Home
            </button>
            <button
              className="outline"
              onClick={() => {
                V('login');
                E('');
              }}
            >
              Admin login
            </button>
          </nav>
        )}
      </header>

      <main className={view === 'exam' ? 'exam' : ''}>
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}

        {view === 'home' && (
          <>
            {renderScheduleBanner()}
            <section className="hero">
              <div>
                <small>HKBK COLLEGE OF ENGINEERING · BCS501</small>
                <h1>
                  Assess. Learn.
                  <br />
                  <em>Improve.</em>
                </h1>
                <p>
                  Software Engineering and Project Management assessment platform. Capture your
                  verification photo, complete the 50-minute test, and unlock your full report and
                  digitally verified certificate once the 50-minute window ends.
                </p>
                <button
                  disabled={liveScheduleStatus !== 'live'}
                  onClick={() => {
                    V('register');
                    E('');
                  }}
                >
                  {liveScheduleStatus === 'live'
                    ? 'Start assessment →'
                    : liveScheduleStatus === 'upcoming'
                      ? `Starts in ${formatDuration(schedule.startAt - nowMs)}`
                      : liveScheduleStatus === 'ended'
                        ? 'Assessment ended'
                        : 'Waiting for admin schedule'}
                </button>
              </div>
              <div className="art">
                <div>AGILE ASSESSMENT AI · BCS501</div>
                <h2>
                  50 questions.
                  <br />
                  50-minute window.
                </h2>
                <div className="bar">
                  <i style={{ width: '65%' }} />
                </div>
                <p>Live camera proctoring · QR verified certificate</p>
              </div>
            </section>
            <section className="features">
              {[
                'Scheduled 50-min window',
                'Results after 50 min',
                'Live camera monitor',
                'QR digital certificate',
              ].map((x, i) => (
                <article key={x}>
                  <small>0{i + 1}</small>
                  <h3>{x}</h3>
                </article>
              ))}
            </section>

            <section className="panel" style={{ marginTop: 28 }}>
              <div className="split">
                <div>
                  <h2 style={{ margin: '0 0 6px' }}>Download Your Certificate</h2>
                  <p className="muted" style={{ margin: 0 }}>
                    Already completed the assessment? Enter your USN to download your digitally
                    verified certificate.
                  </p>
                </div>
              </div>
              <form onSubmit={lookupCertificateByUsn} style={{ marginTop: 14 }}>
                <div className="actions">
                  <input
                    value={certUsn}
                    onChange={(e) => setCertUsn(e.target.value.toUpperCase())}
                    placeholder="Enter USN (e.g. 1HK23CS001)"
                    maxLength={12}
                    required
                    style={{ flex: '1 1 240px', maxWidth: 320 }}
                  />
                  <button type="submit" disabled={certLookupBusy}>
                    {certLookupBusy ? 'Checking USN…' : 'Get Certificate'}
                  </button>
                </div>
              </form>
              {certLookupError && (
                <p role="alert" className="alert" style={{ marginTop: 12, marginBottom: 0 }}>
                  {certLookupError}
                </p>
              )}
              {certLookup?.attempt && (
                <div className="feedback-banner" style={{ marginTop: 14, marginBottom: 0 }}>
                  <div className="split">
                    <div>
                      <strong>{certLookup.attempt.name}</strong> ({certLookup.attempt.usn} · Section{' '}
                      {certLookup.attempt.section}) — Score:{' '}
                      <strong>
                        {certLookup.attempt.score} / {certLookup.total}
                      </strong>
                    </div>
                    <div className="actions">
                      <button
                        type="button"
                        onClick={() => {
                          if (certLookup.attempt.feedback) {
                            downloadCertificate(certLookup);
                          } else {
                            setFeedbackError('');
                            setFeedbackModalOpen(true);
                          }
                        }}
                      >
                        {certLookup.attempt.feedback
                          ? 'Download Certificate PDF'
                          : 'Complete Feedback & Download'}
                      </button>
                      {certLookup.attempt.verifyId && (
                        <a
                          className="btn-link outline"
                          href={`/verify?id=${encodeURIComponent(certLookup.attempt.verifyId)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Verify Page
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {view === 'register' && (
          <section className="panel narrow">
            {renderScheduleBanner()}
            <h2>Student registration</h2>
            <form onSubmit={start}>
              <label>
                Full name
                <input name="name" required maxLength={100} />
              </label>
              <label>
                College email
                <input name="email" type="email" placeholder="name@hkbk.edu.in" required />
              </label>
              <label>
                USN
                <input name="usn" required placeholder="1HK23CS001" />
              </label>
              <label>
                Section
                <select name="section">
                  {['A', 'B', 'C'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>

              <div className="camera-box">
                <strong>Candidate Photo & Live Camera Verification (Required)</strong>
                <small className="muted">
                  Allow camera access and capture one photo for your certificate. Your camera stays
                  visible during the exam without recording.
                </small>
                {cameraErr && <p className="alert">{cameraErr}</p>}
                {cameraOn && !photo && (
                  <video ref={regVideoRef} autoPlay playsInline muted className="camera-preview" />
                )}
                {photo && (
                  <img src={photo} alt="Captured candidate" className="camera-preview" />
                )}
                <div className="actions">
                  {!cameraOn && !photo && (
                    <button type="button" className="outline" onClick={() => enableCamera()}>
                      Allow Camera
                    </button>
                  )}
                  {cameraOn && !photo && (
                    <button type="button" onClick={capturePhotoFromVideo}>
                      Capture Photo
                    </button>
                  )}
                  {photo && (
                    <button type="button" className="outline" onClick={() => enableCamera()}>
                      Retake Photo
                    </button>
                  )}
                </div>
              </div>

              <p>
                60 seconds per question within the 50-minute exam window. Each question must be
                answered or skipped. Results and certificates release after the 50-minute window
                ends.
              </p>
              <label className="check">
                <input type="checkbox" required /> I accept the exam rules.
              </label>
              <button disabled={busy || liveScheduleStatus !== 'live'}>
                {liveScheduleStatus === 'live'
                  ? 'Enter fullscreen & start'
                  : liveScheduleStatus === 'upcoming'
                    ? `Starts in ${formatDuration(schedule.startAt - nowMs)}`
                    : 'Assessment closed'}
              </button>
            </form>
          </section>
        )}

        {view === 'exam' && q && (
          <>
            <div className="exam-watermark-layer" aria-hidden="true">
              {Array.from({ length: 18 }).map((_, idx) => (
                <span key={idx} className="exam-watermark-item">
                  {a.email} · {a.usn} · LIVE
                </span>
              ))}
            </div>
            <section className="panel exam-panel-wrap">
              <div className="live-bar">
                <span className="live-pill">
                  <i className="live-dot" /> LIVE PROCTORED ASSESSMENT · AI-SHIELD ACTIVE
                </span>
                <span>
                  {a.email} · {a.usn}
                </span>
              </div>
              <div className="split">
                <small>
                  QUESTION {a.index + 1} / {data.total}
                </small>
                <strong>
                  {seconds}s Q · {formatDuration(examSeconds * 1000)} Exam ·{' '}
                  {(a.violations || []).length}/5 warnings
                </strong>
              </div>
              <div className="bar">
                <i style={{ width: `${((a.index + 1) / data.total) * 100}%` }} />
              </div>
              {!examFocused && !warning && (
                <div className="focus-shield">
                  Live exam paused: click inside this assessment window to view the question.
                </div>
              )}
              <div className={!examFocused || warning ? 'exam-obscured' : ''}>
                <small>{q.type === 'mcq' ? 'SELECT ONE ANSWER' : 'SELECT ALL CORRECT ANSWERS'}</small>
                <div style={{ margin: '12px 0 14px' }}>
                  <ProtectedCanvasText
                    text={q.question}
                    watermark={`${a.email} · ${a.usn}`}
                    fontSize={19}
                    fontWeight="700"
                    lineHeight={27}
                  />
                </div>
                {q.image && <img className="diagram" src={q.image} alt="UML diagram" />}
                {q.options.map((o) => (
                  <label className={'option ' + (selected.includes(o.id) ? 'chosen' : '')} key={o.id}>
                    <input
                      type={q.type === 'mcq' ? 'radio' : 'checkbox'}
                      name="option"
                      checked={selected.includes(o.id)}
                      onChange={() => {
                        const next =
                          q.type === 'mcq'
                            ? [o.id]
                            : selected.includes(o.id)
                              ? selected.filter((x) => x !== o.id)
                              : [...selected, o.id];
                        S(next);
                        act('answer', { id: q._id, selected: next });
                      }}
                    />
                    <span className="option-canvas">
                      <ProtectedCanvasText
                        text={o.text}
                        watermark={a.email}
                        fontSize={15}
                        fontWeight="400"
                        lineHeight={22}
                      />
                    </span>
                  </label>
                ))}
              </div>
              <p className="muted">
                {selected.length === 0
                  ? 'Select an option or click Skip to move to the next question.'
                  : isLastQuestion
                    ? 'Final question ready. Click Submit assessment to finish.'
                    : 'Answer saved. Click Next to proceed.'}
              </p>
              {isLastQuestion ? (
                <div className="split">
                  <button
                    className="outline"
                    disabled={busy}
                    onClick={() => {
                      if (confirm('Skip the final question and submit the assessment?')) {
                        act('submit', { skip: true });
                      }
                    }}
                  >
                    Skip & Submit
                  </button>
                  <button
                    disabled={busy || selected.length === 0}
                    onClick={() => {
                      if (confirm('Submit assessment now?')) {
                        act('submit', { selected });
                      }
                    }}
                  >
                    Submit assessment
                  </button>
                </div>
              ) : (
                <div className="split">
                  <button
                    className="outline"
                    disabled={busy}
                    onClick={() => act('answer', { id: q._id, selected: [], skip: true, next: true })}
                  >
                    Skip
                  </button>
                  <button
                    disabled={busy || selected.length === 0}
                    onClick={() => act('answer', { id: q._id, selected, next: true })}
                  >
                    Next →
                  </button>
                </div>
              )}
              {warning && (
                <div className="overlay">
                  <div className="panel narrow">
                    <h2>Security warning</h2>
                    <p>
                      {warning}. {(a.violations || []).length}/5 recorded. The fifth violation
                      submits the assessment.
                    </p>
                    <button
                      onClick={() => {
                        W('');
                        setExamFocused(true);
                        document.documentElement.requestFullscreen?.().catch(() => {});
                      }}
                    >
                      Continue assessment
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Always-on small round live camera widget (no recording) visible on mobile & desktop */}
            <div className="cam-floating" aria-label="Live camera monitor">
              <div className="cam-ring">
                {cameraOn ? (
                  <video ref={examVideoRef} autoPlay playsInline muted />
                ) : (
                  <button
                    type="button"
                    className="cam-retry"
                    onClick={() => enableCamera({ clearPhoto: false })}
                  >
                    Enable Cam
                  </button>
                )}
              </div>
              <span className="cam-pill">
                <i className="cam-dot" /> {cameraOn ? 'CAM ON' : 'CAM OFF'}
              </span>
            </div>
          </>
        )}

        {view === 'result' && a && data?.resultsLocked && (
          <section className="panel narrow">
            <span className="badge warn">Submitted · Results Locked</span>
            <h2>Assessment submitted successfully</h2>
            <p>
              <strong>{a.name}</strong> ({a.usn} · Section {a.section})
            </p>
            <p className="muted">
              Your score, detailed answer report, and certificate will unlock automatically when the
              50-minute exam timer ends, or immediately if declared early by the administrator.
            </p>
            <div className="schedule-banner">
              <small>RESULTS & CERTIFICATE UNLOCK IN</small>
              <div className="countdown">{formatDuration((data.resultsAt || nowMs) - nowMs)}</div>
              <p className="muted" style={{ margin: 0 }}>
                Unlock time: {data.resultsAt ? new Date(data.resultsAt).toLocaleString() : '—'}
              </p>
            </div>
            <button className="outline" disabled={busy} onClick={() => act('state')}>
              Check Unlock Status
            </button>
          </section>
        )}

        {view === 'result' && a && !data?.resultsLocked && (
          <>
            <section className="panel">
              <div className="verify-head">
                <div>
                  <small>ASSESSMENT SUBMITTED · {a.reason}</small>
                  <h1>
                    {a.score}
                    <em>/{totalQuestions}</em>
                  </h1>
                  <p>
                    {a.name} · {a.usn} · Section {a.section}
                  </p>
                  <p>
                    {totalQuestions ? Math.round((a.score / totalQuestions) * 100) : 0}% score ·{' '}
                    {(a.violations || []).length} security events
                  </p>
                </div>
                {a.photo && <img src={a.photo} alt={a.name} className="verify-photo" />}
              </div>
              <div className="actions">
                <button onClick={downloadReport}>Download report</button>
                <button className="outline" onClick={handleCertificateClick}>
                  {a.feedback ? 'Download certificate' : 'Feedback & Download certificate'}
                </button>
                {a.verifyId && (
                  <a
                    className="btn-link outline"
                    href={`/verify?id=${encodeURIComponent(a.verifyId)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View QR verification page
                  </a>
                )}
              </div>
              {a.feedback ? (
                <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>
                  <span className="badge ok" style={{ marginBottom: 0 }}>
                    Feedback Submitted ✓ ({a.feedback.overallRating}/5)
                  </span>{' '}
                  Your certificate is unlocked and ready to download.
                </p>
              ) : (
                <div className="feedback-banner" style={{ marginTop: 14, marginBottom: 0 }}>
                  <strong>Certificate Unlock Requirement:</strong> Before downloading your
                  certificate, please answer a few quick feedback questions on this{' '}
                  <strong>NPTEL Software Engineering</strong> content for placement readiness and
                  how it has helped you.
                </div>
              )}
            </section>
            <h2>Assessment report & detailed answers</h2>
            {data.questions.map((item, idx) => {
              const outcome = getQuestionOutcome(item);
              const badgeClass =
                outcome === 'Correct' ? 'ok' : outcome === 'Incorrect' ? 'bad' : 'warn';
              const pickedIds = a.answers[item._id] || [];
              const userAnswers = optionTexts(item, pickedIds);
              const correctAnswers = optionTexts(item, item.correct);
              const explanation = getDetailedExplanation(item);

              return (
                <details className="panel" key={item._id} open>
                  <summary>
                    Q{idx + 1}: {item.question}
                  </summary>
                  <div style={{ marginTop: 10 }}>
                    <span className={`badge ${badgeClass}`}>{outcome}</span>
                  </div>
                  {item.image && <img className="diagram" src={item.image} alt="Diagram" />}
                  <ul className="report-options">
                    {item.options.map((o) => {
                      const isSelected = pickedIds.includes(o.id);
                      const isCorrect = item.correct.includes(o.id);
                      const cls = isCorrect ? 'opt-correct' : isSelected ? 'opt-wrong' : '';
                      const labels = [];
                      if (isSelected) labels.push('Your selection');
                      if (isCorrect) labels.push('Correct answer');
                      return (
                        <li key={o.id} className={cls}>
                          <span>
                            <strong>{o.id})</strong> {o.text}
                          </span>
                          {labels.length > 0 && <span className="opt-tag">{labels.join(' · ')}</span>}
                        </li>
                      );
                    })}
                  </ul>
                  <p>
                    <strong>Your selected answer:</strong> {userAnswers.join('; ') || 'Skipped'}
                  </p>
                  <p>
                    <strong>Actual correct answer:</strong> {correctAnswers.join('; ')}
                  </p>
                  <div className="explain-box">
                    <strong>{ai[item._id] ? 'AI detailed answer:' : 'Detailed answer:'}</strong>
                    <p style={{ margin: '6px 0 0' }}>{explanation}</p>
                  </div>
                  {data.aiConfigured && (
                    <p>
                      <button
                        className="outline"
                        disabled={aiStatus[item._id] === 'loading'}
                        onClick={async () => {
                          try {
                            setAiStatus((x) => ({ ...x, [item._id]: 'loading' }));
                            const j = await call('ai', { id: item._id });
                            I((x) => ({ ...x, [item._id]: j.explanation }));
                            setAiStatus((x) => ({ ...x, [item._id]: 'done' }));
                          } catch (err) {
                            setAiStatus((x) => ({ ...x, [item._id]: err.message }));
                          }
                        }}
                      >
                        {aiStatus[item._id] === 'loading'
                          ? 'Generating AI explanation…'
                          : ai[item._id]
                            ? 'Regenerate AI explanation'
                            : 'Explain with AI'}
                      </button>
                    </p>
                  )}
                  {aiStatus[item._id] &&
                    aiStatus[item._id] !== 'loading' &&
                    aiStatus[item._id] !== 'done' && (
                      <p className="muted">
                        AI note: {aiStatus[item._id]} (showing stored explanation).
                      </p>
                    )}
                </details>
              );
            })}
          </>
        )}

        {view === 'login' && (
          <section className="panel narrow">
            <h2>Administrator login</h2>
            <form onSubmit={admin}>
              <label>
                Password
                <input type="password" name="password" required />
              </label>
              <button disabled={busy}>Sign in</button>
            </form>
          </section>
        )}

        {view === 'admin' && (
          <>
            <div className="split" style={{ marginBottom: 16 }}>
              <div className="admin-tabs" style={{ marginBottom: 0 }}>
                <button
                  type="button"
                  className={`admin-tab ${adminTab === 'overview' ? 'active' : ''}`}
                  onClick={() => setAdminTab('overview')}
                >
                  Overview & Student Records
                </button>
                <button
                  type="button"
                  className={`admin-tab ${adminTab === 'stream' ? 'active' : ''}`}
                  onClick={() => setAdminTab('stream')}
                >
                  Live Camera Stream Wall (
                  {adminTab === 'stream'
                    ? liveStreams.length
                    : rows.filter((r) => r.status === 'active').length}
                  )
                </button>
              </div>
              <button
                className="outline"
                onClick={async () => {
                  await call('logout');
                  R([]);
                  setLiveStreams([]);
                  setAdminTab('overview');
                  E('');
                  V('home');
                  loadSchedule();
                }}
              >
                Sign out
              </button>
            </div>

            {adminTab === 'stream' && (
              <section className="panel">
                <div className="split">
                  <div>
                    <h2>Live Student Camera Stream (No MongoDB)</h2>
                    <p className="muted" style={{ margin: 0 }}>
                      Real-time in-memory stream of all active students taking the exam (zero
                      MongoDB reads/writes).
                    </p>
                  </div>
                  <div className="actions">
                    <span
                      className={`badge ${streamStatus === 'sse' || streamStatus === 'snapshot' ? 'ok' : 'warn'}`}
                      style={{ marginBottom: 0 }}
                    >
                      {streamStatus === 'sse'
                        ? 'LIVE SSE CONNECTED · NO DB'
                        : streamStatus === 'snapshot'
                          ? 'LIVE STREAM POLLING · NO DB'
                          : streamStatus === 'paused'
                            ? 'STREAM PAUSED'
                            : 'CONNECTING…'}
                    </span>
                    <button
                      type="button"
                      className="outline"
                      onClick={() => setStreamPaused((x) => !x)}
                    >
                      {streamPaused ? 'Resume Stream' : 'Pause Stream'}
                    </button>
                  </div>
                </div>

                <div className="actions" style={{ marginTop: 14 }}>
                  <select value={section} onChange={(e) => F(e.target.value)}>
                    {['all', 'A', 'B', 'C'].map((x) => (
                      <option key={x} value={x}>
                        {x === 'all' ? 'All Sections' : `Section ${x}`}
                      </option>
                    ))}
                  </select>
                  <span className="muted">
                    Showing{' '}
                    <strong>
                      {liveStreams.filter((s) => section === 'all' || s.section === section).length}
                    </strong>{' '}
                    live student streams
                  </span>
                </div>

                <div className="feedback-banner" style={{ marginTop: 14, marginBottom: 0 }}>
                  <strong>Capacity & Architecture:</strong> Each live student sends a ~5 KB camera
                  frame every 4 seconds into server memory (~1.25 KB/s per student, 0 MongoDB
                  operations). A single persistent Node.js server handles ~150–300 concurrent
                  live-streamed students cleanly.
                </div>

                {liveStreams.filter((s) => section === 'all' || s.section === section).length === 0 ? (
                  <p className="muted" style={{ marginTop: 18, marginBottom: 0 }}>
                    No active students streaming right now
                    {section !== 'all' ? ` in Section ${section}` : ''}. Live camera feeds appear
                    here automatically as soon as students start the exam.
                  </p>
                ) : (
                  <div className="stream-grid">
                    {liveStreams
                      .filter((s) => section === 'all' || s.section === section)
                      .map((s) => {
                        const ageSec = Math.max(0, Math.round((streamNow - s.updatedAt) / 1000));
                        const hasAlert = !s.focused || !s.fullscreen || !s.camOn;
                        return (
                          <div key={s.usn} className={`stream-card ${hasAlert ? 'alert' : ''}`}>
                            <div className="stream-video-box">
                              {s.camOn && s.frame ? (
                                <img src={s.frame} alt={`${s.name} live feed`} />
                              ) : (
                                <div className="stream-placeholder">
                                  {s.camOn ? 'Waiting for first frame…' : 'CAMERA OFF'}
                                </div>
                              )}
                              <span className="stream-live-tag">
                                <i className="cam-dot" /> LIVE · {ageSec}s
                              </span>
                            </div>
                            <div>
                              <strong>{s.name}</strong>
                              <div className="muted" style={{ fontSize: 12 }}>
                                {s.usn} · Section {s.section}
                              </div>
                            </div>
                            <div className="stream-meta">
                              <span>
                                <strong>
                                  Q {Math.min((s.index || 0) + 1, s.total || 50)} / {s.total || 50}
                                </strong>
                              </span>
                              <span>Warnings: {s.warnings || 0}/5</span>
                            </div>
                            <div className="stream-meta">
                              <span
                                className={`badge ${s.camOn ? 'ok' : 'bad'}`}
                                style={{ marginBottom: 0 }}
                              >
                                {s.camOn ? 'CAM ON' : 'CAM OFF'}
                              </span>
                              <span
                                className={`badge ${s.focused && s.fullscreen ? 'ok' : 'warn'}`}
                                style={{ marginBottom: 0 }}
                              >
                                {!s.focused ? 'Focus Lost' : !s.fullscreen ? 'No Fullscreen' : 'Focused'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </section>
            )}

            {adminTab === 'overview' && (
              <>
            <section className="panel">
              <div className="split">
                <h2>Exam schedule (50-minute window)</h2>
              </div>
              <p className="muted">
                Students cannot start until a start date and time is set. The exam runs for 50
                minutes from the scheduled start, and results unlock after the 50 minutes end.
              </p>
              <p>
                <strong>Current status:</strong>{' '}
                {schedule?.configured
                  ? `${schedule.status.toUpperCase()} · ${new Date(schedule.startAt).toLocaleString()} → ${new Date(schedule.endAt).toLocaleString()}`
                  : 'NOT SCHEDULED'}
              </p>
              {schedule?.configured && (
                <p>
                  <strong>Results release:</strong>{' '}
                  {schedule.resultsDeclared
                    ? `DECLARED BY ADMIN (${schedule.resultsDeclaredAt ? new Date(schedule.resultsDeclaredAt).toLocaleString() : 'Now'})`
                    : Date.now() >= schedule.endAt
                      ? 'UNLOCKED (50-minute timer completed)'
                      : `LOCKED UNTIL ${new Date(schedule.endAt).toLocaleTimeString()} (or declare early below)`}
                </p>
              )}
              <div className="actions">
                <input
                  type="datetime-local"
                  value={scheduleInput}
                  onChange={(e) => setScheduleInput(e.target.value)}
                />
                <button disabled={busy} onClick={() => saveSchedule()}>
                  Save schedule
                </button>
                <button
                  type="button"
                  className="outline"
                  disabled={busy}
                  onClick={() => saveSchedule(Date.now())}
                >
                  Start now (50m)
                </button>
                <button
                  type="button"
                  className="outline"
                  disabled={busy}
                  onClick={clearSchedule}
                >
                  Clear schedule
                </button>
                {schedule?.configured && !schedule.resultsDeclared && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          'Declare results now for all submitted students before the 50-minute timer finishes?'
                        )
                      ) {
                        declareResults(true);
                      }
                    }}
                  >
                    Declare Results Now
                  </button>
                )}
                {schedule?.configured && schedule.resultsDeclared && Date.now() < schedule.endAt && (
                  <button
                    type="button"
                    className="outline"
                    disabled={busy}
                    onClick={() => declareResults(false)}
                  >
                    Revert to Timer Lock
                  </button>
                )}
              </div>
            </section>

            <section className="panel">
              <div className="split">
                <div>
                  <h2>Live Assessment Monitor</h2>
                  <p className="muted" style={{ margin: 0 }}>
                    Auto-refreshes every 5s. Shows active candidates taking the live assessment.
                  </p>
                </div>
                <span className="badge ok" style={{ marginBottom: 0 }}>
                  {filtered.filter((r) => r.status === 'active').length} Live Now
                </span>
              </div>
              {filtered.filter((r) => r.status === 'active').length === 0 ? (
                <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>
                  No active candidates in progress right now.
                </p>
              ) : (
                <div className="scroll" style={{ marginTop: 12 }}>
                  <table>
                    <thead>
                      <tr>
                        {['Name', 'USN', 'Section', 'Progress', 'Camera', 'Window', 'Warnings', 'Last Seen'].map(
                          (x) => (
                            <th key={x}>{x}</th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered
                        .filter((r) => r.status === 'active')
                        .map((r) => {
                          const ageSec = r.lastSeenAt
                            ? Math.max(0, Math.round((adminNow - r.lastSeenAt) / 1000))
                            : null;
                          return (
                            <tr key={r.usn}>
                              <td>{r.name}</td>
                              <td>{r.usn}</td>
                              <td>{r.section}</td>
                              <td>
                                Q {Math.min((r.index || 0) + 1, r.total || 50)} / {r.total || 50}
                              </td>
                              <td>
                                <span className={`badge ${r.camOn ? 'ok' : 'bad'}`} style={{ marginBottom: 0 }}>
                                  {r.camOn ? 'CAM ON' : 'CAM OFF'}
                                </span>
                              </td>
                              <td>
                                {r.liveFocused === false || r.liveFullscreen === false ? (
                                  <span className="badge warn" style={{ marginBottom: 0 }}>
                                    Alert
                                  </span>
                                ) : (
                                  <span className="badge ok" style={{ marginBottom: 0 }}>
                                    Focused
                                  </span>
                                )}
                              </td>
                              <td>{(r.violations || []).length}/5</td>
                              <td>{ageSec == null ? '—' : `${ageSec}s ago`}</td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="panel">
              <h2>Student records</h2>
              <div className="actions">
                <select value={section} onChange={(e) => F(e.target.value)}>
                  {['all', 'A', 'B', 'C'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <select value={sort} onChange={(e) => O(e.target.value)}>
                  <option value="rank">Score rank</option>
                  <option value="usn">USN order</option>
                </select>
                <button onClick={csv}>Export CSV</button>
                <button
                  className="outline"
                  onClick={async () => {
                    try {
                      E('');
                      const res = await call('admin-data');
                      R(res.rows);
                      if (res.serverNow) setAdminNow(res.serverNow);
                      if (res.schedule) setSchedule(res.schedule);
                    } catch (err) {
                      E(err.message);
                    }
                  }}
                >
                  Refresh
                </button>
              </div>
              <p>{filtered.length} students</p>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        'Name',
                        'USN',
                        'Section',
                        'Email',
                        'Score',
                        'Status',
                        'Start Time',
                        'End Time',
                        'Warnings',
                        'Feedback',
                      ].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => (
                      <tr key={r.usn}>
                        <td>{r.name}</td>
                        <td>{r.usn}</td>
                        <td>{r.section}</td>
                        <td>{r.email}</td>
                        <td>{r.score ?? '—'}</td>
                        <td>{r.status}</td>
                        <td>{formatDateTime(r.startedAt)}</td>
                        <td>{r.submittedAt ? formatDateTime(r.submittedAt) : 'In Progress'}</td>
                        <td>{(r.violations || []).length}</td>
                        <td>
                          {r.feedback
                            ? `${r.feedback.overallRating}/5 · ${r.feedback.placementHelpfulness}`
                            : 'Pending'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="panel">
              <div className="split">
                <div>
                  <h2>Student Feedback · NPTEL Placement Readiness</h2>
                  <p className="muted" style={{ margin: 0 }}>
                    Responses collected from students before certificate download on how the NPTEL
                    Software Engineering content helped their placement readiness.
                  </p>
                </div>
              </div>
              <div className="stats-grid">
                <div className="stat-card">
                  <small>FEEDBACK RESPONSES</small>
                  <strong>
                    {feedbackRows.length} / {filtered.length}
                  </strong>
                </div>
                <div className="stat-card">
                  <small>AVERAGE RATING</small>
                  <strong>{avgFeedbackRating} / 5</strong>
                </div>
                <div className="stat-card">
                  <small>HELPED PLACEMENT PREP</small>
                  <strong>
                    {feedbackRows.length
                      ? `${Math.round((helpedCount / feedbackRows.length) * 100)}%`
                      : '—'}
                  </strong>
                </div>
                <div className="stat-card">
                  <small>TOP STRENGTHENED AREA</small>
                  <strong style={{ fontSize: 15 }}>{topFeedbackArea}</strong>
                </div>
              </div>

              {feedbackRows.length === 0 ? (
                <p className="muted">
                  No student feedback submitted yet{section !== 'all' ? ` for Section ${section}` : ''}.
                </p>
              ) : (
                <div className="feedback-list">
                  {feedbackRows.map((r) => (
                    <div key={r.usn} className="feedback-card">
                      <div className="split">
                        <div>
                          <strong>{r.name}</strong> ({r.usn} · Section {r.section}) · Score:{' '}
                          <strong>{r.score ?? '—'}</strong>
                        </div>
                        <div className="actions">
                          <span className="badge ok" style={{ marginBottom: 0 }}>
                            Rating: {r.feedback.overallRating}/5
                          </span>
                          <span className="badge warn" style={{ marginBottom: 0 }}>
                            {r.feedback.placementHelpfulness}
                          </span>
                        </div>
                      </div>
                      <div className="tag-list">
                        {(r.feedback.helpedAreas || []).map((area) => (
                          <span key={area} className="tag">
                            {area}
                          </span>
                        ))}
                      </div>
                      <p style={{ margin: '8px 0 4px' }}>{r.feedback.howItHelped}</p>
                      <small className="muted">
                        Submitted:{' '}
                        {r.feedback.submittedAt
                          ? new Date(r.feedback.submittedAt).toLocaleString()
                          : '—'}
                      </small>
                    </div>
                  ))}
                </div>
              )}
            </section>
              </>
            )}
          </>
        )}
        {feedbackModalOpen && (
          <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="fb-title">
            <div className="panel modal-panel">
              <div className="split">
                <div>
                  <small>PRE-CERTIFICATE FEEDBACK</small>
                  <h2 id="fb-title" style={{ margin: '4px 0 6px' }}>
                    NPTEL Software Engineering · Placement Readiness
                  </h2>
                </div>
                <button
                  type="button"
                  className="plain"
                  disabled={feedbackBusy}
                  onClick={() => setFeedbackModalOpen(false)}
                >
                  ✕
                </button>
              </div>
              <p className="muted" style={{ marginTop: 0 }}>
                This assessment features <strong>NPTEL Software Engineering</strong> content
                curated for <strong>placement readiness</strong>. Before downloading your
                certificate, please share how this content has helped you.
              </p>
              {feedbackError && (
                <p role="alert" className="alert">
                  {feedbackError}
                </p>
              )}
              <form onSubmit={submitFeedback}>
                <div>
                  <strong style={{ display: 'block', marginBottom: 8 }}>
                    1. How would you rate this NPTEL Software Engineering content for placement
                    readiness? *
                  </strong>
                  <div className="rating-row">
                    {[
                      [1, '1 · Poor'],
                      [2, '2 · Fair'],
                      [3, '3 · Good'],
                      [4, '4 · Very Good'],
                      [5, '5 · Excellent'],
                    ].map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className={`rating-btn ${feedbackRating === val ? 'chosen' : ''}`}
                        onClick={() => setFeedbackRating(val)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label>
                  <strong>
                    2. How much did this NPTEL Software Engineering content help your placement
                    readiness? *
                  </strong>
                  <select
                    value={feedbackHelpfulness}
                    onChange={(e) => setFeedbackHelpfulness(e.target.value)}
                    required
                  >
                    <option value="">Select an option</option>
                    {PLACEMENT_HELPFULNESS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>

                <div>
                  <strong style={{ display: 'block', marginBottom: 6 }}>
                    3. Which placement-readiness skills did this NPTEL Software Engineering content
                    help strengthen? *
                  </strong>
                  {FEEDBACK_AREA_OPTIONS.map((area) => (
                    <label
                      key={area}
                      className={`option ${feedbackAreas.includes(area) ? 'chosen' : ''}`}
                      style={{ margin: '6px 0', padding: '10px 12px' }}
                    >
                      <input
                        type="checkbox"
                        checked={feedbackAreas.includes(area)}
                        onChange={() => toggleFeedbackArea(area)}
                      />
                      {area}
                    </label>
                  ))}
                </div>

                <label>
                  <strong>
                    4. How has this NPTEL Software Engineering content helped you prepare for
                    placements and technical interviews? *
                  </strong>
                  <textarea
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="Share how this NPTEL Software Engineering content improved your concepts or placement readiness..."
                    maxLength={1000}
                    required
                  />
                </label>

                <div className="actions">
                  <button type="submit" disabled={feedbackBusy}>
                    {feedbackBusy
                      ? 'Saving feedback & generating certificate…'
                      : 'Submit Feedback & Download Certificate'}
                  </button>
                  <button
                    type="button"
                    className="outline"
                    disabled={feedbackBusy}
                    onClick={() => setFeedbackModalOpen(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
      <footer>
        HKBK College of Engineering · Software Engineering and Project Management (BCS501)
      </footer>
    </>
  );
}
