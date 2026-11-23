export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_EXTENSION_CLIENT_ID: string;
  APP_ORIGIN: string;
  PRIVACY_OPERATOR_NAME?: string;
  PRIVACY_SUPPORT_EMAIL?: string;
}
export interface GoogleUser {
  sub: string;
  email: string;
  name: string;
}
export interface Device {
  id: string;
  parent_id: string;
  name: string;
  device_token: string | null;
  paired_at: string | null;
}
export interface Parent {
  id: string;
  email: string;
  name: string;
  google_id: string;
}
export type AppEnv = {
  Bindings: Env;
  Variables: {
    device: Device;
    googleUser: GoogleUser;
    parent: Parent;
    authType: 'device' | 'google';
  };
};
