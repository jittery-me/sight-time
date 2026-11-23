import { defineConfig, loadEnv } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.json';
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  return {
    plugins: [
      crx({
        manifest: {
          ...manifest,
          oauth2: {
            ...manifest.oauth2,
            client_id: env.VITE_GOOGLE_EXTENSION_CLIENT_ID || manifest.oauth2.client_id,
          },
        },
      }),
    ],
  };
});
