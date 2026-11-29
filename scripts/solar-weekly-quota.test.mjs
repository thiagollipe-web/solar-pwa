import assert from 'node:assert/strict';
import {build} from 'esbuild';import {mkdtemp,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});
const values=new Map();globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};globalThis.window={dispatchEvent(){}};
const dir=await mkdtemp(join(tmpdir(),'solar-weekly-'));
try{const b=await build({stdin:{contents:"export * from './src/services/usage.ts'; export * from './src/services/solarPlans.ts';",resolveDir:process.cwd()},platform:'node',bundle:true,format:'esm',write:false,define:{'import.meta.env':'{}'}});const f=join(dir,'test.mjs');await writeFile(f,b.outputFiles[0].text);const s=await import(pathToFileURL(f));const now=Date.now();
for(const plan of ['starter','pro','max'])assert.equal(s.effectiveSolarLimits(plan).weeklyTokens,10_000_000);
const event={id:'measured',at:now,local:false,solar:true,tokens:2_500_000};let q=s.usageSnapshot({version:2,plan:'starter',events:[event]},now).solarWeekly;assert.equal(q.remaining,7_500_000);assert.equal(q.remainingPercent,75);assert.equal(q.limit,10_000_000);
assert.equal(s.usageSnapshot({version:2,plan:'starter',events:[event]},now+s.WEEK).solarWeekly.used,0);
const first=await s.beginUsage(false,9_000_000,true);const second=await s.beginUsage(false,2_000_000,true);assert.equal(first.reserved,9_000_000);assert.equal(second.reserved,1_000_000);await assert.rejects(s.beginUsage(false,1,true),/épuisé/);await second.settle(null);await first.settle(2_500_000);assert.equal(s.usageSnapshot(s.readUsage()).solarWeekly.remaining,7_500_000);
const own=await s.beginUsage(false,20_000_000,false);await own.settle(20_000_000);assert.equal(s.usageSnapshot(s.readUsage()).solarWeekly.remaining,7_500_000);console.log('PASS plafond 10M, 25% consommés, expiration à 7 jours, réservations, blocage, annulation, règlement réel et fournisseur personnel exclu.');
}finally{await rm(dir,{recursive:true,force:true});}
