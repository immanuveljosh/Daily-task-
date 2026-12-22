import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { devApi } from './dev-api';

/** Everything named VITE_ ends up in the public website, so stop if a secret is among them. */
function refuseSecrets(mode: string) {
  for (const [name, value] of Object.entries(loadEnv(mode, process.cwd(), 'VITE_'))) {
    const payload = /^eyJ[\w-]*\.([\w-]+)\./.exec(value)?.[1];
    const legacySecret = payload && Buffer.from(payload, 'base64url').toString().includes('"service_role"');
    if (value.startsWith('sb_secret_') || legacySecret || value.includes('PRIVATE KEY'))
      throw new Error(`${name} holds a secret key. Remove it: every visitor could read it. Use the publishable key.`);
  }
}

export default defineConfig(({ mode }) => {
  refuseSecrets(mode);
  return {
    plugins: [react(), tailwindcss(), devApi()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
  };
});
