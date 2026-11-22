import { extractDomain, findMatchingLimit } from '../lib/domains';
import { todayKey, getUsageForDomain } from '../lib/storage';
import { allowedMinutes, shouldTrack } from '../lib/tracking';
import type { SiteLimit, UsageRecord, Override } from '../types';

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
    text.textContent =
      'Your daily time for this site is used up. Ask your parent for extra time, or come back tomorrow.';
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
