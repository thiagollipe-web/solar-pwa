import {useEffect,useState} from 'react';
import {authClient} from '../../services/auth';
import {billingSnapshot,cancelSubscription,customerPortal,openStripePage,refreshBilling,billingConfigured} from '../../services/billing';
import {planName} from '../../services/solarPlans';
import {Button} from './button';
import {SetupModal} from './setup-modal';
import {AccountDialog} from './account-dialog';
export function BillingAccountControls(){
 const [state,setState]=useState(billingSnapshot),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[error,setError]=useState(''),[signedIn,setSignedIn]=useState(false),[accountOpen,setAccountOpen]=useState(false);
 useEffect(()=>{
   const update=()=>setState(billingSnapshot());window.addEventListener('solar-billing-change',update);
   void authClient?.auth.getSession().then(({data})=>setSignedIn(Boolean(data.session)));
   void refreshBilling().catch(reason=>setError(reason instanceof Error?reason.message:'Não foi possível verificar.'));
   return()=>window.removeEventListener('solar-billing-change',update);
 },[]);
 const end=state.currentPeriodEnd?new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'long',year:'numeric'}).format(state.currentPeriodEnd):undefined;
 const action=async(operation:()=>Promise<void>)=>{setBusy(true);setError('');try{await operation();}catch(reason){setError(reason instanceof Error?reason.message:'Operação impossível.');}finally{setBusy(false);}};
 return <section id="solar-billing-management" className="billing-account" aria-label="Gerenciamento da assinatura"><div><strong>{planName(state.plan)}{state.plan==='starter'?' · grátis':''}</strong><p className="billing-note">{state.cancelAtPeriodEnd?`Cancelamento programado${end?` · acesso até ${end}`:''}.`:state.plan!=='starter'?`Renovação mensal${end?` · próximo vencimento em ${end}`:''}.`:signedIn?'Sua oferta está vinculada à sua conta Solar.':'Entre para recuperar sua assinatura.'}</p></div>
 {signedIn?<div className="billing-actions"><Button variant="outline" disabled={busy||!billingConfigured()} onClick={()=>void action(async()=>{await refreshBilling();})}>Atualizar minha oferta</Button>{state.subscriptionId&&<><Button variant="outline" disabled={busy} onClick={()=>void action(async()=>{await openStripePage((await customerPortal()).url);})}>Gerenciar o faturamento</Button><Button variant="ghost" disabled={busy||state.cancelAtPeriodEnd} onClick={()=>setConfirm(true)}>{state.cancelAtPeriodEnd?'Assinatura cancelada':'Cancelar a assinatura'}</Button></>}</div>:<Button variant="outline" onClick={()=>setAccountOpen(true)}>Entrar no Solar</Button>}
 {error&&<p role="alert" className="form-error">{error}</p>}
 <SetupModal open={confirm} onOpenChange={value=>{if(!busy)setConfirm(value);}} title="Cancelar sua assinatura?" description={`A renovação automática será interrompida. ${end?`Você mantém ${planName(state.plan)} até ${end}.`:'Seu acesso é mantido até o fim do período já pago.'} Depois, sua conta volta para o Starter; seus agentes e conversas são mantidos.`} tone={state.plan}><div className="billing-actions"><Button variant="outline" disabled={busy} onClick={()=>setConfirm(false)}>Manter minha assinatura</Button><Button disabled={busy} onClick={()=>void action(async()=>{await cancelSubscription();setConfirm(false);})}>{busy?'Cancelamento…':'Confirmar o cancelamento'}</Button></div>{error&&<p role="alert" className="form-error">{error}</p>}</SetupModal>
 <AccountDialog open={accountOpen} onClose={()=>setAccountOpen(false)}/></section>;
}
