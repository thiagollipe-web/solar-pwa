// Maritaca via proxy Brittech — fournisseur préconfiguré pour la PWA Solar.
// La clé Maritaca reste sur le serveur du proxy ; le navigateur ne la voit jamais.
// Le proxy n'accepte que les origines listées dans ALLOWED_ORIGINS —
// https://thiagollipe-web.github.io y figure par défaut, donc aucune
// modification du proxy n'est nécessaire pour la PWA hébergée sur GitHub Pages.
// Le proxy répond en une seule fois (JSON {text}), sans streaming SSE :
// voir le protocole "maritaca-proxy" dans chatApi.ts et providerApi.ts.
import type { Model, Provider } from "../domain/types";
import { solarStore } from "./store";

export const MARITACA_PROXY_PROVIDER_ID = "brittech:maritaca";
export const MARITACA_PROXY_URL = "https://brittech-proxy.duckdns.org";
export const MARITACA_MODEL_ID = "sabia-4-thinking";
export const MARITACA_MODEL_NAME = "Sabia 4 Thinking";

export const maritacaProxyProvider: Provider = {
  id: MARITACA_PROXY_PROVIDER_ID,
  name: "Maritaca",
  protocol: "maritaca-proxy",
  baseUrl: MARITACA_PROXY_URL,
  secretRef: "provider:brittech:maritaca",
  enabled: true,
  connectionState: "unknown",
};

export const maritacaProxyModel: Model = {
  id: `${MARITACA_PROXY_PROVIDER_ID}:${MARITACA_MODEL_ID}`,
  providerId: MARITACA_PROXY_PROVIDER_ID,
  providerModelId: MARITACA_MODEL_ID,
  name: MARITACA_MODEL_NAME,
  capabilities: [],
  source: "remote",
  enabled: true,
};

function isWebRuntime() {
  return typeof window !== "undefined" && !(window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
}

// Crée le fournisseur Maritaca (proxy) et son modèle s'ils n'existent pas,
// et en fait le modèle par défaut quand aucun modèle par défaut n'est défini.
// Web uniquement : le comportement de l'app Tauri reste inchangé.
export async function ensureMaritacaProxyProvider(): Promise<void> {
  if (!isWebRuntime()) return;
  const providers = await solarStore.listProviders();
  const existing = providers.find(provider => provider.id === MARITACA_PROXY_PROVIDER_ID);
  if (!existing) await solarStore.saveProvider({ ...maritacaProxyProvider });
  else if (!existing.enabled || existing.baseUrl !== MARITACA_PROXY_URL) {
    await solarStore.saveProvider({ ...existing, baseUrl: MARITACA_PROXY_URL, enabled: true });
  }
  const models = await solarStore.listModels();
  if (!models.some(model => model.id === maritacaProxyModel.id)) {
    await solarStore.saveModel({ ...maritacaProxyModel });
  }
  const settings = await solarStore.getSettings();
  if (!settings.agent?.defaultModelId && !settings.defaultModelId) {
    await solarStore.saveSettings({
      ...settings,
      defaultModelId: maritacaProxyModel.id,
      agent: { ...settings.agent, defaultModelId: maritacaProxyModel.id },
    });
  }
}
