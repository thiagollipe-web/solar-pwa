import {useState} from 'react';
import {DropdownMenu} from 'radix-ui';
import {disconnectConnection} from '../../services/solarConnect';
import type {PluginId} from '../../services/pluginCatalog';
export function ConnectionMenu({id,onRemoved}:{id:PluginId;onRemoved?:()=>void}){const[busy,setBusy]=useState(false),[error,setError]=useState('');return <><DropdownMenu.Root><DropdownMenu.Trigger disabled={busy}>Gerenciar</DropdownMenu.Trigger><DropdownMenu.Portal container={document.querySelector<HTMLElement>('.team-app')??undefined}><DropdownMenu.Content className="connection-menu" sideOffset={5}><DropdownMenu.Item disabled={busy} onSelect={()=>{setBusy(true);setError('');void disconnectConnection(id).then(()=>{window.dispatchEvent(new Event('solar-plugins-changed'));onRemoved?.();}).catch(e=>setError(String(e))).finally(()=>setBusy(false));}}>Desinstalar</DropdownMenu.Item></DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>{error&&<span role="alert">{error}</span>}</>;}
