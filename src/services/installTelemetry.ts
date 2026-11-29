import { authClient } from './auth';
import packageInfo from '../../package.json';

const ID_KEY = 'solar.installation.id.v1';
const ENABLED_KEY = 'solar.installTelemetry.enabled.v1';
const SENT_KEY = 'solar.installTelemetry.sentDay.v1';
let pending: Promise<void> | undefined;

export function installationTelemetryEnabled(): boolean {
  try { return localStorage.getItem(ENABLED_KEY) !== 'false'; } catch { return false; }
}

export function setInstallationTelemetryEnabled(enabled: boolean): void {
  try { localStorage.setItem(ENABLED_KEY, enabled ? 'true' : 'false'); } catch { return; }
  if (enabled) void reportInstallationActivity();
}

function installationId(): string | undefined {
  try {
    const existing = localStorage.getItem(ID_KEY);
    if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(existing)) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(ID_KEY, id);
    return id;
  } catch { return undefined; }
}

function platform(): 'macos' | 'windows' | 'linux' | 'web' {
  if (!(window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__) return 'web';
  const name = navigator.platform.toLowerCase();
  if (name.includes('mac')) return 'macos';
  if (name.includes('win')) return 'windows';
  return 'linux';
}

/** One anonymous active-installation signal per UTC day. Telemetry never blocks startup. */
export function reportInstallationActivity(): Promise<void> {
  if (pending) return pending;
  if (!authClient || platform() === 'web' || !installationTelemetryEnabled() || document.visibilityState === 'hidden') return Promise.resolve();
  const day = new Date().toISOString().slice(0, 10);
  try { if (localStorage.getItem(SENT_KEY) === day) return Promise.resolve(); } catch { return Promise.resolve(); }
  const id = installationId();
  if (!id) return Promise.resolve();
  pending = (async () => {
    const { error } = await authClient.from('solar_install_activity').insert({
      installation_id: id,
      activity_day: day,
      platform: platform(),
      app_version: packageInfo.version,
    });
    // A duplicate can happen after a network timeout: the first insert succeeded,
    // but the client did not receive the response and retried after reopening.
    if ((!error || error.code === '23505') && installationTelemetryEnabled()) {
      try { localStorage.setItem(SENT_KEY, day); } catch { /* Retry on next launch. */ }
    }
  })().catch(() => { /* Offline or unavailable analytics must not affect the app. */ })
    .finally(() => { pending = undefined; });
  return pending;
}

export function startInstallationTelemetry(): void {
  void reportInstallationActivity();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void reportInstallationActivity();
  });
}
