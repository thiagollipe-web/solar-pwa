import {authClient} from './auth';
import {currentAccountScope} from './accountScope';
import {providerFetch} from './transport';
import {acceptBillingStatus,billingSnapshot,resetBillingStatus,type BillingStatus} from './billingState';
import type {SolarPlan} from './solarPlans';
export {billingSnapshot};
export class BillingClientError extends Error{constructor(message:string,readonly code='billing_error'){super(message);}}
const base=()=>{
 const value=import.meta.env.VITE_SOLAR_BILLING_URL as string|undefined;
 if(!value)throw new BillingClientError('O pagamento ainda não está disponível nesta instalação.','not_ready');
 const url=new URL(value);if(url.protocol!=='https:'&&!(import.meta.env.DEV&&['localhost','127.0.0.1'].includes(url.hostname)))throw new BillingClientError('O serviço de pagamento precisa usar HTTPS.');
 return value.replace(/\/$/,'');
};
export const billingConfigured=()=>Boolean(import.meta.env.VITE_SOLAR_BILLING_URL);
export async function billingRequest(action:string,body?:unknown){
 if(!authClient)throw new BillingClientError('Conecte-se à sua conta do Solar para continuar.','sign_in');
 const scope=currentAccountScope(),{data,error}=await authClient.auth.getSession();
 if(error||!data.session)throw new BillingClientError('Conecte-se à sua conta do Solar para continuar.','sign_in');
 let response:Response;
 try{response=await providerFetch(`${base()}?action=${action}`,{method:action==='status'?'GET':'POST',headers:{Authorization:`Bearer ${data.session.access_token}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000)});}catch(reason){if(reason instanceof BillingClientError)throw reason;throw new BillingClientError('Não foi possível verificar sua assinatura. Verifique sua conexão e tente novamente.');}
 const payload=await response.json().catch(()=>null);
 if(scope!==currentAccountScope())throw new BillingClientError('A conta do Solar mudou. Tente novamente.');
 if(!response.ok)throw new BillingClientError(payload?.error??'O serviço de assinatura está indisponível.',payload?.code);
 if(!payload||typeof payload!=='object')throw new BillingClientError('Resposta do serviço de assinatura inválida.');
 return {payload,scope};
}
let pending:Promise<BillingStatus>|undefined;
export function refreshBilling():Promise<BillingStatus>{
 if(pending)return pending;
 pending=(async()=>{if(!authClient||!billingConfigured()){resetBillingStatus();return billingSnapshot();}const {data}=await authClient.auth.getSession();if(!data.session){resetBillingStatus();return billingSnapshot();}const {payload,scope}=await billingRequest('status');acceptBillingStatus(payload,scope);return billingSnapshot();})().finally(()=>{pending=undefined;});return pending;
}
export async function beginCheckout(plan:Exclude<SolarPlan,'starter'>){return (await billingRequest('checkout',{plan})).payload as {url:string;kind:'checkout'|'portal'};}
export async function customerPortal(){return (await billingRequest('portal')).payload as {url:string};}
export async function cancelSubscription(){const {payload,scope}=await billingRequest('cancel');acceptBillingStatus(payload,scope);return billingSnapshot();}
export function validateStripeUrl(value:string){const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||!['checkout.stripe.com','billing.stripe.com'].includes(url.hostname))throw new BillingClientError('Link de pagamento inválido.');return url.href;}
export async function openStripePage(value:string){
 const url=validateStripeUrl(value);
 if((window as Window&{__TAURI_INTERNALS__?:unknown}).__TAURI_INTERNALS__){const {invoke}=await import('@tauri-apps/api/core');await invoke('oauth_open',{url});}
 else{const tab=window.open(url,'_blank','noopener,noreferrer');void tab;}
}
export function initializeBilling(){
 const refresh=()=>{void refreshBilling().catch(()=>{});};refresh();window.addEventListener('focus',refresh);const visible=()=>{if(document.visibilityState==='visible')refresh();};document.addEventListener('visibilitychange',visible);const timer=window.setInterval(()=>{if(document.visibilityState==='visible')refresh();},30000);
 return ()=>{window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',visible);window.clearInterval(timer);};
}
