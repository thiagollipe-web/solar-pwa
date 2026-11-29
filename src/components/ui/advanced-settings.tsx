import { Button } from "./button";
import { useEffect, useState } from "react";
import type { AppSettings, Model } from "../../domain/types";
import type { Hardware, Metrics } from "../../domain/extensions";
import { detectHardware } from "../../services/performance";
import { secretVault } from "../../services/nativeVault";
import { effectiveWebSettings } from "../../services/solarWeb";
import { solarStore } from "../../services/store";
import { cortexStore } from "../../services/cortexStore";
export function WebSettingsPanel({
  settings,
  onSave,
}: {
  settings: AppSettings;
  onSave: (s: AppSettings) => Promise<void>;
}) {
  const web = effectiveWebSettings(settings.web);
  const [secret, setSecret] = useState("");
  const [configured, setConfigured] = useState(false);
  const [error, setError] = useState("");
  const [endpoint, setEndpoint] = useState(web.endpoint ?? "");
  useEffect(() => {
    setSecret("");
    void secretVault
      .get("solar:web:" + web.provider)
      .then((s) => setConfigured(Boolean(s)))
      .catch((e) => setError(String(e)));
  }, [web.provider]);
  const saveKey = async () => {
    try {
      await secretVault.set("solar:web:" + web.provider, secret.trim());
      setSecret("");
      setConfigured(true);
      setError("");
    } catch (e) {
      setError(String(e));
    }
  };
  return (
    <>
      <div className="section-title">
        <div>
          <h2>Solar Web</h2>
          <p>
            Informações recentes, com as fontes realmente recuperadas.
          </p>
        </div>
      </div>
      <div className="preference-row">
        <div>
          <h3>Busca na internet</h3>
          <p>
            Automática para perguntas recentes, sempre ativada ou desativada.
          </p>
        </div>
        <select
          aria-label="Modo de busca na Web"
          value={web.mode}
          onChange={(e) =>
            void onSave({
              ...settings,
              web: { ...web, mode: e.target.value as typeof web.mode },
            })
          }
        >
          <option value="auto">Auto</option>
          <option value="on">Sempre</option>
          <option value="off">Desativada</option>
        </select>
      </div>
      <div className="preference-row">
        <div>
          <h3>Moteur</h3>
          <p>
            O DuckDuckGo funciona sem chave. O SearXNG usa sua própria instância. O Brave e o Ollama precisam de suas chaves dedicadas.
          </p>
        </div>
        <select
          aria-label="Mecanismo de busca"
          value={web.provider}
          onChange={(e) =>
            void onSave({
              ...settings,
              web: { ...web, provider: e.target.value as typeof web.provider },
            })
          }
        >
          <option value="duckduckgo">DuckDuckGo · sem chave</option>
          <option value="searxng">SearXNG</option>
          <option value="brave">Brave Search</option>
          <option value="ollama">Ollama Web Search</option>
        </select>
      </div>
      {web.provider === "searxng" ? (
        <label className="advanced-field">
          URL da instância
          <input
            type="url"
            aria-label="URL SearXNG"
            value={endpoint}
            placeholder="http://localhost:8080/"
            onChange={(e) => setEndpoint(e.target.value)}
            onBlur={() => {
              try {
                if (
                  endpoint &&
                  !["http:", "https:"].includes(new URL(endpoint).protocol)
                )
                  throw new Error("URL invalide");
                void onSave({ ...settings, web: { ...web, endpoint } });
                setError("");
              } catch {
                setError(
                  "A URL do SearXNG deve começar com http:// ou https://.",
                );
              }
            }}
          />
          <small>
            O formato JSON precisa estar ativado na instância. Na prévia do navegador, ela precisa permitir CORS.
          </small>
        </label>
      ) : web.provider !== "duckduckgo" ? (
        <div className="advanced-field">
          <label>
            Chave de busca
            <input
              type="password"
              aria-label="Chave de busca na Web"
              value={secret}
              placeholder={
                configured ? "•••••••• — configurada" : "Chave de API do mecanismo"
              }
              onChange={(e) => setSecret(e.target.value)}
            />
          </label>
          <Button
            className="small-button"
            disabled={!secret.trim()}
            onClick={() => void saveKey()}
          >
            Salvar a chave
          </Button>
        </div>
      ) : <p className="settings-note">A busca passa pelo DuckDuckGo. Se o mecanismo pedir uma verificação humana, selecione um mecanismo de API ou sua própria instância. Em um site estático, é necessário um servidor proxy; o npm run dev e o aplicativo macOS cuidam disso.</p>}
      <label className="cloud-consent">
        <input
          type="checkbox"
          aria-label="Permitir pesquisas externas"
          checked={Boolean(web.consent)}
          onChange={(e) =>
            void onSave({
              ...settings,
              web: { ...web, consent: e.target.checked },
            })
          }
        />
        Autorizo o envio das minhas solicitações ao mecanismo escolhido. Os trechos recuperados são transmitidos ao modelo selecionado.
      </label>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </>
  );
}
export function PerformancePanel({
  settings,
  models,
  onSave,
}: {
  settings: AppSettings;
  models: Model[];
  onSave: (s: AppSettings) => Promise<void>;
}) {
  const [hardware, setHardware] = useState<Hardware>();
  const [metrics, setMetrics] = useState<{ name: string; value: Metrics }[]>(
    [],
  );
  const [error, setError] = useState("");
  useEffect(() => {
    void detectHardware()
      .then(setHardware)
      .catch((e) => setError(String(e)));
    void (async () => {
      const conversations = await solarStore.listConversations();
      const messages = (
        await Promise.all(
          conversations.slice(0, 20).map((c) => solarStore.listMessages(c.id)),
        )
      ).flat();
      setMetrics(
        messages
          .filter((m) => m.metrics)
          .slice(-20)
          .reverse()
          .map((m) => ({ name: m.modelName ?? "Modelo", value: m.metrics! })),
      );
    })().catch((e) => setError(String(e)));
  }, []);
  return (
    <>
      <div className="section-title">
        <div>
          <h2>Solar Desempenho</h2>
          <p>Configurações locais explícitas e medições reais das respostas.</p>
        </div>
      </div>
      <div className="preference-row"><div><h3>Memória técnica Cortex</h3><p>Neste aparelho e somente para esta conta. Guarda os resumos e as provas das tarefas verificadas para encontrá-las no mesmo projeto. Nenhum treinamento nem envio externo. Os pontos de retomada continuam salvos separadamente.</p></div><input type="checkbox" aria-label="Ativar a memória técnica Cortex" checked={settings.cortexMemory===true} onChange={event=>void onSave({...settings,cortexMemory:event.target.checked})}/></div>
      <div className="preference-row"><div><h3>Apagar a memória Cortex</h3><p>Exclui as experiências técnicas guardadas. As conversas e as propostas de arquivos continuam disponíveis.</p></div><Button variant="outline" className="small-button" onClick={()=>void cortexStore.clearMemory().catch(e=>setError(String(e)))}>Apagar</Button></div>
      <div className="preference-row">
        <div>
          <h3>Perfil Ollama</h3>
          <p>
            Econômico: contexto 2.048, pré-carregamento desativado, liberação após a resposta. Equilibrado: contexto 4.096, conservação de 5 min. Desempenho: contexto 8.192, conservação de 15 min. Um contexto mais curto pode reduzir os detalhes disponíveis.
          </p>
        </div>
        <select
          aria-label="Perfil de desempenho"
          value={settings.performanceProfile ?? "balanced"}
          onChange={(e) =>
            void onSave({
              ...settings,
              performanceProfile: e.target
                .value as AppSettings["performanceProfile"],
            })
          }
        >
          <option value="eco">Econômico</option>
          <option value="balanced">Equilibrado</option>
          <option value="performance">Desempenho</option>
        </select>
      </div>
      {hardware && (
        <div className="hardware-summary">
          <h3>Hardware</h3>
          <p>
            {hardware.architecture} · {hardware.os}
          </p>
          {hardware.totalMemory ? (
            <p>
              {(hardware.totalMemory / 2 ** 30).toFixed(1)} Go de mémoire totale
              {hardware.availableMemory
                ? ` · ${(hardware.availableMemory / 2 ** 30).toFixed(1)} Go libres/inactifs (estimation ponctuelle)`
                : ""}
            </p>
          ) : (
            <p>A memória exata precisa do aplicativo macOS.</p>
          )}
          {hardware.gpu && <p>{hardware.gpu}</p>}
        </div>
      )}
      <p className="settings-note">
        O Solar reutiliza os modelos carregados e evita pré-carregar um segundo modelo quando outro já está residente. Nenhuma configuração fictícia de GPU.
      </p>
      {hardware?.totalMemory &&
        models
          .filter(
            (m) => m.sizeBytes && m.sizeBytes > hardware.totalMemory! * 0.65,
          )
          .map((m) => (
            <p key={m.id} className="form-error">
              {m.name}: peso {(m.sizeBytes! / 2 ** 30).toFixed(1)} GB. Leve em conta
              também a memória de contexto; um modelo menor ou quantificado
              pode ser preferível.
            </p>
          ))}
      <h3>Últimas medições</h3>
      {!metrics.length ? (
        <p className="settings-note">
          As medições aparecem após uma resposta. Os tokens/segundo e o carregamento só são exibidos se o Ollama os fornecer.
        </p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Modelo</th>
                <th>Primeiro token</th>
                <th>Carregando</th>
                <th>Tokens/s</th>
                <th>Duração</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((m, i) => (
                <tr key={i}>
                  <td>{m.name}</td>
                  <td>
                    {m.value.firstTokenMs !== undefined
                      ? `${(m.value.firstTokenMs / 1000).toFixed(2)} s`
                      : "—"}
                  </td>
                  <td>
                    {m.value.loadMs !== undefined
                      ? `${(m.value.loadMs / 1000).toFixed(2)} s`
                      : "—"}
                  </td>
                  <td>{m.value.tokensPerSecond?.toFixed(1) ?? "—"}</td>
                  <td>{(m.value.totalMs / 1000).toFixed(1)} s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {error && <p className="form-error">{error}</p>}
    </>
  );
}
