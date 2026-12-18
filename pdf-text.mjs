// Only loaded after a local PDF is selected. No document is sent to the server.
import { getDocument, GlobalWorkerOptions } from './assets/pdf/pdf.min.mjs';
GlobalWorkerOptions.workerSrc=new URL('./assets/pdf/pdf.worker.min.mjs',import.meta.url).href;
export async function pdfText(file,signal){
  const data=await file.arrayBuffer();
  signal.throwIfAborted();
  const task=getDocument({data,isEvalSupported:false,stopAtErrors:true});
  const stop=()=>task.destroy();
  signal.addEventListener('abort',stop,{once:true});
  try{
    const doc=await task.promise;
    if(doc.numPages>100)throw Error('limit');
    const lines=[];
    let size=0;
    for(let i=1;i<=doc.numPages;i++){
      const page=await doc.getPage(i);
      const {items}=await page.getTextContent();
      let line='';
      for(const item of items){
        if(typeof item.str!=='string')continue;
        size+=item.str.length;
        if(size>1000000)throw Error('limit');
        line+=item.str;
        if(item.hasEOL){lines.push(line);line=''}
      }
      if(line)lines.push(line);
      page.cleanup();
    }
    return lines.join('\n').trim();
  }finally{
    signal.removeEventListener('abort',stop);
    await task.destroy();
  }
}
