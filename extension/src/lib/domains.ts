import type { SiteLimit } from '../types';
export function extractDomain(url: string): string | null {
  try {
    const parsed = new URL(url);
    return /^https?:$/.test(parsed.protocol)
      ? parsed.hostname.toLowerCase().replace(/^www\./, '')
      : null;
  } catch {
    return null;
  }
}
export function normalizeDomain(input: string): string | null {
  const domain = extractDomain(input.includes('://') ? input.trim() : `https://${input.trim()}`);
  return domain && /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)
    ? domain
    : null;
}
export function matchesDomain(current: string, target: string): boolean {
  return current === target || current.endsWith(`.${target}`);
}
export function findMatchingLimit(domain: string, sites: SiteLimit[]): SiteLimit | undefined {
  return sites
    .filter((site) => matchesDomain(domain, site.domain))
    .sort((a, b) => b.domain.length - a.domain.length)[0];
}
