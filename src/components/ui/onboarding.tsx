import {planName} from '../../services/solarPlans';
import { Button } from "./button";
import { appearanceStyle } from "../../services/appearance";
import { resolveTheme } from "../../services/theme";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Provider, Model, AppSettings } from "../../domain/types";
import type { Hardware } from "../../domain/extensions";
import { detectHardware, recommendModels } from "../../services/performance";
import { pullModel, type PullProgress } from "../../services/modelInstall";
import { refreshOllama } from "../../services/ollama";
import { inspectOllama, type OllamaStatus } from "../../services/ollamaNative";
import type { WorkBridge } from "./work-surface";
import { SubscriptionPage } from "./settings-overview";
import { readUsage, type SolarPlan } from "../../services/usage";
const presets = [
  {
    name: "Ollama",
    protocol: "ollama" as const,
    baseUrl: "http://127.0.0.1:11434",
  },
  {
    name: "Solar Cloud",
    protocol: "openai-compatible" as const,
    baseUrl: "https://api.gonkarouter.io/v1",
  },
  {
    name: "OpenAI",
    protocol: "openai-compatible" as const,
    baseUrl: "https://api.openai.com/v1",
  },
  {
    name: "Anthropic",
    protocol: "anthropic" as const,
    baseUrl: "https://api.anthropic.com/v1",
  },
  {
    name: "Compatible OpenAI",
    protocol: "openai-compatible" as const,
    baseUrl: "",
  },
];
// Préconfiguration de fournisseur : le protocole n'est pas limité aux
// préréglages (ex. "maritaca-proxy" pour la PWA).
type OnboardingPreset = { id?: string; name: string; protocol: Provider["protocol"]; baseUrl: string };
export function Onboarding({
  settings,
  providers,
  models,
  onSave,
  reload,
  renderForm,
  renderProviders,
  workBridge,
}: {
  settings: AppSettings;
  providers: Provider[];
  models: Model[];
  onSave: (s: AppSettings) => Promise<void>;
  reload: () => Promise<void>;
  renderForm: (
    preset: OnboardingPreset,
    onDone: () => void,
  ) => ReactNode;
  renderProviders: (onEdit:(preset:{id?:string;name:string;protocol:Provider["protocol"];baseUrl:string})=>void) => ReactNode;
  workBridge: React.MutableRefObject<WorkBridge | null>;
}) {
  const [step, setStep] = useState(0);
  const [planStep, setPlanStep] = useState(false);
  const [plan] = useState<SolarPlan>(() => { try { return readUsage().plan; } catch { return "starter"; } });
  const [chosen, setChosen] = useState<string[]>([]);
  const [editing, setEditing] = useState<string>();
  const [existingForm,setExistingForm]=useState<OnboardingPreset>();
  const [hardware, setHardware] = useState<Hardware>();
  const [progress, setProgress] = useState<PullProgress>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [download, setDownload] = useState("");
  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus | null>(null);
  const native = Boolean((window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
  const [pendingFolder, setPendingFolder] = useState<NonNullable<Awaited<ReturnType<WorkBridge["chooseDefaultProject"]>>> | null>(null);
  const [folderBusy, setFolderBusy] = useState(false);
  const controller = useRef<AbortController>();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    void detectHardware()
      .then(setHardware)
      .catch(() => {});
    return () => controller.current?.abort();
  }, []);
  const finish = async () => {
    try {
      await onSave({ ...settings, onboardingComplete: true });
    } catch (e) {
      setError(String(e));
    }
  };
  const detect = async () => {
    setBusy(true);
    setError("");
    try {
      const status = await inspectOllama("http://127.0.0.1:11434");
      setOllamaStatus(status);
      if (status.running) await refreshOllama();
      await reload();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };
  const pull = async (name: string) => {
    const local = providers.find((p) => p.protocol === "ollama" && p.enabled);
    if (!local) {
      setError("Instale e inicie o Ollama e detecte a conexão dele.");
      return;
    }
    setBusy(true);
    setDownload(name);
    setError("");
    setProgress(undefined);
    const request = new AbortController();
    controller.current = request;
    try {
      await pullModel(local.baseUrl, name, request.signal, setProgress);
      await detect();
      setDownload("");
    } catch (e) {
      setError(
        request.signal.aborted
          ? "Download cancelado. Você pode continuar com o mesmo modelo."
          : String(e),
      );
    } finally {
      controller.current = undefined;
      setBusy(false);
    }
  };
  return (
    <dialog ref={dialog} onCancel={event => event.preventDefault()}
      className="onboarding premium-onboarding"
      style={
        appearanceStyle(
          settings,
          resolveTheme(settings.theme),
        ) as React.CSSProperties
      }
      role="dialog"
      aria-modal="true"
      aria-label="Configuração do Solar"
    >
      <div className="onboarding-content">
        <div className={`solar-banner onboarding-banner ${plan}`}><img src="/solar-icon.png" alt=""/><span className="wordmark">Solar</span></div>
        <p className="onboarding-step-label">{planStep ? "SUA OFERTA" : `CONFIGURAÇÃO · ${step + 1} / 6`}</p>
        {planStep ? <><h1>Seu Solar, no seu ritmo.</h1><p>O Starter é gratuito. As ofertas Pro e Max são assinaturas mensais gerenciadas pelo Stripe.</p><SubscriptionPage cloudOnly/><Button className="primary-button" onClick={() => { setPlanStep(false); setStep(1); }}>Continuar com {planName(plan)}</Button><Button variant="ghost" onClick={() => setPlanStep(false)}>Voltar</Button></> : step === 0 ? (
          <>
            <h1>Welcome to Solar</h1>
            <p>
              Seu espaço para pensar, criar e trabalhar.
              <br />
              Local ou conectado, sem conta obrigatória.
            </p>
            <Button className="primary-button" onClick={() => setPlanStep(true)}>
              Começar
            </Button>
            <button className="text-button" onClick={() => void finish()}>
              Configurar mais tarde
            </button>
          </>
        ) : step === 1 ? (
          <>
            <h1>A você escolher</h1>
            <p>
              Você pode conectar vários provedores ou continuar sem chave de API.
            </p>
            <div className="onboarding-providers">
              {presets.map((p) => (
                <label key={p.name}>
                  <input
                    type="checkbox"
                    checked={chosen.includes(p.name)}
                    onChange={(e) =>
                      setChosen((v) =>
                        e.target.checked
                          ? [...v, p.name]
                          : v.filter((x) => x !== p.name),
                      )
                    }
                  />
                  {p.name}
                </label>
              ))}
            </div>
            <Button
              className="primary-button"
              onClick={() => {
                setStep(2);
                setEditing(chosen.find((c) => c !== "Ollama"));
              }}
            >
              Continuar
            </Button>
            <button className="text-button" onClick={() => setStep(3)}>
              Pular esta etapa
            </button>
          </>
        ) : step === 2 ? (
          <>
            <h1>Vamos conectar seus modelos</h1>
            {editing || existingForm ? (
              renderForm(
                existingForm ?? presets.find((p) => p.name === editing)!,
                () => {
                  setEditing(undefined);setExistingForm(undefined);
                },
              )
            ) : (
              <>
                <div className="artifact-tools">
                  {chosen
                    .filter((n) => n !== "Ollama")
                    .map((name) => (
                      <Button
                        key={name}
                        className="small-button"
                        onClick={() => setEditing(name)}
                      >
                        Configurar {name}
                      </Button>
                    ))}
                </div>
                {renderProviders(p=>{if(p.protocol!=='opencode'){setExistingForm({...p,protocol:p.protocol});setEditing(undefined);}})}
              </>
            )}
            {chosen.includes("Ollama") && (
              <section>
                <h2>Você já usa o Ollama?</h2>
                <p>
                  O Ollama executa modelos no seu Mac. Ele precisa estar iniciado para que o Solar possa detectá-los.
                </p>
                <Button
                  variant="outline"
                  className="small-button ollama-detect-button"
                  disabled={busy}
                  onClick={() => void detect()}
                >
                  {busy ? "Detecção em andamento…" : "Iniciar a detecção"}
                </Button>
                {ollamaStatus && <p className="ollama-onboarding-status" role="status">{!ollamaStatus.supported ? "A detecção está disponível no aplicativo macOS." : ollamaStatus.running ? ollamaStatus.models.length ? `Ollama ativo · ${ollamaStatus.models.length} modelo(s) detectado(s).` : "Ollama ativo · nenhum modelo baixado." : ollamaStatus.installed ? "O Ollama está instalado, mas parado. Inicie-o e execute a detecção novamente." : "O Ollama não está instalado neste Mac."}</p>}
                {ollamaStatus?.downloaded_models.length ? <p className="ollama-onboarding-status">Modelos téléchargés : {ollamaStatus.downloaded_models.join(", ")}</p> : null}
                {ollamaStatus?.error && <details className="ollama-technical"><summary>Detalhe técnico</summary><code>{ollamaStatus.error}</code></details>}
                <a
                  className="small-button"
                  href="https://ollama.com/download/mac"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Instalar o Ollama
                </a>
                <p className="settings-note">
                  Nenhum software é instalado automaticamente.
                </p>
              </section>
            )}
            <Button className="primary-button" onClick={() => setStep(3)}>
              Continuar
            </Button>
          </>
        ) : step === 3 ? (
          <>
            <h1>Um modelo adequado</h1>
            {models.some((m) => m.enabled && m.available !== false && providers.some(p=>p.id===m.providerId && p.protocol==="ollama")) || !chosen.includes("Ollama") ? (
              <p>
                {
                  models.filter((m) => m.enabled && m.available !== false)
                    .length
                }{" "}
                modelo(s) disponível(is). Você poderá trocá-los a qualquer momento.
              </p>
            ) : (
              <>
                <p>
                  {hardware?.totalMemory
                    ? `Seu aparelho tem ${(hardware.totalMemory / 2 ** 30).toFixed(0)} GB de memória.`
                    : "A memória exata está disponível no app macOS."}{" "}
                  Os tamanhos e as necessidades abaixo são estimativas, não uma garantia de velocidade.
                </p>
                {recommendModels(hardware?.totalMemory).map((m) => (
                  <div className="model-recommendation" key={m.name}>
                    <strong>{m.name}</strong>
                    <p>
                      ~{m.downloadGB} Go à télécharger · ~{m.memoryGB} Go de
                      mémoire recommandée
                      <br />
                      {m.use} · {m.speed} selon le matériel
                    </p>
                    <Button
                      className="small-button"
                      disabled={busy}
                      onClick={() => void pull(m.name)}
                    >
                      Baixar com o Ollama
                    </Button>
                  </div>
                ))}
              </>
            )}
            {progress && (
              <div role="status">
                <p>
                  {download} · {progress.status}
                </p>
                {progress.total && (
                  <>
                    <progress
                      max={progress.total}
                      value={progress.completed ?? 0}
                    />
                    <small>
                      {Math.round(
                        ((progress.completed ?? 0) / progress.total) * 100,
                      )}{" "}
                      % de la couche en cours
                    </small>
                  </>
                )}
                {busy && (
                  <Button
                    className="small-button"
                    onClick={() => controller.current?.abort()}
                  >
                    Cancelar
                  </Button>
                )}
              </div>
            )}
            <Button
              className="primary-button"
              disabled={busy}
              onClick={() => setStep(4)}
            >
              Continuar
            </Button>
          </>
        ) : step === 4 ? (
          <>
            <h1>Sua pasta de referência</h1>
            <p>Escolha uma pasta se quiser que o chat normal encontre arquivos relevantes quando você falar deles. O histórico de conversas continua salvo localmente pelo Solar.</p>
            {!native && <p className="settings-note">A pasta de referência persistente é configurada no aplicativo Solar instalado.</p>}
            {workBridge.current?.defaultProject() && <p className="settings-note">Dossier déjà validé : {workBridge.current.defaultProject()!.name}</p>}
            {pendingFolder && <p className="settings-note">Seleção: {pendingFolder.name}</p>}
            <div className="onboarding-folder-actions">
              <Button className="small-button" disabled={folderBusy || !native || !workBridge.current} onClick={() => void (async () => { setFolderBusy(true); setError(""); try { setPendingFolder(await workBridge.current?.chooseDefaultProject() ?? null); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível abrir o seletor de pasta."); } finally { setFolderBusy(false); } })()}>{folderBusy ? "Abrindo…" : "Escolher uma pasta"}</Button>
              {pendingFolder && <Button className="small-button" disabled={folderBusy} onClick={() => void (async () => { setFolderBusy(true); setError(""); try { if (!workBridge.current) throw new Error("O serviço de pastas não está pronto."); await workBridge.current.confirmDefaultProject(pendingFolder); setPendingFolder(null); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar esta pasta."); } finally { setFolderBusy(false); } })()}>Validar</Button>}
              {workBridge.current?.defaultProject() && <Button variant="ghost" className="small-button" disabled={folderBusy} onClick={() => void workBridge.current?.clearDefaultProject().then(() => setPendingFolder(null)).catch(e => setError(e instanceof Error ? e.message : "Não foi possível remover esta pasta."))}>Remover</Button>}
              <Button className="primary-button" onClick={() => setStep(5)}>Continuar</Button>
            </div>
          </>
        ) : (
          <>
            <h1>
              {models.some((m) => m.enabled && m.available !== false)
                ? "Solar is ready."
                : "Seu espaço está pronto."}
            </h1>
            <p>
              {models.some((m) => m.enabled && m.available !== false)
                ? "Escolha um modelo e comece a criar."
                : "Adicione um provedor nas configurações para começar a conversar."}
            </p>
            <Button className="primary-button" onClick={() => void finish()}>
              Começar a conversar
            </Button>
          </>
        )}
        {!planStep && step > 0 && step < 5 && (
          <button className="text-button" onClick={() => setStep((s) => s - 1)}>
            Voltar
          </button>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </dialog>
  );
}
