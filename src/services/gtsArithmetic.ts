/** Narrow, deterministic expense calculation for explicit budget + travel +
 * nightly lodging requests. Unsupported wording, extra numbers, and ambiguous
 * expressions return undefined and continue through the normal agent path. */
export function verifiedTravelBudget(text:string):string|undefined{
 const normal=text.toLocaleLowerCase('pt-BR').replace(/\s+/g,' ').trim();
 if(normal.length>1000||/\b(?:envoie|envoyer|cherche|recherche|réserve|réserver|achète|achète|publie|crée|modifie|enregistre|puis|ensuite|compare|comparaison|répartis|ajoute|inclu|taxe|taxes|assurance)\b/i.test(normal)||!/(?:combien|reste|remaining)/.test(normal)||!/(?:repas|nourriture|dépenses|depenses)/.test(normal))return;
 const number='(\\d{1,7}(?:[.,]\\d{1,2})?)';
 const budget=normal.match(new RegExp('(?:dispose de|budget(?: est| de| :)?|j.ai)\\s*'+number+'\\s*(?:€|euros?)'));
 const travel=normal.match(new RegExp('(?:train|transport|trajet)\\s+(?:coûte|coute|est à|est a|à|a)\\s*'+number+'\\s*(?:€|euros?)'));
 const lodging=normal.match(new RegExp('(?:et\\s+)?(une|deux|trois|quatre|cinq|\\d{1,2})\\s+nuits?\\s+(?:coûtent|coutent|coûte|coute|à|a)\\s*'+number+'\\s*(?:€|euros?)\\s*(?:chacune|par nuit|la nuit)'));
 if(!budget||!travel||!lodging)return;
 // Reject every number not belonging to the three matched spans. This avoids
 // dropping an extra expense, condition or separate quantity in the request.
 const spans=[budget,travel,lodging].map(m=>[m.index!,m.index!+m[0].length]);
 for(const m of normal.matchAll(/\d+(?:[.,]\d+)?/g))if(!spans.some(([a,b])=>m.index!>=a&&m.index!<b))return;
 const count=({une:1,deux:2,trois:3,quatre:4,cinq:5} as Record<string,number>)[lodging[1]]??Number(lodging[1]);
 if(!Number.isSafeInteger(count)||count<1||count>31)return;
 const cents=(s:string)=>{const [a,b='']=s.replace(',','.').split('.');return BigInt(a)*100n+BigInt((b+'00').slice(0,2));};
 const amount=cents(budget[1]),transport=cents(travel[1]),night=cents(lodging[2]);const remain=amount-transport-BigInt(count)*night;
 const fmt=(n:bigint)=>{const sign=n<0n?'-':'',v=n<0n?-n:n;return sign+(v/100n).toString()+(v%100n?','+(v%100n).toString().padStart(2,'0'):'');};
 return `Il ${remain<0n?'manque':'reste'} ${fmt(remain<0n?-remain:remain)} € para as refeições: ${fmt(amount)} − ${fmt(transport)} − (${count} × ${fmt(night)}) = ${fmt(remain)} €.`;
}
