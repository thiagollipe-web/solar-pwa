import {useEffect,useRef,useState} from 'react';

const GLYPHS=['+','*','R','P','{','}','/','<','>','=','·',';','0','1','λ','_'];

/** Brief terminal-like code field that expands across the black launch surface. */
export function SolarCodeTransition({onDone}:{onDone:()=>void}){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 const transitionRef=useRef<HTMLDivElement>(null);
 const[opening,setOpening]=useState(false);
 useEffect(()=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){onDone();return;}
  const canvas=canvasRef.current,ctx=canvas?.getContext('2d');
  if(!canvas||!ctx){const timer=window.setTimeout(()=>setOpening(true),420);const end=window.setTimeout(onDone,1070);return()=>{clearTimeout(timer);clearTimeout(end);};}
  let raf=0,started=performance.now(),width=0,height=0,dpr=1;
  const resize=()=>{dpr=Math.min(devicePixelRatio||1,2);width=canvas.clientWidth;height=canvas.clientHeight;canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));};
  resize();window.addEventListener('resize',resize);
  const seed=(x:number,y:number)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
  const draw=(now:number)=>{
   const elapsed=now-started,progress=Math.min(1,elapsed/620);
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#050506';ctx.fillRect(0,0,width,height);
   const cellW=17,cellH=18,cols=Math.ceil(width/cellW),rows=Math.ceil(height/cellH),maxRadius=Math.hypot(width,height)*.74;
   ctx.font='12px ui-monospace, SFMono-Regular, Menlo, monospace';ctx.textAlign='center';ctx.textBaseline='middle';
   for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const chance=seed(x,y);if(chance>.29)continue;
    const px=x*cellW+cellW/2,py=y*cellH+cellH/2;
    const dist=Math.hypot(px-width/2,py-height/2),edge=progress*maxRadius+(chance-.5)*42;
    if(dist>edge)continue;
    const age=Math.max(0,progress-dist/maxRadius),fade=Math.min(1,age*7)*(.3+seed(x+41,y+17)*.55);
    const color=seed(x+9,y+5)>.82?'#b9a6cf':seed(x+7,y+31)>.86?'#a3c9c2':'#96919e';
    ctx.globalAlpha=fade;ctx.fillStyle=color;ctx.fillText(GLYPHS[Math.floor(seed(x+19,y+73)*GLYPHS.length)],px,py);
   }
   ctx.globalAlpha=1;
   if(elapsed<620)raf=requestAnimationFrame(draw);
  };
  raf=requestAnimationFrame(draw);
  const split=window.setTimeout(()=>{
   // Freeze the fully expanded code into the two moving panels. This keeps one
   // continuous image on screen instead of fading the code before the app opens.
   try{transitionRef.current?.style.setProperty('--solar-code-image',`url("${canvas.toDataURL('image/png')}")`);}catch{}
   setOpening(true);
  },650),end=window.setTimeout(onDone,1300);
  return()=>{cancelAnimationFrame(raf);clearTimeout(split);clearTimeout(end);window.removeEventListener('resize',resize);};
 },[onDone]);
 return <div ref={transitionRef} className={`solar-transition${opening?' is-opening':''}`} role="status" aria-label="Ouverture de Solar" aria-live="polite">
  <canvas ref={canvasRef} aria-hidden="true"/>
  <div className="solar-transition-half solar-transition-left" aria-hidden="true"/>
  <div className="solar-transition-half solar-transition-right" aria-hidden="true"/>
 </div>;
}
