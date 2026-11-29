import {Popover} from 'radix-ui';
import {Store,Blocks,ChartNoAxesCombined,Cpu,LogOut,UserRound} from 'lucide-react';
import {useState} from 'react';
import type {AppSettings} from '../../domain/types';
export type AccountSection='marketplace'|'plugins'|'models'|'usage'|'account'|'logout';
export const accountSections=[{id:'marketplace',title:'Marketplace',hint:'Os agentes Solar',Icon:Store},{id:'plugins',title:'Plugins',hint:'Seus aplicativos',Icon:Blocks},{id:'models',title:'Provedores',hint:'Modelos locais e remotos',Icon:Cpu},{id:'usage',title:'Uso',hint:'Consumo de tokens',Icon:ChartNoAxesCombined},{id:'account',title:'Minha conta',hint:'Nome e foto',Icon:UserRound}] as const;
export function AccountPopover({settings,email,onSelect}:{settings:AppSettings;email:string;onSelect:(view:AccountSection)=>void}){
 const [open,setOpen]=useState(false),name=settings.profile?.name||email.split('@')[0]||'Minha conta';
 const avatar=<span className="team-account-avatar">{settings.profile?.avatar?<img src={settings.profile.avatar} alt=""/>:name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span>;
 const choose=(section:AccountSection)=>{setOpen(false);onSelect(section);};
 return <Popover.Root open={open} onOpenChange={setOpen}><Popover.Trigger asChild><button className="team-account-trigger" aria-label="Menu da conta">{avatar}</button></Popover.Trigger><Popover.Portal container={document.querySelector<HTMLElement>('.team-app')??undefined}><Popover.Content side="top" align="start" sideOffset={10} collisionPadding={12} className="apple-account-panel" aria-label="Conta Solar"><nav aria-label="Páginas da conta">{accountSections.map(({id,title,Icon})=><button key={id} onClick={()=>choose(id)}><Icon size={17}/><span>{title}</span></button>)}</nav><footer><button onClick={()=>choose('logout')}><LogOut size={16}/>{email?'Sair':'Conexão com o Solar'}</button></footer></Popover.Content></Popover.Portal></Popover.Root>;
}
