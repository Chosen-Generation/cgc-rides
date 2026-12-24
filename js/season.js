// Seasonal touches. The Christmas look turns itself on from December 1 to January 6 (Saskatoon
// time) and off again afterwards; nobody has to remember. Each person can turn the snow off on
// their phone, and it never runs for people who've asked their phone for less motion.

const GREETING_KEY = "cgc-xmas-greeting-hidden";

// The church calendar, with a look, a gentle background effect and a short "burst" for happy moments:
//   Christmas      Dec 1 - Jan 6       lights + snow, gold star burst
//   New Year       Dec 31 - Jan 2      (Christmas look) fireworks
//   Thanksgiving   Fri-Mon of Canadian Thanksgiving (2nd Monday of October): falling leaves
//   Easter         Easter Sunday + Monday: soft golden light
const day = (y, m, d) => new Date(y, m, d);
const between = (date, a, b) => { const t = day(date.getFullYear(), date.getMonth(), date.getDate()); return t >= a && t <= b; };
/** Easter Sunday (Gregorian computus). */
export function easterSunday(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), dd = ((h + l - 7 * m + 114) % 31) + 1;
  return day(y, month - 1, dd);
}
/** Canadian Thanksgiving: the second Monday of October. */
export function thanksgiving(y) { const first = day(y, 9, 1); const mon = 1 + ((8 - first.getDay()) % 7); return day(y, 9, mon + 7); }

/** Everything about the season on a date, or null outside the seasons. */
export function seasonInfo(date = new Date()) {
  const y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
  if ((m === 11 && d === 31) || (m === 0 && d <= 2)) return { key: "newyear", look: "christmas", ambient: "snow", burst: "fireworks", hello: "Happy New Year" };
  if ((m === 11 && d >= 1) || (m === 0 && d <= 6)) return { key: "christmas", look: "christmas", ambient: "snow", burst: "star", hello: "Merry Christmas" };
  const tg = thanksgiving(y);
  if (between(date, day(y, 9, tg.getDate() - 3), tg)) return { key: "thanksgiving", look: "autumn", ambient: "leaves", burst: "leaves", hello: "Happy Thanksgiving" };
  const es = easterSunday(y);
  if (between(date, es, day(y, es.getMonth(), es.getDate() + 1))) return { key: "easter", look: "easter", ambient: null, burst: "light", hello: "He is risen! Happy Easter" };
  return null;
}
/** The look to use ("christmas", "autumn", "easter") or null. */
export function seasonFor(date = new Date()) { return seasonInfo(date)?.look || null; }
/** The year the season belongs to (Jan 1-6 count with the December before). */
const seasonYear = (date = new Date()) => (date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear());

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode: just this visit */ } },
};
const reducedMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

// The leaders' church-wide switch (Services tab). Movement never runs for people who asked their
// phone for less motion.
let churchOn = true;
export function setChurchSeasonal(on) { churchOn = on !== false; }
export const seasonalOn = () => churchOn;
/** Snow, leaves and bursts. */
export const snowWanted = () => churchOn && !reducedMotion();
const greetKey = (date) => `${seasonInfo(date)?.key || "none"}-${seasonYear(date)}`;
export const greetingHidden = (date = new Date()) => store.get(GREETING_KEY) === greetKey(date);
export function hideGreeting(date = new Date()) { store.set(GREETING_KEY, greetKey(date)); }


// ---- gentle snowfall: one small canvas behind the content, paused when the page is hidden
let snow = null, snowKind = null;
/** kind: "snow" | "leaves" | null */
export function syncSnow(kind) {
  if (snow && snowKind !== kind) { snow.stop(); snow = null; }
  if (kind && !snow && typeof document !== "undefined") { snow = startSnow(kind); snowKind = kind; }
}
const LEAF_COLOURS = ["#C1631B", "#D9822B", "#A8321E", "#E0A43A", "#8C4A1E"];
function startSnow(kind = "snow") {
  const c = document.createElement("canvas");
  c.className = "snow";
  c.setAttribute("aria-hidden", "true");
  document.body.appendChild(c);
  const ctx = c.getContext("2d");
  let w = 0, h = 0, raf = 0, last = 0;
  const flakes = [];
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    c.width = w * dpr; c.height = h * dpr; c.style.width = `${w}px`; c.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = leaves ? Math.round(Math.min(26, (w * h) / 30000)) : Math.round(Math.min(90, (w * h) / 9000));
    while (flakes.length < want) flakes.push(newFlake(true));
    flakes.length = want;
  };
  const leaves = kind === "leaves";
  const newFlake = (anywhere) => ({ x: Math.random() * w, y: anywhere ? Math.random() * h : -6, r: leaves ? 5 + Math.random() * 5 : 1.6 + Math.random() * 2.8,
    vy: leaves ? 22 + Math.random() * 26 : 16 + Math.random() * 30, sway: Math.random() * Math.PI * 2, a: 0.55 + Math.random() * 0.4,
    rot: Math.random() * 6.3, col: LEAF_COLOURS[Math.floor(Math.random() * LEAF_COLOURS.length)] });
  const tick = (t) => {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.vy * dt; f.sway += dt * 0.8; f.x += Math.sin(f.sway) * 12 * dt;
      if (f.y > h + 6) Object.assign(f, newFlake(false));
      ctx.globalAlpha = f.a;
      if (leaves) {
        f.rot += dt * 1.6;
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.fillStyle = f.col;
        ctx.beginPath(); ctx.ellipse(0, 0, f.r, f.r * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        continue;
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      if (edge) { ctx.lineWidth = 0.8; ctx.stroke(); } // a soft edge so white flakes show on the light background
    }
    raf = requestAnimationFrame(tick);
  };
  let edge = false;
  const colour = () => {
    const dark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(110,140,170,.55)";
    edge = !dark;
  };
  const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
  resize(); colour();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVis);
  raf = requestAnimationFrame(tick);
  return { stop() { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); document.removeEventListener("visibilitychange", onVis); c.remove(); } };
}

