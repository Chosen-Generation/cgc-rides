// Seasonal touches. The Christmas look turns itself on from December 1 to January 6 (Saskatoon
// time) and off again afterwards; nobody has to remember. Each person can turn the snow off on
// their phone, and it never runs for people who've asked their phone for less motion.

const SNOW_KEY = "cgc-snow";
const GREETING_KEY = "cgc-xmas-greeting-hidden";

/** "christmas" from Dec 1 to Jan 6, else null. */
export function seasonFor(date = new Date()) {
  const m = date.getMonth(), d = date.getDate();
  return (m === 11 && d >= 1) || (m === 0 && d <= 6) ? "christmas" : null;
}
/** The year the season belongs to (Jan 1-6 count with the December before). */
const seasonYear = (date = new Date()) => (date.getMonth() === 0 ? date.getFullYear() - 1 : date.getFullYear());

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode: just this visit */ } },
};
const reducedMotion = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

export const snowWanted = () => store.get(SNOW_KEY) !== "off" && !reducedMotion();
export function setSnow(on) { store.set(SNOW_KEY, on ? null : "off"); }
export const greetingHidden = (date = new Date()) => store.get(GREETING_KEY) === String(seasonYear(date));
export function hideGreeting(date = new Date()) { store.set(GREETING_KEY, String(seasonYear(date))); }

// ---- gentle snowfall: one small canvas behind the content, paused when the page is hidden
let snow = null;
export function syncSnow(on) {
  if (on && !snow && typeof document !== "undefined") snow = startSnow();
  if (!on && snow) { snow.stop(); snow = null; }
}
function startSnow() {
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
    const want = Math.round(Math.min(90, (w * h) / 9000));
    while (flakes.length < want) flakes.push(newFlake(true));
    flakes.length = want;
  };
  const newFlake = (anywhere) => ({ x: Math.random() * w, y: anywhere ? Math.random() * h : -6, r: 1.6 + Math.random() * 2.8, vy: 16 + Math.random() * 30, sway: Math.random() * Math.PI * 2, a: 0.55 + Math.random() * 0.4 });
  const tick = (t) => {
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.vy * dt; f.sway += dt * 0.8; f.x += Math.sin(f.sway) * 12 * dt;
      if (f.y > h + 6) Object.assign(f, newFlake(false));
      ctx.globalAlpha = f.a;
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
