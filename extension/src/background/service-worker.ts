import { z } from 'zod';
import {
  getSettings,
  saveSettings,
  getUsage,
  getUsageForDomain,
  saveUsage,
  todayKey,
} from '../lib/storage';
import { hashPin, generateSalt, verifyPin } from '../lib/crypto';
import { extractDomain, findMatchingLimit, normalizeDomain } from '../lib/domains';
import { accountIntervals, type Interval } from '../lib/accounting';
import { allowedMinutes, highestNewThreshold, NOTIFY_THRESHOLDS } from '../lib/tracking';
import { apiUrl, apiRequest as request, fetchSettings, reportUsage } from '../lib/api';
import type { Settings, Override, Milestone } from '../types';
import { inspectMedia } from '../lib/media';

async function recordMilestone(
  domain: string,
  date: string,
  used: number,
  allowed: number,
): Promise<Milestone | null> {
  const { milestones = {} } = await chrome.storage.local.get<{
    milestones?: Record<string, number[]>;
  }>('milestones');
  const key = `${domain}:${date}`;
  const notified = milestones[key] ?? [];
  const threshold = highestNewThreshold(used, allowed, notified);
  const exhausted = allowed > 0 && used >= allowed;
  if (threshold === null && (!exhausted || notified.length === NOTIFY_THRESHOLDS.length))
    return null;
  const next = exhausted
    ? [...NOTIFY_THRESHOLDS]
    : [...new Set([...notified, ...NOTIFY_THRESHOLDS.filter((t) => t <= threshold!)])];
  const current = Object.fromEntries(
    Object.entries(milestones).filter(([entry]) => entry.endsWith(`:${date}`)),
  );
  await chrome.storage.local.set({ milestones: { ...current, [key]: next } });
  return exhausted ? null : { domain, used, allowed, threshold: threshold! };
}

let queue: Promise<unknown> = Promise.resolve();
function serial<T>(action: () => Promise<T>): Promise<T> {
  const next = queue.then(action);
  queue = next.catch(() => {});
  return next;
}
const OPTIONS = chrome.runtime.getURL('src/options/options.html');
const intervalSchema = z.array(z.tuple([z.number().finite(), z.number().finite()])).max(120);
const sitesSchema = z
  .array(
    z.object({
      domain: z
        .string()
        .max(253)
        .refine((d) => normalizeDomain(d) === d),
      dailyMinutes: z.number().int().min(1).max(1440),
    }),
  )
  .max(100);