// ---- a short burst for happy moments (about 1.5 s), drawn on its own canvas and removed after
const BURST_COLOURS = {
  star: ["#F4D35E", "#FFE8A3", "#FFFFFF", "#E9B949"],
  fireworks: ["#F4D35E", "#F28C8C", "#7FD1E8", "#B9F18C", "#FFFFFF", "#C9A2F2"],
  leaves: LEAF_COLOURS,
  light: ["#FFF4C7", "#F4D35E", "#FFFFFF"],
};
export function burst(kind) {
  if (!kind || typeof document === "undefined" || !snowWanted()) return;
  const c = document.createElement("canvas");
  c.className = "burst";
  c.setAttribute("aria-hidden", "true");
  document.body.appendChild(c);
  const ctx = c.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2), w = window.innerWidth, h = window.innerHeight;
  c.width = w * dpr; c.height = h * dpr; c.style.width = `${w}px`; c.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cols = BURST_COLOURS[kind] || BURST_COLOURS.star;
  const pick = () => cols[Math.floor(Math.random() * cols.length)];
  const parts = [];
  const spray = (x, y, n, speed, life, shape) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, age: 0, r: shape === "leaf" ? 4 + Math.random() * 4 : 1.5 + Math.random() * 2.5, col: pick(), shape, rot: Math.random() * 6.3 });
    }
  };
  const cx = w / 2, top = Math.min(h * 0.32, 260);
  if (kind === "fireworks") [[0.3, 0.28, 0], [0.7, 0.22, 260], [0.5, 0.38, 520]].forEach(([fx, fy, at]) => setTimeout(() => spray(w * fx, h * fy, 46, 260, 1.1, "dot"), at));
  else if (kind === "leaves") spray(cx, top, 30, 220, 1.6, "leaf");
  else if (kind === "light") { parts.push({ glow: true, age: 0, life: 1.4 }); spray(cx, top, 28, 140, 1.3, "dot"); }
  else { parts.push({ star: true, age: 0, life: 1.2 }); spray(cx, top, 38, 240, 1.2, "spark"); }
  let last = 0, raf = 0;
  const step = (t) => {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    ctx.clearRect(0, 0, w, h);
    let alive = false;
    for (const p of parts) {
      p.age += dt;
      if (p.age > p.life) continue;
      alive = true;
      const k = p.age / p.life, fade = 1 - k;
      if (p.star) { // a gold star that pops and fades
        const s = 26 + 22 * Math.sin(Math.min(1, k * 2.2) * Math.PI / 2);
        ctx.globalAlpha = fade; ctx.fillStyle = "#F4D35E"; ctx.save(); ctx.translate(cx, top); ctx.beginPath();
        for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.45 : s, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.fill(); ctx.restore(); continue;
      }
      if (p.glow) { // soft rising light
        const g = ctx.createRadialGradient(cx, top, 0, cx, top, 160 + 120 * k);
        g.addColorStop(0, `rgba(255,244,199,${0.75 * fade})`); g.addColorStop(1, "rgba(255,244,199,0)");
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); continue;
      }
      p.vy += (p.shape === "leaf" ? 90 : 160) * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.globalAlpha = fade; ctx.fillStyle = p.col;
      if (p.shape === "leaf") { p.rot += dt * 4; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      else if (p.shape === "spark") { ctx.fillRect(p.x - p.r / 2, p.y - p.r * 1.5, p.r, p.r * 3); ctx.fillRect(p.x - p.r * 1.5, p.y - p.r / 2, p.r * 3, p.r); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
    }
    if (alive || kind === "fireworks" && t - start < 900) raf = requestAnimationFrame(step); else c.remove();
  };
  const start = performance.now();
  raf = requestAnimationFrame(step);
  setTimeout(() => { cancelAnimationFrame(raf); c.remove(); }, 3500);
}
