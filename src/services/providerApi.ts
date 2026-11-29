import {isSolarCloudProvider,SOLAR_CLOUD_BUSY_MESSAGE,solarCloudBusyStatus} from "./solarCloud.ts";
import { modelWithProviderLimits } from "./providerCapabilities.ts";
import { MARITACA_MODEL_ID, maritacaProxyModel } from "./maritacaProxy.ts";
import { providerFetch, ollamaUrl } from "./transport.ts";
import type { Model, Provider } from "../domain/types";
import type { SecretVault } from "./contracts";

export class ProviderError extends Error {
  readonly code: "invalid-url" | "unauthorized" | "unavailable" | "invalid-response";
  constructor(message: string, code: "invalid-url" | "unauthorized" | "unavailable" | "invalid-response") { super(message); this.code = code; }
}
export function validateProviderInput(name: string, baseUrl: string, secret: string, protocol: Provider["protocol"] = "openai-compatible") {
  if (!name.trim()) return "Dê um nome ao provedor.";
  try { const url = new URL(baseUrl); if (!["http:", "https:"].includes(url.protocol)) return "A URL deve começar com http:// ou https://."; }
  catch { return "A URL base não é válida."; }
  if (protocol !== "ollama" && protocol !== "maritaca-proxy" && !secret.trim()) return "A chave de API é obrigatória.";
  return null;
}
// Maritaca via proxy Brittech : la clé reste sur le serveur, le test de
// connexion vérifie que le proxy répond et que la clé y est configurée.
async function checkMaritacaProxyHealth(provider: Provider): Promise<void> {
  let health: Response;
  try {
    health = await providerFetch(`${provider.baseUrl.replace(/\/$/, "")}/health`, { signal: AbortSignal.timeout(15000) });
  } catch {
    throw new ProviderError("O proxy da Maritaca não responde. Verifique sua conexão e tente novamente.", "unavailable");
  }
  if (!health.ok) throw new ProviderError(`O proxy da Maritaca respondeu ${health.status}.`, "unavailable");
  let payload: { ok?: unknown; chavesConfiguradas?: unknown };
  try { payload = await health.json() as typeof payload; } catch { throw new ProviderError("A resposta do proxy da Maritaca é inválida.", "invalid-response"); }
  if (!payload.ok || !(Array.isArray(payload.chavesConfiguradas) && payload.chavesConfiguradas.includes("maritaca"))) {
    throw new ProviderError("O proxy responde, mas a chave da Maritaca não está configurada nele.", "unavailable");
  }
}
const isGonkaRouter = (provider: Provider) => {
  try { return new URL(provider.baseUrl).hostname === "api.gonkarouter.io"; }
  catch { return false; }
};
const endpoint = (provider: Provider) => {
  const baseUrl = provider.baseUrl.replace(/\/$/, "");
  if (provider.protocol === "ollama") return ollamaUrl(baseUrl, "/api/tags");
  if(provider.protocol==="anthropic" && Boolean((import.meta as ImportMeta & {env?:{DEV?:boolean}}).env?.DEV) && typeof window!=="undefined" && !(window as Window & {__TAURI_INTERNALS__?:unknown}).__TAURI_INTERNALS__ && new URL(baseUrl).hostname==="api.anthropic.com")return "/solar-anthropic/v1/models";
  const isDev = Boolean((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV);
  if (isDev && typeof window !== "undefined" && !(window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ && isGonkaRouter(provider)) return `/solar-router${new URL(baseUrl).pathname}/models`;
  return new URL(baseUrl).hostname === "opencode.ai" ? "https://opencode.ai/inference/v1/models" : `${baseUrl}/models`;
};
async function requestModels(provider: Provider, secret: string, signal?: AbortSignal): Promise<Model[]> {
  // Maritaca via proxy Brittech : un seul modèle, sans appel /models.
  if (provider.protocol === "maritaca-proxy") {
    return [{ ...maritacaProxyModel, id: `${provider.id}:${MARITACA_MODEL_ID}`, providerId: provider.id }];
  }
  let response: Response;
  const apiKey = secret.trim();
  try { response = await providerFetch(endpoint(provider), { headers: { ...(apiKey ? { Authorization: `Bearer ${apiKey}`, "x-api-key": apiKey } : {}), Accept: "application/json",...(provider.protocol==="anthropic"?{"anthropic-version":"2023-06-01"}:{}) }, signal: signal ?? AbortSignal.timeout(15000) }); }
  catch (error) { if(signal?.aborted)throw error;if(isSolarCloudProvider(provider))throw new ProviderError(SOLAR_CLOUD_BUSY_MESSAGE,"unavailable");const detail = error instanceof Error && error.message ? ` Detalhe: ${error.message}` : ""; throw new ProviderError(`Conexão com o provedor impossível. Verifique a URL e o estado do serviço.${detail}`, "unavailable"); }
  if(isSolarCloudProvider(provider)&&solarCloudBusyStatus(response.status))throw new ProviderError(SOLAR_CLOUD_BUSY_MESSAGE,"unavailable");
  if (response.status === 401 || response.status === 403) throw new ProviderError("A chave de API foi recusada pelo provedor.", "unauthorized");
  if (!response.ok) throw new ProviderError(`O endpoint /models respondeu ${response.status}.`, "unavailable");
  let payload: unknown; try { payload = await response.json(); } catch { throw new ProviderError("A resposta /models não é um JSON válido.", "invalid-response"); }
  const rows = Array.isArray(payload) ? payload : (provider.protocol === "ollama" ? (payload as { models?: unknown })?.models : (payload as { data?: unknown })?.data);
  if (!Array.isArray(rows)) throw new ProviderError("A resposta /models não contém uma lista de modelos.", "invalid-response");
  return rows.flatMap((item) => {
    const data=typeof item==='object'&&item!==null?item as Record<string,unknown>:{};
    const id=typeof item==='string'?item:provider.protocol==='ollama'?data.name:data.id;
    if(typeof id!=='string'||!id.trim())return [];
    if(new URL(provider.baseUrl).hostname==='opencode.ai'){const price=data.cost as {text?:{input?:{price?:number};output?:{price?:number}}}|undefined;if(!(data.api as Record<string,unknown>|undefined)?.['chat-completions']||id.endsWith('-free')||id==='big-pickle'||price?.text?.input?.price===0&&price?.text?.output?.price===0)return [];}
    const caps=data.capabilities as {tools?:{supported?:boolean}}|undefined;const exposed=Array.isArray(data.capabilities)?data.capabilities.filter((value):value is string=>typeof value==='string'):[...(caps?.tools?.supported?['tools']:[]),...((data.modalities as {input?:string[]}|undefined)?.input?.includes('image')?['vision']:[])];
    const context=Number((data.limit as {context?:number}|undefined)?.context??data.context_window??data.context_length??data.max_context_length??data.max_context_tokens??data.max_model_len??data.max_input_tokens??(data.top_provider as {context_length?:number}|undefined)?.context_length);
    const maxOutput=Number((data.limit as {output?:number}|undefined)?.output??data.max_output_tokens??(data.top_provider as {max_completion_tokens?:number}|undefined)?.max_completion_tokens);
    const rates=data.pricing as {prompt?:string;completion?:string;input_cache_read?:string}|undefined;const inputPrice=Number(rates?.prompt),outputPrice=Number(rates?.completion);
    return [modelWithProviderLimits({...(Number.isFinite(inputPrice)&&inputPrice>=0&&Number.isFinite(outputPrice)&&outputPrice>=0?{pricing:{input:inputPrice*1e6,output:outputPrice*1e6,cacheRead:rates?.input_cache_read?Number(rates.input_cache_read)*1e6:undefined,source:'Provedor'}}:{}),id:`${provider.id}:${id}`,providerId:provider.id,providerModelId:id,name:id,capabilities:exposed,...(Number.isInteger(maxOutput)&&Number(maxOutput)>0?{maxOutputTokens:Number(maxOutput)}:{}),...(Number.isInteger(context)&&Number(context)>=1024?{contextWindow:Number(context),contextSource:"provider" as const}:{}),...(provider.protocol==='ollama'&&typeof data.size==='number'?{sizeBytes:data.size}:{}),source:'remote' as const,enabled:true},provider)];
  });
}
export const providerApi = {
  async test(provider: Provider, vault: SecretVault) { if(provider.protocol==='maritaca-proxy'){await checkMaritacaProxyHealth(provider);return;} if(provider.protocol==='opencode'){await (await import('./opencodeRuntime'))[provider.id==='runtime:chatgpt'?'syncChatGPT':'syncOpenCode']();return;} const secret = provider.protocol === "ollama" ? null : await vault.get(provider.secretRef); if (!secret && provider.protocol !== "ollama") throw new ProviderError("Nenhuma chave de API registrada para este provedor.", "unauthorized"); await requestModels(provider, secret ?? ""); },
  async discoverModels(provider: Provider, vault: SecretVault, signal?: AbortSignal) { if(provider.protocol==='opencode')return (await import('./opencodeRuntime'))[provider.id==='runtime:chatgpt'?'syncChatGPT':'syncOpenCode'](); const secret = provider.protocol === "ollama" || provider.protocol === "maritaca-proxy" ? null : await vault.get(provider.secretRef); if (!secret && provider.protocol !== "ollama" && provider.protocol !== "maritaca-proxy") throw new ProviderError("Nenhuma chave de API registrada para este provedor.", "unauthorized"); return requestModels(provider, secret ?? "", signal); }
};
