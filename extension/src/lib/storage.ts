import { DEFAULT_SETTINGS, type Settings, type UsageRecord } from '../types';
export function todayKey(date = new Date()): string {
 return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export async function getSettings(): Promise<Settings> {
 const { settings } = await chrome.storage.local.get<{settings?: Partial<Settings>}>('settings');
 return { ...DEFAULT_SETTINGS, ...settings };
}
export async function saveSettings(settings: Settings): Promise<void> { await chrome.storage.local.set({ settings }); }
export async function getUsage(): Promise<UsageRecord[]> { return (await chrome.storage.local.get<{usage?: UsageRecord[]}>('usage')).usage ?? []; }
export async function saveUsage(usage: UsageRecord[]): Promise<void> { await chrome.storage.local.set({ usage }); }
export function getUsageForDomain(records: UsageRecord[], domain: string, date = todayKey()): number {
 return records.find(r => r.domain === domain && r.date === date)?.minutes ?? 0;
}
