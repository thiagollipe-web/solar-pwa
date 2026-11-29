import {useState,useEffect,useRef,useCallback,type ReactNode} from 'react';
import {SolarCodeTransition} from './solar-code-transition';
import './solar-launch.css';
export function SolarLaunch({children}:{children:ReactNode}){
 const content=useRef<HTMLDivElement>(null);
 const[phase,setPhase]=useState<'code'|'done'>(()=>matchMedia('(prefers-reduced-motion:reduce)').matches?'done':'code');
 const finishLaunch=useCallback(()=>setPhase('done'),[]);
 useEffect(()=>{content.current?.toggleAttribute('inert',phase!=='done');},[phase]);
 return <><div ref={content}>{children}</div>{phase==='code'&&<SolarCodeTransition onDone={finishLaunch}/>}</>;
}
