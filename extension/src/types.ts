export interface SiteLimit {
  domain: string;
  dailyMinutes: number;
}
export interface UsageRecord {
  domain: string;
  date: string;
  minutes: number;
}
export interface Milestone {
  domain: string;
  used: number;
  allowed: number;
  threshold: number;
}
export interface Override {
  domain: string;
  date: string;
  extraMinutes: number;
}
export interface Settings {
  pinHash: string;
  pinSalt: string;
  sites: SiteLimit[];
  parentEmail: string;
  deviceId: string;
  deviceToken: string;
  apiBaseUrl: string;
}
export interface TimerState {
  domain: string;
  startTime: number;
  accumulatedMs: number;
  isPlaying: boolean;
}
export const DEFAULT_SETTINGS: Settings = {
  pinHash: '',
  pinSalt: '',
  sites: [],
  parentEmail: '',
  deviceId: '',
  deviceToken: '',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'https://CONFIGURE-WORKER.example',
};
