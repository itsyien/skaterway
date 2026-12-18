import {normalise} from './athlete-model.mjs';
import {t,icon,future} from './ui.mjs';

export function candidate(raw) {
  const lines=raw.trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const link=raw.match(/(?:https?:\/\/)?(?:webapp|www)\.sportity\.com\/[^\s<>"']+/i)?.[0];
  if(link) return (/^https?:/i.test(link)?'':'https://')+link.replace(/[.,;)]+$/,'');
  const key=s=>s.toUpperCase().replaceAll('O','0').replace(/[|IL]/g,'1').replace(/[^A-Z0-9]/g,'');
  const tokens=raw.split(/\s+/).map(key);
  const known=[...new Set(future().map(m=>m.sportityCode).filter(c=>c&&tokens.includes(key(c))))];
  if(known.length) return known.length===1?known[0]:'';
  const explicit=raw.match(/(?:sportity(?:\s+(?:code|password))?|code(?:\s+sportity)?|password|mot de passe)\s*[:=–-]?\s+([a-z0-9_-]{4,65})\b/i);
  const codes=lines.filter(v=>/^[a-z0-9_-]{4,65}$/i.test(v)&&/\d/.test(v)&&/[a-z]/i.test(v));
  if(explicit && !/^(sportity|code|password|channel|link|public|event)$/i.test(explicit[1])) return explicit[1];
  if(codes.length===1) return codes[0];
  if(lines.length===1 && /^[A-Z0-9_-]{4,65}$/.test(lines[0]))return lines[0];
  return '';
}
export function screenshot(root,input,person,signal){
  root.innerHTML='<label class="btn secondary upload-label">'+icon('file-text',17)+t('Choose image or PDF','Choisir une image ou un PDF','选择图片或 PDF')+'<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf"></label><small>'+t('Sportity code, link or start list · Read on this device','Code, lien Sportity ou liste de départ · Lecture sur cet appareil','Sportity 代码、链接或出发名单 · 本机识别')+'</small><div role="status"></div><div class="scan-lines"></div>';
  const file=root.querySelector('input'),message=root.querySelector('[role=status]'),lines=root.lastElementChild;
  let raw='';

  function filter(){
    if(!raw)return;
    const q=normalise(person.value);
    const rows=raw.split('\n');
    lines.textContent=(!q?rows:rows.filter(row=>normalise(row).includes(q))).join('\n')||t('No match in this file.','Aucun résultat dans cette image.','文件中没有匹配项。');
  }
  person.addEventListener('input',filter);
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    file.value=''; raw=lines.textContent='';
    const pdf=f.type==="application/pdf";
    if((!pdf&&!/^image\/(png|jpeg|webp)$/.test(f.type))||f.size>10485760){
      message.textContent=t('Choose a PNG, JPEG, WebP or PDF up to 10 MB.','PNG, JPEG, WebP ou PDF de 10 Mo maximum.','请选择不超过 10 MB 的 PNG、JPEG、WebP 或 PDF。');return;
    }
    const before=input.value;
    file.disabled=true;
    message.textContent=t('Reading file…','Lecture du fichier…','正在识别文件…');
    let timer,worker,ended=false;
    const stop=()=>{ended=true;worker?.terminate()};
    signal.addEventListener('abort',stop,{once:true});
    try{
      const run=async()=>{
        if(pdf){
          const {pdfText}=await import('./pdf-text.mjs');
          return pdfText(f,signal);
        }
        const bitmap=await createImageBitmap(f);
        const canvas=document.createElement('canvas'),scale=Math.min(2,3200/Math.max(bitmap.width,bitmap.height));
        canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
        const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
        const {default:ocr}=await import('./assets/ocr/tesseract.esm.min.js');
        const base=new URL('./assets/ocr/',import.meta.url).href;
        worker=await ocr.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',langPath:base.slice(0,-1),workerBlobURL:false,cacheMethod:'none',errorHandler:()=>{}});
        if(signal.aborted||ended){worker.terminate();return ''}
        await worker.setParameters({tessedit_pageseg_mode:'6'});
        return (await worker.recognize(canvas)).data.text.trim();
      };
      raw=await Promise.race([run(),new Promise((_,reject)=>{timer=setTimeout(reject,45000)})]);
      if(signal.aborted)return;
      if(!raw)throw Error();
      const code=candidate(raw);
      if(code && before===input.value && !input.readOnly){
        input.value=code;input.dispatchEvent(new Event('input',{bubbles:true}));
        message.textContent=t('Check the code or link above, then select Find races.','Vérifiez le code ou le lien, puis lancez la recherche.','请核对代码或链接，再查询场次。');
        if(!pdf)raw="";
        input.focus();
      }else{
        message.textContent=t('Check the text below. Filter by name or bib above. Enter a code for live updates.','Vérifiez le texte. Filtrez par nom ou dossard. Ajoutez un code pour les mises à jour.','请核对下方文字。可用姓名或号码筛选，输入代码获取更新。');
      }
      filter();
     }catch{message.textContent=pdf?t('Use a text PDF up to 100 pages, or upload a screenshot of the page.','Utilisez un PDF texte de 100 pages maximum ou une capture.','请选择不超过 100 页的文字 PDF，或上传页面截图。'):t('Couldn’t read this image. Crop around the code or enter it manually.','Image illisible. Recadrez le code ou saisissez-le.','未能读取截图。请裁剪代码区域或手动输入。')}
    finally{clearTimeout(timer);signal.removeEventListener('abort',stop);stop();file.disabled=false}
  }
}