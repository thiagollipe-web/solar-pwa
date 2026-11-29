import { imageAttachment } from "./imageAttachment";
import { pastedContent } from "./pastedContent";
export async function fileAttachment(file:File) {
 if(file.type.startsWith("image/"))return imageAttachment(file);
 if(file.size>5_000_000)throw new Error("Escolha um documento com menos de 5 MB.");
 let content:string;
 if(/\.pdf$/i.test(file.name)) {
   const pdf=await import("pdfjs-dist");const worker=await import("pdfjs-dist/build/pdf.worker.min.mjs?url");pdf.GlobalWorkerOptions.workerSrc=worker.default;
   const task=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),useSystemFonts:true});
   task.onPassword=()=>{void task.destroy();};
   try {const doc=await task.promise;if(doc.numPages>100)throw new Error("Este PDF passa de 100 páginas. Importe um trecho.");const pages:string[]=[];let length=0;for(let n=1;n<=doc.numPages;n++){const page=await doc.getPage(n);const text=await page.getTextContent();const value=text.items.map(item=>"str" in item ? item.str+(item.hasEOL?"\n":" "):"").join("");length+=value.length;if(length>500_000)throw new Error("O texto do documento é muito longo. Importe um trecho.");pages.push(value);}content=pages.join("\n\n");}catch(e){throw e instanceof Error && /dépasse|trop long/.test(e.message)?e:new Error("PDF ilegível ou protegido. Escolha um PDF com texto.");}finally{await task.destroy();}
 }else if(/\.docx$/i.test(file.name)) {const mammoth=await import("mammoth");try{content=(await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()})).value;}catch{throw new Error("Este arquivo do Word está ilegível. Escolha um documento .docx válido.");}}
 else {if(!/\.(txt|md|csv|json|js|jsx|ts|tsx|py|html|css|log|yaml|yml|xml|sh|rs|sql)$/i.test(file.name) && !file.type.startsWith("text/"))throw new Error("Escolha uma imagem, um PDF, um documento do Word (.docx), texto ou código.");content=await file.text();}
 if(!content.trim())throw new Error("Este documento não contém texto legível. Para um scan, importe uma imagem com um modelo vision.");
 if(content.length>500_000)throw new Error("O texto do documento é muito longo. Importe um trecho.");
 return {...pastedContent(content),title:file.name};
}
