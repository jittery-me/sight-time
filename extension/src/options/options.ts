import { normalizeDomain } from '../lib/domains';
import type { SiteLimit } from '../types';
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => el<HTMLInputElement>(id).value.trim();
for (const id of ['pin', 'confirm', 'new-pin', 'new-confirm']) {
  const field = el<HTMLInputElement>(id);
  field.addEventListener('input', () => {
    field.setCustomValidity(
      !field.value || /^\d{4,12}$/.test(field.value) ? '' : 'Use 4 to 12 digits.',
    );
  });
}
let sites: SiteLimit[] = [],
  hasPin = false,
  paired = false;
async function send(type: string, data: Record<string, unknown> = {}) {
  const result = await chrome.runtime.sendMessage({ type, ...data });
  if (result?.error) throw new Error(result.error);
  return result;
}
function action(id: string, handler: () => Promise<void>, event = 'submit') {
  el(id).addEventListener(event, (e) => {
    e.preventDefault();
    el('status').textContent = '';
    void handler().catch((error) => {
      el('status').textContent = error.message;
    });
  });
}
function renderSites() {
  el('sites').replaceChildren();
  if (!sites.length) el('sites').textContent = 'No sites configured';
  sites.forEach((site, index) => {
    const row = document.createElement('li'),
      text = document.createElement('span'),
      remove = document.createElement('button');
    text.textContent = `${site.domain} · ${site.dailyMinutes} min/day`;
    remove.textContent = 'Remove';
    remove.disabled = paired;
    remove.addEventListener('click', () => {
      sites.splice(index, 1);
      renderSites();
      el('status').textContent = 'Save settings to apply changes.';
    });
    row.append(text, remove);
    el('sites').append(row);
  });
}
async function load() {
  const state = await send('OPTIONS_STATE');
  hasPin = state.hasPin;
  paired = state.paired;
  sites = state.sites;
  el('gate').hidden = state.unlocked;
  el('settings').hidden = !state.unlocked;
  el('gate-title').textContent = hasPin ? 'Unlock settings' : 'Create your parent PIN';
  el('pin-submit').textContent = hasPin ? 'Unlock' : 'Create PIN';
  el('confirm-label').hidden = hasPin;
  el<HTMLInputElement>('confirm').required = !hasPin;
  el<HTMLInputElement>('api-url').value = state.apiBaseUrl;
  el<HTMLInputElement>('api-url').disabled = paired;
  el('site-form').hidden = paired;
  el('paired-note').hidden = !paired;
  el('pair-form').hidden = paired;
  el('unpair').hidden = !paired;
  el('unpair-note').hidden = !paired;
  el('connection-status').textContent = paired
    ? `Paired${state.parentEmail ? ' to ' + state.parentEmail : ''}. ${state.syncError ? 'Sync: ' + state.syncError : state.lastSync ? 'Last synced ' + new Date(state.lastSync).toLocaleTimeString() : ''}`
    : 'Not paired';
  renderSites();
}
action('pin-form', async () => {
  if (!hasPin) {
    if (input('pin') !== input('confirm')) throw new Error('PINs do not match.');
    await send('SET_PIN', { pin: input('pin') });
  } else {
    const result = await send('VERIFY_PIN', { pin: input('pin') });
    if (!result.valid) throw new Error('Incorrect PIN.');
  }
  el<HTMLInputElement>('pin').value = '';
  el<HTMLInputElement>('confirm').value = '';
  await load();
});
action('site-form', async () => {
  const domain = normalizeDomain(input('domain')),
    dailyMinutes = Number(input('minutes'));
  if (!domain) throw new Error('Enter a valid site domain.');
  if (sites.some((s) => s.domain === domain)) throw new Error('That site is already configured.');
  if (!Number.isInteger(dailyMinutes) || dailyMinutes < 1 || dailyMinutes > 1440)
    throw new Error('Choose 1–1440 minutes.');
  sites.push({ domain, dailyMinutes });
  renderSites();
  el<HTMLInputElement>('domain').value = '';
  el('status').textContent = 'Save settings to apply changes.';
});
action('connection', async () => {
  await send('SAVE_SETTINGS', { sites, apiBaseUrl: input('api-url') });
  el('status').textContent = 'Settings saved.';
});
action('pair-form', async () => {
  await send('PAIR', { code: input('code').toUpperCase(), name: input('device-name') });
  await load();
  el('status').textContent = 'Device paired.';
});
action(
  'google',
  async () => {
    const result = await send('GET_AUTH_TOKEN');
    el('status').textContent = `Signed in as ${result.email}`;
  },
  'click',
);
action(
  'unpair',
  async () => {
    await send('UNPAIR');
    await load();
    el('status').textContent = 'Disconnected. You can now pair this browser again.';
  },
  'click',
);
action(
  'sync',
  async () => {
    await send('SYNC');
    await load();
  },
  'click',
);
action(
  'lock',
  async () => {
    await send('LOCK');
    await load();
  },
  'click',
);
action('change-pin', async () => {
  if (input('new-pin') !== input('new-confirm')) throw new Error('PINs do not match.');
  await send('SET_PIN', { pin: input('new-pin') });
  el<HTMLFormElement>('change-pin').reset();
  el('status').textContent = 'PIN updated.';
});
void load().catch((error) => {
  el('status').textContent = error.message;
});