async function isUnlocked() {
  const result = await chrome.storage.session.get<{ unlockedUntil?: number }>('unlockedUntil');
  return (result.unlockedUntil ?? 0) > Date.now();
}
async function requireUnlocked() {
  if (!(await isUnlocked())) throw new Error('Unlock settings with your PIN first.');
}
async function configureUninstall(settings: Settings) {
  if (settings.deviceId && settings.deviceToken) {
    const url = new URL(apiUrl(settings, '/uninstall'));
    url.searchParams.set('device', settings.deviceId);
    // A one-purpose token, never the device bearer credential, belongs in this URL.
    const { uninstallToken } = await chrome.storage.local.get<{ uninstallToken?: string }>(
      'uninstallToken',
    );
    if (uninstallToken) {
      url.searchParams.set('token', uninstallToken);
      await chrome.runtime.setUninstallURL(url.href);
    }
  } else await chrome.runtime.setUninstallURL('');
}
async function sync() {
  const settings = await getSettings();
  if (!settings.deviceId || !settings.deviceToken) return;
  try {
    const data = await fetchSettings(settings);
    const sites = data.sites;
    await saveSettings({ ...settings, sites });
    await chrome.storage.local.set({ overrides: data.overrides ?? [] });
    const usage = await getUsage();
    await reportUsage(settings, usage);
    await request(settings, '/api/devices/sync-complete', {});
    await chrome.storage.local.set({ lastSync: Date.now(), syncError: '' });
  } catch (error) {
    await chrome.storage.local.set({
      syncError: error instanceof Error ? error.message : 'Sync failed',
    });
  }
}
async function publicState() {
  const settings = await getSettings();
  const { overrides = [] } = await chrome.storage.local.get<{ overrides?: Override[] }>(
    'overrides',
  );
  return { sites: settings.sites, usage: await getUsage(), overrides };
}
async function handle(message: Record<string, unknown>, sender: chrome.runtime.MessageSender) {
  if (sender.id !== chrome.runtime.id) throw new Error('Unauthorized sender');
  const type = message.type;
  if (type === 'GET_SETTINGS') return publicState();
  if (type === 'GET_MEDIA_STATE') {
    const domain = sender.tab?.url ? extractDomain(sender.tab.url) : null;
    if (sender.tab?.id === undefined || sender.frameId !== 0 || !domain)
      throw new Error('Top-level website required');
    if (!findMatchingLimit(domain, (await getSettings()).sites)) return [];
    try {
      const result = await chrome.scripting.executeScript({
        target: { tabId: sender.tab.id, frameIds: [0] },
        world: 'MAIN',
        func: inspectMedia,
      });
      return result[0]?.result ?? [];
    } catch {
      return [];
    }
  }
  if (type === 'USAGE_UPDATE') {
    const domain = sender.tab?.url ? extractDomain(sender.tab.url) : null;
    if (!domain || sender.frameId !== 0) throw new Error('Top-level website required');
    const settings = await getSettings(),
      limit = findMatchingLimit(domain, settings.sites);
    if (limit) {
      const now = Date.now(),
        date = todayKey(),
        key = `${limit.domain}:${date}`;
      const { ledger = {} } = await chrome.storage.local.get<{
        ledger?: Record<string, Interval[]>;
      }>('ledger');
      const intervals = intervalSchema
        .parse(message.intervals)
        .map(
          ([a, b]) =>
            [Math.max(a, new Date(new Date(now).setHours(0, 0, 0, 0)).getTime()), b] as Interval,
        );
      const result = accountIntervals(ledger[key] ?? [], intervals, now);
      const cutoff = todayKey(new Date(now - 29 * 86400000));
      const records = (await getUsage()).filter((r) => r.date >= cutoff);
      const record = records.find((r) => r.domain === limit.domain && r.date === date);
      if (record) record.minutes += result.addedMs / 60000;
      else records.push({ domain: limit.domain, date, minutes: result.addedMs / 60000 });
      await saveUsage(records);
      const current = Object.fromEntries(Object.entries(ledger).filter(([k]) => k.endsWith(date)));
      await chrome.storage.local.set({ ledger: { ...current, [key]: result.intervals } });
      const state = await publicState();
      if (result.addedMs > 0) {
        const allowed = allowedMinutes(limit.dailyMinutes, limit.domain, date, state.overrides);
        const used = getUsageForDomain(state.usage, limit.domain, date);
        const milestone = await recordMilestone(limit.domain, date, used, allowed);
        if (milestone) return { ...state, milestone };
      }
      return state;
    }
    return publicState();
  }
  if (sender.url !== OPTIONS || (sender.tab && sender.tab.url !== OPTIONS))
    throw new Error('Open the extension options page.');
  if (type === 'OPTIONS_STATE') {
    const s = await getSettings(),
      unlocked = await isUnlocked();
    const { syncError = '', lastSync = 0 } = await chrome.storage.local.get<{
      syncError?: string;
      lastSync?: number;
    }>(['syncError', 'lastSync']);
    return {
      hasPin: !!s.pinHash,
      unlocked,
      sites: unlocked ? s.sites : [],
      paired: !!s.deviceId,
      parentEmail: s.parentEmail,
      apiBaseUrl: s.apiBaseUrl,
      syncError,
      lastSync,
    };
  }
  if (type === 'VERIFY_PIN') {
    const { nextPinAttempt = 0 } = await chrome.storage.session.get<{ nextPinAttempt?: number }>(
      'nextPinAttempt',
    );
    if (nextPinAttempt > Date.now()) throw new Error('Wait a few seconds before trying again.');
    await chrome.storage.session.set({ nextPinAttempt: Date.now() + 3000 });
    const s = await getSettings();
    const valid =
      !!s.pinHash && (await verifyPin(z.string().max(64).parse(message.pin), s.pinSalt, s.pinHash));
    if (valid) await chrome.storage.session.set({ unlockedUntil: Date.now() + 5 * 60000 });
    return { valid };
  }
  if (type === 'SET_PIN') {
    const s = await getSettings();
    if (s.pinHash) await requireUnlocked();
    const pin = z
        .string()
        .regex(/^\d{4,12}$/)
        .parse(message.pin),
      salt = generateSalt();
    await saveSettings({ ...s, pinSalt: salt, pinHash: await hashPin(pin, salt) });
    await chrome.storage.session.set({ unlockedUntil: Date.now() + 5 * 60000 });
    return { ok: true };
  }
  await requireUnlocked();
  if (type === 'LOCK') {
    await chrome.storage.session.remove('unlockedUntil');
    return { ok: true };
  }
  if (type === 'UNPAIR') {
    const s = await getSettings();
    await saveSettings({ ...s, deviceId: '', deviceToken: '', parentEmail: '' });
    await chrome.storage.local.remove('uninstallToken');
    await chrome.storage.local.set({ overrides: [], lastSync: 0, syncError: '' });
    await chrome.runtime.setUninstallURL('');
    return { ok: true };
  }
  if (type === 'SAVE_SETTINGS') {
    const s = await getSettings();
    if (s.deviceId) throw new Error('Manage paired site limits in the parent dashboard.');
    const sites = sitesSchema.parse(message.sites);
    if (new Set(sites.map((s) => s.domain)).size !== sites.length)
      throw new Error('Duplicate domain');
    const apiBaseUrl = z.string().url().parse(message.apiBaseUrl);
    apiUrl({ ...s, apiBaseUrl }, '/');
    await saveSettings({ ...s, sites, apiBaseUrl });
    return { ok: true };
  }
  if (type === 'GET_AUTH_TOKEN') {
    const { token } = await chrome.identity.getAuthToken({ interactive: true });
    if (!token) throw new Error('Google sign-in did not return a token');
    const s = await getSettings(),
      data = await request(s, '/api/auth/google', { token }, token);
    await saveSettings({ ...s, parentEmail: z.string().parse(data.email) });
    return { email: data.email };
  }
  if (type === 'PAIR') {
    const s = await getSettings();
    if (s.deviceId) throw new Error('This browser is already paired.');
    const data = await request(s, '/api/devices/pair', {
      code: z.string().length(6).parse(message.code),
      name: z.string().min(1).max(80).parse(message.name),
    });
    await saveSettings({
      ...s,
      deviceId: z.string().parse(data.deviceId),
      deviceToken: z.string().parse(data.deviceToken),
      parentEmail: z.string().parse(data.email),
    });
    await chrome.storage.local.set({ uninstallToken: data.uninstallToken });
    await configureUninstall(await getSettings());
    await sync();
    return { ok: true };
  }
  if (type === 'SYNC') {
    await sync();
    return { ok: true };
  }
  throw new Error('Unknown message');
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  void serial(() => handle(message, sender)).then(respond, (error) =>
    respond({ error: error instanceof Error ? error.message : 'Request failed' }),
  );
  return true;
});
async function initialize() {
  await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  await chrome.storage.sync.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  await chrome.alarms.create('sync', { periodInMinutes: 5 });
  await configureUninstall(await getSettings());
  await sync();
}
chrome.runtime.onInstalled.addListener(() => void serial(initialize));
chrome.runtime.onStartup.addListener(() => void serial(initialize));
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'sync') void serial(sync);
});
