/** Supplied calendar data can be analysed without claiming to have consulted a
 * live calendar. Real reads/writes and mixed requests still require tools. */
export function requiresMissionEvidence(goal:string,scopedServices?:string[],kind?:string){
 if(scopedServices?.length||kind)return true;
 const supplied=/^mon agenda fictif\s*:/i.test(goal.trim())&&/\b\d{1,2}\s*h\b/i.test(goal);
 const external=/\b(?:google|outlook|connecte|connecté|connecteur|consulte|vérifie|synchronise|lis|envoie|crée|ajoute|modifie|supprime|déplace|enregistre|planifie|réserve|publie)\b/i.test(goal);
 if(supplied&&!external)return false;
 return /\b(?:gmail|github|agenda|drive|fichier|dossier|slack|linear|notion)\b/i.test(goal);
}
