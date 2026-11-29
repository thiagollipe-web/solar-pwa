import {WhatsNew} from "./components/ui/whats-new";
import {SolarLaunch} from "./components/ui/solar-launch";
import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import "./styles/atlas.css";
import "./styles/plugins.css";
import "./solar-composer-reference.css";
import "./solar-scene-integration.css";
import "./styles/personal-update.css";
import { authClient } from "./services/auth";
import { initializeBilling } from "./services/billing";
import { initializeAccountScope } from "./services/accountScope";
import { startInstallationTelemetry } from "./services/installTelemetry";
import { ensureMaritacaProxyProvider } from "./services/maritacaProxy";
const App=lazy(()=>import.meta.env.VITE_SOLAR_EXPERIENCE==="classic"?import("./ui/App").then(module=>({default:module.App})):import("./ui/AgentApp").then(module=>({default:module.AgentApp})));
async function start(){
 const boot=document.getElementById('root')!;
 const waiting=document.createElement('div');waiting.setAttribute('role','status');waiting.style.cssText='position:fixed;inset:0;display:grid;place-content:center;text-align:center;gap:12px;font:15px -apple-system,system-ui;color:#888;background:#121212';
 const title=document.createElement('strong');title.textContent='Abrindo o Solar…';const hint=document.createElement('span');hint.textContent='Preparando seu espaço…';waiting.append(title,hint);boot.replaceChildren(waiting);

 if(new URLSearchParams(location.hash.slice(1)).get("type")==="recovery")sessionStorage.setItem("solar.auth.recovery","true");
 let id:string|undefined;
 if(authClient){const {data}=await authClient.auth.getSession();id=data.session?.user.id;}
 initializeAccountScope(id);
 initializeBilling();
 startInstallationTelemetry();
 // PWA : fournisseur Maritaca (proxy Brittech) préconfiguré, sans clé côté client.
 void ensureMaritacaProxyProvider().catch(() => {});
 // PWA : service worker de l'app shell, en production uniquement.
 if (typeof navigator !== "undefined" && "serviceWorker" in navigator && import.meta.env.PROD) {
   window.addEventListener("load", () => { void navigator.serviceWorker.register("./sw.js").catch(() => {}); });
 }
 authClient?.auth.onAuthStateChange((event,session)=>{if(event==="PASSWORD_RECOVERY")sessionStorage.setItem("solar.auth.recovery","true");if((session?.user.id??undefined)!==id)window.location.reload();});
 createRoot(document.getElementById("root")!).render(<StrictMode><SolarLaunch><Suspense fallback={<div className="app-loading" role="status">Abrindo o Solar…</div>}><App/><WhatsNew/></Suspense></SolarLaunch></StrictMode>);
}
void start().catch(()=>{document.getElementById("root")!.textContent="Não foi possível abrir o Solar. Recarregue o aplicativo para tentar novamente.";});
