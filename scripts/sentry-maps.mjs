// After «npm run build», uploads to Sentry the maps of the code of the web, so that the errors of the browser
// point to the real lines. Without SENTRY_AUTH_TOKEN it does nothing. Run with: npm run sentry:mapas
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const { SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT_WEB } = process.env;
if (!SENTRY_AUTH_TOKEN || !SENTRY_ORG || !SENTRY_PROJECT_WEB) {
  console.log('Sin SENTRY_AUTH_TOKEN, SENTRY_ORG y SENTRY_PROJECT_WEB no se sube nada.');
  process.exit(0);
}
const built = fileURLToPath(new URL('../web/dist/web/browser', import.meta.url));
// A fixed version, and without the CLI reporting on itself.
const cli = (...args) => execFileSync('npx', ['--yes', '@sentry/cli@4.9.0', ...args], { stdio: 'inherit', env: { ...process.env, SENTRY_CLI_NO_TELEMETRY: '1' } });
// Marks each file and its map so Sentry can pair them, and then sends both.
cli('sourcemaps', 'inject', built);
cli('sourcemaps', 'upload', `${SENTRY_ORG}/${SENTRY_PROJECT_WEB}`, built);
