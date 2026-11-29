import type {ToolDefinition} from './toolRegistry.ts';
/** Exact decimal addition of already supplied numbers, not an evaluator and
 * not a parser of untrusted prose. No filesystem, network or code execution. */
export const needsArithmetic=(text:string)=>/calcul|addition|\bsomme\b|\bbudget\b|montant total|total (?:des|de|du)|combien reste|différence|multipli|\bsum\b/i.test(text);
function decimal(value:number){
 if(!Number.isFinite(value)||Math.abs(value)>Number.MAX_SAFE_INTEGER)throw Error('Valor numérico não finito ou fora da precisão segura.');
 const [coefficient,power='0']=String(value).toLowerCase().split('e');
 const [whole,fraction='']=coefficient.split('.');const scale=fraction.length-Number(power);
 let integer=BigInt(whole+fraction);if(scale<0)integer*=10n**BigInt(-scale);
 return{integer,scale:Math.max(0,scale)};
}
export function computeNumbers(input:unknown,signal:AbortSignal){
 signal.throwIfAborted();const {operation,values}=input as {operation:string;values:number[]};
 if(!['sum','subtract','multiply','count','min','max'].includes(operation)||!Array.isArray(values)||!values.length||values.length>1000||(['subtract','multiply'].includes(operation)&&values.length<2)||(operation==='multiply'&&values.length>100))throw Error('Cálculo fora do contrato.');
 const numbers=values.map(decimal);let value:string;
 if(operation==='count')value=String(values.length);
 else if(operation==='min'||operation==='max')value=String(operation==='min'?Math.min(...values):Math.max(...values));
 else{const scale=operation==='multiply'?numbers.reduce((n,v)=>n+v.scale,0):Math.max(...numbers.map(n=>n.scale));if(scale>4000)throw Error('Cálculo fora do contrato.');const result=operation==='multiply'?numbers.reduce((n,v)=>n*v.integer,1n):numbers.reduce((n,v,i)=>n+(operation==='subtract'&&i>0?-1n:1n)*v.integer*10n**BigInt(scale-v.scale),0n);const negative=result<0n,raw=(negative?-result:result).toString().padStart(scale+1,'0');value=(negative?'-':'')+(scale?raw.slice(0,-scale)+'.'+raw.slice(-scale):raw);if(scale)value=value.replace(/0+$/,'').replace(/\.$/,'');}
 return{operation,count:values.length,value,exact:true,note:'Cálculo sobre os valores fornecidos; a correspondência deles com as fontes precisa ser verificada.'};
}
export const gtsComputeTool:ToolDefinition={name:'solar.compute',pluginId:'solar',description:'Cálculo local determinístico sobre números já lidos: soma, subtração (primeiro valor menos os seguintes), multiplicação decimal exata, contagem, mínimo ou máximo. Copie os valores de origem; não deduza um valor ausente. Nenhum código executado.',parameters:{type:'object',properties:{operation:{type:'string',enum:['sum','subtract','multiply','count','min','max']},values:{type:'array',minItems:1,maxItems:1000,items:{type:'number'}}},required:['operation','values'],additionalProperties:false},permissions:[],risk:'read',externalEffects:false,parallelSafe:true,execute:async(input,signal)=>computeNumbers(input,signal)};
