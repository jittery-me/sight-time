import { extractDomain, findMatchingLimit } from '../lib/domains';
import { todayKey, getUsageForDomain } from '../lib/storage';
import { allowedMinutes, shouldTrack } from '../lib/tracking';
import type { SiteLimit, UsageRecord, Override, Milestone } from '../types';

const domain = extractDomain(location.href);
let sites: SiteLimit[] = [],
  usage: UsageRecord[] = [],
  overrides: Override[] = [];
let blocked = false,
  lastTick = Date.now(),
  pending: [number, number][] = [],
  inFlight = false;
let overlay: HTMLDivElement | undefined;
const media = new Set<HTMLMediaElement>();
let mediaHint: boolean[] = [],
  hintTime = 0;
async function refreshMedia() {
  if (!domain || !findMatchingLimit(domain, sites)) return;
  try {
    const result = await chrome.runtime.sendMessage({ type: 'GET_MEDIA_STATE' });
    if (Array.isArray(result) && result.every((v) => typeof v === 'boolean')) {
      mediaHint = result;
      hintTime = Date.now();
    }
  } catch {
    /* Native media detection continues offline. */
  }
}
function discoverMedia() {
  for (const element of document.querySelectorAll<HTMLMediaElement>('video,audio'))
    media.add(element);
  for (const element of media) if (!element.isConnected) media.delete(element);
}
function isActive() {
  return shouldTrack(
    document.visibilityState === 'visible',
    [
      ...[...media].map((m) => !m.paused && !m.ended),
      ...(Date.now() - hintTime < 15000 ? mediaHint : []),
    ],
    blocked,
  );
}
function tick() {
  const now = Date.now();
  // Discard suspended-machine gaps rather than counting sleep as browsing.
  if (isActive() && now - lastTick <= 5000 && now > lastTick) pending.push([lastTick, now]);
  lastTick = now;
  if (blocked) for (const element of media) if (!element.paused) element.pause();
  checkLimit();
}
function checkLimit() {
  if (!domain) return;
  const limit = findMatchingLimit(domain, sites),
    date = todayKey();
  const unreported = pending.reduce((n, [a, b]) => n + (b - a) / 60000, 0);
  blocked =
    !!limit &&
    getUsageForDomain(usage, limit.domain, date) + unreported >=
      allowedMinutes(limit.dailyMinutes, limit.domain, date, overrides);
  if (blocked && !overlay) {
    overlay = document.createElement('div');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Daily site limit reached');
    overlay.tabIndex = -1;
    const shadow = overlay.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent =
      ':host{position:fixed!important;inset:0!important;z-index:2147483647!important;display:grid!important;place-items:center!important;background:#102c29!important;color:white!important;font:20px system-ui!important;text-align:center!important}h1{font-size:36px}p{max-width:36ch;line-height:1.6}';
    const card = document.createElement('section'),
      title = document.createElement('h1'),
      text = document.createElement('p');
    title.textContent = 'Time for a break';
    text.textContent = 'Let’s go exploring!';
    card.append(title, text);
    shadow.append(style, card);
    document.documentElement.append(overlay);
    overlay.focus();
    for (const element of media) element.pause();
  } else if (!blocked && overlay) {
    overlay.remove();
    overlay = undefined;
  }
  if (blocked && overlay && !overlay.isConnected) document.documentElement.append(overlay);
}
let toast: HTMLDivElement | undefined;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let pendingMilestone: Milestone | undefined;
function formatDuration(minutes: number) {
  const seconds = Math.max(0, Math.round(minutes * 60));
  if (seconds < 60) return `${seconds}s`;
  const whole = Math.floor(seconds / 60),
    rest = seconds % 60;
  return rest ? `${whole}m ${rest}s` : `${whole}m`;
}
function showMilestone(milestone: Milestone) {
  if (document.visibilityState === 'hidden') {
    pendingMilestone = milestone;
    return;
  }
  pendingMilestone = undefined;
  const { domain, used, allowed } = milestone;
  toast?.remove();
  if (toastTimer) clearTimeout(toastTimer);
  const host = document.createElement('div');
  host.setAttribute('role', 'status');
  host.setAttribute('aria-live', 'polite');
  host.style.cssText =
    'position:fixed!important;right:20px!important;bottom:20px!important;z-index:2147483646!important;';
  const shadow = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent =
    'section{box-sizing:border-box;width:320px;max-width:calc(100vw - 40px);background:#f6f7f1;color:#193a33;border:1px solid #d6e0d3;border-top:3px solid #ffb400;border-radius:14px;padding:16px 18px;box-shadow:0 14px 36px rgba(16,44,41,.24);font:14px/1.5 system-ui}strong{font-size:15px}p{margin:6px 0 0;color:#4f6558}button{margin-top:10px;padding:0;border:0;background:none;color:#28765a;font:inherit;font-weight:600;cursor:pointer}';
  const card = document.createElement('section'),
    title = document.createElement('strong'),
    percent = document.createElement('p'),
    detail = document.createElement('p'),
    close = document.createElement('button');
  const remaining = Math.max(0, allowed - used);
  const percentUsed = allowed > 0 ? Math.min(100, Math.round((used / allowed) * 100)) : 0;
  title.textContent = domain;
  percent.textContent = `${percentUsed}% of today’s time used`;
  detail.textContent = `${formatDuration(used)} of ${formatDuration(allowed)} used · ${formatDuration(remaining)} left`;
  close.textContent = 'Dismiss';
  close.setAttribute('aria-label', 'Dismiss time update');
  close.addEventListener('click', () => {
    host.remove();
    if (toast === host) toast = undefined;
  });
  card.append(title, percent, detail, close);
  shadow.append(style, card);
  document.documentElement.append(host);
  toast = host;
  toastTimer = setTimeout(() => {
    host.remove();
    if (toast === host) toast = undefined;
  }, 8000);
}
async function flush() {
  if (!domain || inFlight) return;
  inFlight = true;
  const intervals = pending;
  pending = [];
  try {
    const result = await chrome.runtime.sendMessage({ type: 'USAGE_UPDATE', intervals });
    if (result?.error) throw new Error(result.error);
    if (result) {
      sites = result.sites;
      usage = result.usage;
      overrides = result.overrides;
      if (result.milestone) showMilestone(result.milestone);
    }
  } catch {
    pending = [...intervals, ...pending].filter(([, b]) => b > Date.now() - 60000);
  } finally {
    inFlight = false;
    checkLimit();
  }
}
if (domain && window.top === window) {
  discoverMedia();
  new MutationObserver(discoverMedia).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
  for (const event of ['play', 'pause', 'ended'])
    document.addEventListener(
      event,
      () => {
        tick();
        void flush();
      },
      true,
    );
  document.addEventListener('visibilitychange', () => {
    tick();
    void flush();
    if (document.visibilityState === 'visible' && pendingMilestone) {
      const milestone = pendingMilestone;
      pendingMilestone = undefined;
      showMilestone(milestone);
    }
  });
  window.addEventListener('pagehide', () => {
    tick();
    void flush();
  });
  setInterval(tick, 1000);
  setInterval(() => void flush(), 10000);
  setInterval(() => void refreshMedia(), 5000);
  void flush();
}
