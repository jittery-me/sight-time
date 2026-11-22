import { getUsageForDomain, todayKey } from '../lib/storage';
import { allowedMinutes } from '../lib/tracking';
import type { SiteLimit, UsageRecord, Override } from '../types';
const container = document.querySelector<HTMLElement>('#sites')!;
async function render() {
  try {
    const result = (await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' })) as {
      sites: SiteLimit[];
      usage: UsageRecord[];
      overrides: Override[];
      error?: string;
    };
    if (result.error) throw new Error(result.error);
    container.replaceChildren();
    if (!result.sites.length) container.textContent = 'No sites configured';
    for (const site of result.sites) {
      const used = getUsageForDomain(result.usage, site.domain),
        total = allowedMinutes(site.dailyMinutes, site.domain, todayKey(), result.overrides);
      const article = document.createElement('article'),
        row = document.createElement('p'),
        domain = document.createElement('strong'),
        time = document.createElement('span'),
        bar = document.createElement('progress');
      domain.textContent = site.domain;
      time.textContent = `${Math.floor(used)} / ${total} min`;
      bar.max = total;
      bar.value = used;
      bar.setAttribute('aria-label', `${site.domain} daily usage`);
      bar.className = used >= total ? 'full' : used / total >= 0.8 ? 'warn' : '';
      row.append(domain, time);
      article.append(row, bar);
      container.append(article);
    }
  } catch {
    container.textContent = 'Unable to load usage. Reopen the popup to retry.';
  }
}
document
  .querySelector('#options')!
  .addEventListener('click', () => void chrome.runtime.openOptionsPage());
void render();
setInterval(() => void render(), 10000);
