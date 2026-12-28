import {LIMIT_BYTES,LIMIT_PIXELS,PRESETS,CHECKLIST,parseImageHeader,analyseImage,formatBytes,report,statusFor,cropLoss} from './core.mjs';
const $=id=>document.getElementById(id), el=(tag,cls,txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node};
let state={image:null,preset:PRESETS[1],manual:[],checks:[],notes:''},objectURL=null,sequence=0,installPrompt,toastTimer;
const statusSymbols={pass:'✓',review:'!',fail:'×'};
for(const p of PRESETS){const option=el('option','',p.name+' — '+p.detail);option.value=p.id;$('preset').append(option)}$('preset').value=state.preset.id;
function statusToast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3200)}
function showError(msg){$('error').textContent=msg;$('error').hidden=!msg}
function releaseURL(){if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}}
function resetReview(){state.manual=[];state.notes='';$('notes').value='';document.querySelectorAll('#manualChecks input').forEach(c=>c.checked=false)}
function clearImage(){sequence++;releaseURL();state.image=null;$('file').value='';$('preview').removeAttribute('src');$('loading').hidden=true;showError('');resetReview();render()}
function renderManual(){
 $('manualChecks').replaceChildren();for(const item of CHECKLIST){const label=el('label','checkitem');const c=el('input');c.type='checkbox';c.id='manual-'+item.id;c.checked=state.manual.includes(item.id);c.addEventListener('change',()=>{state.manual=c.checked?[...new Set([...state.manual,item.id])]:state.manual.filter(id=>id!==item.id);updateSummary()});const t=el('span');t.append(el('strong','',item.title),el('small','',item.desc));label.append(c,t);$('manualChecks').append(label)}
}
function updateSummary(){
 const m=state.manual.length;$('manualCount').textContent=m+' / '+CHECKLIST.length+' checked';$('progress').value=m;$('progressLabel').textContent=Math.round(m/CHECKLIST.length*100)+'%';
 const active=Boolean(state.image);$('exportBtn').disabled=!active;$('clearBtn').disabled=!active;
 document.querySelectorAll('#manualChecks input').forEach(c=>c.disabled=!active);$('notes').disabled=!active;
 const badge=$('resultBadge');badge.className='chip';
 if(!active){badge.textContent='Waiting for file';$('summaryTitle').textContent='Waiting for artwork';$('summaryText').textContent='Your report will contain only metadata and review findings.';return}
 const s=statusFor(state.checks,state.manual),level=state.checks.some(c=>c.level==='fail')?'fail':state.checks.some(c=>c.level==='review')||m<CHECKLIST.length?'review':'pass';
 badge.classList.add(level);badge.textContent=level==='pass'?'Checks complete':level==='fail'?'Export too small':state.checks.some(c=>c.level==='review')?'Review needed':'Manual pending';$('summaryTitle').textContent=s;$('summaryText').textContent='Report includes measured properties and your '+m+' manual confirmation'+(m===1?'':'s')+'. It does not include the image.';
}
function renderPreview(){
 const im=state.image, p=state.preset, orig=$('originalToggle').checked, frame=$('previewFrame');
 $('empty').hidden=Boolean(im);$('imageStage').hidden=!im;
 if(!im){$('stageLabel').textContent='PREVIEW / NO IMAGE';return}
 const w=orig?im.width:p.w,h=orig?im.height:p.h;frame.style.setProperty('--ar',w+'/'+h);frame.style.setProperty('--pw',Math.min(440,290*w/h)+'px');
 const [t,r,b,l]=p.safe;for(const [name,value] of [['top',t],['right',r],['bottom',b],['left',l]])frame.style.setProperty('--'+name,value+'%');
 $('safeOverlay').hidden=!$('overlayToggle').checked||orig;
 $('stageLabel').textContent='PREVIEW / '+(orig?'ORIGINAL':'CENTERED TARGET');
 const loss=cropLoss(im.width,im.height,p.w,p.h),desc=orig?`${im.width} × ${im.height} original`:`${p.w} × ${p.h} target / ${Math.round(100*Math.max(loss.horizontal,loss.vertical))}% crop on one axis`; $('stageCaption').textContent=desc+(orig?' · Overlay off in original mode':' · Approximate guide, not platform UI');
}
function render(){
 const p=state.preset,im=state.image;
 $('presetHint').textContent=`Design target: ${p.w} × ${p.h} px · ${formatBytes(p.maxBytes)} budget.`;
 $('source').textContent=p.source;$('sourceLink').hidden=!p.url;if(p.url)$('sourceLink').href=p.url;
 renderPreview();
 $('dim').textContent=im?im.width+' × '+im.height:'—';$('size').textContent=im?formatBytes(im.bytes):'—';$('format').textContent=im?im.format:'Image format';$('ratio').textContent=im?(im.width/im.height).toFixed(2)+':1':'—';
 state.checks=im?analyseImage(im,p):[];$('checks').replaceChildren();$('findCount').textContent=state.checks.filter(c=>c.level==='pass').length+' / 4 passed';
 if(!im)$('checks').append(el('p','placeholder','Load an image to inspect its actual export properties.'));else for(const c of state.checks){const row=el('div','check-row'),icon=el('span','icon-status '+c.level,statusSymbols[c.level]);icon.setAttribute('aria-hidden','true');const block=el('div');block.append(el('strong','',c.title),el('p','',c.desc));row.append(icon,block,el('span','result-label '+c.level,c.level));$('checks').append(row)}
 updateSummary();
}
async function readFile(file){if(!file)return;const seq=++sequence;showError('');releaseURL();state.image=null;$('preview').removeAttribute('src');resetReview();render();$('loading').hidden=false;let nextUrl=null;
 try{
  if(file.size>LIMIT_BYTES)throw Error('This file exceeds the 20 MB local safety limit. Try a smaller export.');
  if(file.size===0)throw Error('This file is empty.');
  const bytes=new Uint8Array(await file.arrayBuffer());const info=parseImageHeader(bytes);const mime=info.format==='JPEG'?'image/jpeg':info.format==='PNG'?'image/png':'image/webp';
  nextUrl=URL.createObjectURL(new Blob([bytes],{type:mime}));const image=new Image();image.src=nextUrl;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth>LIMIT_PIXELS/image.naturalHeight)throw Error('Invalid or oversized decoded image.');
  if(seq!==sequence){URL.revokeObjectURL(nextUrl);return}
  releaseURL();objectURL=nextUrl;nextUrl=null;state.image={width:image.naturalWidth,height:image.naturalHeight,bytes:file.size,format:info.format};$('preview').src=objectURL;resetReview();render();
 }catch(err){if(seq===sequence){releaseURL();state.image=null;$('preview').removeAttribute('src');resetReview();render();showError(err?.message==='The source image cannot be decoded.'?'Image decoding failed. Please export a valid PNG, JPEG or WebP.':(err?.message||'Could not read image.'))}}
 finally{if(nextUrl)URL.revokeObjectURL(nextUrl);if(seq===sequence)$('loading').hidden=true}
}
async function loadDemo(){const marker=++sequence;try{const rsp=await fetch('/sample.png');if(!rsp.ok)throw Error('Demo image unavailable');const blob=await rsp.blob();if(marker!==sequence)return;await readFile(new File([blob],'sample.png',{type:'image/png'}));if(state.image)statusToast('Synthetic sample loaded')}catch(err){if(marker===sequence)showError(err.message)}}
$('file').addEventListener('change',e=>{readFile(e.target.files?.[0]);e.target.value=''});$('browseBtn').addEventListener('click',()=>$('file').click());$('sampleBtn').addEventListener('click',loadDemo);$('emptyDemo').addEventListener('click',loadDemo);$('clearBtn').addEventListener('click',clearImage);
const zone=$('dropzone');for(const name of ['dragenter','dragover'])zone.addEventListener(name,e=>{e.preventDefault();zone.classList.add('drag')});for(const name of ['dragleave','drop'])zone.addEventListener(name,e=>{e.preventDefault();zone.classList.remove('drag')});zone.addEventListener('drop',e=>{const files=e.dataTransfer?.files;if(files?.length){if(files.length>1){statusToast('Checking the first image only.')}readFile(files[0]);}});
$('preset').addEventListener('change',()=>{state.preset=PRESETS.find(p=>p.id===$('preset').value)||PRESETS[1];resetReview();render()});$('overlayToggle').addEventListener('change',renderPreview);$('originalToggle').addEventListener('change',renderPreview);$('notes').addEventListener('input',()=>state.notes=$('notes').value);
$('exportBtn').addEventListener('click',()=>{if(!state.image)return;const blob=new Blob([report(state)],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='posterpreflight-report.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);statusToast('Review report prepared')});
$('menuBtn').addEventListener('click',()=>{const open=$('mobileNav').hidden;$('mobileNav').hidden=!open;$('menuBtn').setAttribute('aria-expanded',String(open));$('menuBtn').setAttribute('aria-label',open?'Close menu':'Open menu')});for(const a of $('mobileNav').querySelectorAll('a'))a.addEventListener('click',()=>{$('mobileNav').hidden=true;$('menuBtn').setAttribute('aria-expanded','false');$('menuBtn').setAttribute('aria-label','Open menu')});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('mobileNav').hidden){$('mobileNav').hidden=true;$('menuBtn').setAttribute('aria-expanded','false');$('menuBtn').setAttribute('aria-label','Open menu');$('menuBtn').focus()}});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('install').hidden=$('mobileInstall').hidden=false});for(const b of [$('install'),$('mobileInstall')])b.addEventListener('click',async()=>{if(!installPrompt)return;await installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('install').hidden=$('mobileInstall').hidden=true});window.addEventListener('appinstalled',()=>{$('install').hidden=$('mobileInstall').hidden=true;statusToast('App installed')});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
$('splash').hidden=false;setTimeout(()=>{$('splash').hidden=true;document.documentElement.dataset.ready='true'},320);renderManual();render();
