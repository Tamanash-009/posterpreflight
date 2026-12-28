import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,stat,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
const {default:puppeteer}=await import(process.env.PUPPETEER_MODULE||'puppeteer-core');
const executablePath=process.env.CHROMIUM_PATH;if(!executablePath)throw Error('Set CHROMIUM_PATH to your Chromium executable');
const base='http://127.0.0.1:4177',downloads=await mkdtemp(resolve(tmpdir(),'posterpreflight-downloads-'));
await mkdir('docs/preview-v1.1',{recursive:true});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:'4177'},stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let browser;
try{
 for(let i=0;i<40;i++){try{if((await fetch(base)).ok)break}catch{}await sleep(100)}
 browser=await puppeteer.launch({executablePath,headless:true,args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote','--single-process']});
 const p=await browser.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.setViewport({width:1366,height:1000,deviceScaleFactor:1});
 await p.goto(base,{waitUntil:'networkidle0'});await p.waitForSelector('html[data-ready=true]');await p.screenshot({path:'docs/preview-v1.1/desktop.png',fullPage:false});
 const file=await p.$('#file');await file.uploadFile(resolve('public/sample.png'));
 await p.waitForFunction(()=>document.querySelector('#dim').textContent==='1080 × 1350');assert.equal(await p.$eval('#findCount',e=>e.textContent),'4 / 4 passed');assert.equal(await p.$eval('#format',e=>e.textContent),'PNG');console.log('Actual PNG upload decoded 1080 × 1350 and passed four checks');
 await p.evaluate(()=>window.scrollTo(0,document.querySelector('.section-heading').offsetTop-10));await p.screenshot({path:'docs/preview-v1.1/review.png',fullPage:false});
 await p.click('#overlayToggle');assert.equal(await p.$eval('#safeOverlay',e=>e.hidden),true);await p.click('#overlayToggle');
 await p.click('#originalToggle');assert.equal(await p.$eval('#safeOverlay',e=>e.hidden),true);await p.click('#originalToggle');
 await p.select('#preset','story');assert.match(await p.$eval('#checks',e=>e.textContent),/centered fill/);console.log('Crop review warns after target change');
 await p.select('#preset','portrait');for(const id of ['legible','details','safe','contrast','rights'])await p.click('#manual-'+id);
 assert.equal(await p.$eval('#summaryTitle',e=>e.textContent),'Ready for final human review');await p.type('#notes','Synthetic test note');
 const cdp=await p.createCDPSession();await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});await p.click('#exportBtn');
 let saved=false;for(let i=0;i<50;i++){try{if((await stat(resolve(downloads,'posterpreflight-report.txt'))).size>0){saved=true;break}}catch{}await sleep(80)}assert(saved,'report downloaded');const report=await readFile(resolve(downloads,'posterpreflight-report.txt'),'utf8');assert.match(report,/1080 × 1350 px/);assert.match(report,/\[CONFIRMED\] Rights & approvals checked/);assert.match(report,/Synthetic test note/);assert.doesNotMatch(report,/sample.png/);console.log('Real report download verified (metadata, notes, five manual checks, no original filename)');
 await p.select('#preset','story');assert.equal(await p.$eval('#manualCount',e=>e.textContent),'0 / 5 checked');await file.uploadFile(resolve('tests/fixtures/low.jpg'));await p.waitForFunction(()=>document.querySelector('#dim').textContent==='480 × 320');assert.equal(await p.$eval('#format',e=>e.textContent),'JPEG');assert.equal(await p.$eval('#summaryTitle',e=>e.textContent),'Needs new export');
 await file.uploadFile(resolve('tests/fixtures/low.webp'));await p.waitForFunction(()=>document.querySelector('#format').textContent==='WebP');assert.equal(await p.$eval('#dim',e=>e.textContent),'480 × 320');console.log('Actual JPEG and WebP uploads correctly reported low resolution');
 await file.uploadFile(resolve('package.json'));await p.waitForSelector('#error:not([hidden])');assert(await p.$eval('#exportBtn',e=>e.disabled));console.log('Unsupported upload rejected, report disabled');
 await p.setViewport({width:390,height:950,isMobile:true,deviceScaleFactor:1});await p.waitForSelector('html[data-ready=true]');await p.click('#sampleBtn');await p.waitForFunction(()=>document.querySelector('#dim').textContent==='1080 × 1350');await p.select('#preset','portrait');await p.waitForSelector('#toast[hidden]');await p.screenshot({path:'docs/preview-v1.1/mobile.png',fullPage:true});const sizes=[];
 for(const width of [360,375,390,768]){await p.setViewport({width,height:900,isMobile:true,deviceScaleFactor:1});const ok=await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth);assert(ok,'overflow '+width);sizes.push(width)}
 await p.setViewport({width:390,height:950,isMobile:true,deviceScaleFactor:1});await p.click('#menuBtn');assert.equal(await p.$eval('#mobileNav',e=>e.hidden),false);await p.keyboard.press('Escape');assert.equal(await p.$eval('#mobileNav',e=>e.hidden),true);console.log('Responsive widths without horizontal overflow: '+sizes.join(', '));
 await p.evaluate(async()=>await navigator.serviceWorker.ready);await p.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await p.setOfflineMode(true);await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('html[data-ready=true]');await p.click('#sampleBtn');await p.waitForFunction(()=>document.querySelector('#dim').textContent==='1080 × 1350');assert.equal(await p.$eval('#findCount',e=>e.textContent),'4 / 4 passed');assert.deepEqual(errors,[]);console.log('Offline cached-shell reload and sample analysis passed; no uncaught page errors');
}finally{await browser?.close();server.kill('SIGTERM')}
