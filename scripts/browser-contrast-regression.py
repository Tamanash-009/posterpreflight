"""Focused, real Chromium regression for status contrast and offline cache upgrades.
Requires Python Playwright and an installed Chromium executable (CHROMIUM_PATH).
Uses synthetic, locally generated files only. Run npm run build first.
"""
import base64
import os
from pathlib import Path
import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = 'http://127.0.0.1:4197'
CHECKS = 0

def check(condition, detail):
    global CHECKS
    assert condition, detail
    CHECKS += 1
    print(f'PASS {CHECKS:02d} {detail}', flush=True)

def load(p, payload, dimensions):
    p.locator('#file').set_input_files(payload)
    p.wait_for_function("(d)=>document.querySelector('#dim').textContent===d", arg=dimensions)

def generated_jpeg(p):
    uri = p.evaluate("""()=>{const c=document.createElement('canvas');c.width=1200;c.height=628;
    const x=c.getContext('2d');x.fillStyle='#dba37a';x.fillRect(0,0,1200,628);
    x.strokeStyle='#24232a';x.lineWidth=5;x.strokeRect(100,70,1000,480);return c.toDataURL('image/jpeg',.85)}""")
    return {'name':'synthetic-review-1200x628.jpg','mimeType':'image/jpeg','buffer':base64.b64decode(uri.split(',')[1])}

def badge_checks(p, size_label):
    found = p.locator('#resultBadge, #checks .icon-status, #checks .result-label').evaluate_all(r"""nodes=>{
      const vals=s=>s.match(/[\d.]+/g).slice(0,3).map(Number);
      const lin=x=>{const v=x/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)};
      const lum=rgb=>{const [r,g,b]=rgb.map(lin);return .2126*r+.7152*g+.0722*b};
      return nodes.map(n=>{const s=getComputedStyle(n);let q=n,bg=s.backgroundColor;
        while (bg==='rgba(0, 0, 0, 0)'&&q.parentElement){q=q.parentElement;bg=getComputedStyle(q).backgroundColor}
        const a=lum(vals(s.color)),b=lum(vals(bg));
        return {text:n.textContent,css:n.className,fg:s.color,bg,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
      })
    }""")
    check(len(found)==9, f'{size_label}: 9 visible chip/icon/label colors measured')
    for n in found:
        check(n['ratio']>=5, f"{size_label}: {n['css']} {n['text']} {n['ratio']:.2f}:1 (target 5:1)")
    review = [n for n in found if n['css']=='icon-status review']
    check(len(review)==1 and review[0]['fg']=='rgb(128, 80, 31)' and review[0]['bg']=='rgb(246, 234, 221)', f'{size_label}: exact corrected review icon palette')
    check(p.locator('#checks .check-row').first.locator('.result-label').inner_text().lower()=='review', f'{size_label}: visible textual review state remains')
    return found

server = subprocess.Popen(['node', 'scripts/serve.mjs'], cwd=ROOT, env={**os.environ,'PORT':'4197'}, stdout=subprocess.DEVNULL)
try:
    for _ in range(50):
        try:
            with urllib.request.urlopen(BASE+'/sample.png',timeout=.5) as r:
                if r.status==200: break
        except Exception: time.sleep(.1)
    else: raise RuntimeError('Local server did not become ready.')
    with sync_playwright() as w:
        b=w.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
        c=b.new_context(viewport={'width':1366,'height':950},accept_downloads=True)
        p=c.new_page()
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        off=[]
        p.on('request',lambda r:off.append(r.url) if not r.url.startswith((BASE,'blob:','data:')) else None)
        # Create an obsolete cache before the app is ever loaded. This models
        # a returning offline user with v1.1 cached CSS, not user data.
        p.goto(BASE+'/sample.png')
        p.evaluate("""async()=>{const old=await caches.open('posterpreflight-v1.1');
        await old.put('/styles.css',new Response('/* old-cache-sentinel */ .icon-status.review{color:#996126}',{headers:{'Content-Type':'text/css'}}));}""")
        p.goto(BASE)
        p.wait_for_selector('html[data-ready=true]')
        p.evaluate('async()=>await navigator.serviceWorker.ready')
        p.wait_for_function('Boolean(navigator.serviceWorker.controller)')
        cachekeys=p.evaluate('()=>caches.keys()')
        check(cachekeys.index('posterpreflight-v1.1') < cachekeys.index('posterpreflight-v1.1.1'),'obsolete cache exists first, current cache also installed')
        css=p.evaluate("async()=>await (await fetch('/styles.css')).text()")
        check('#80501f' in css and 'old-cache-sentinel' not in css,'current worker uses current cache, not stale CSS')
        jpg=generated_jpeg(p)
        load(p,jpg,'1200 × 628')
        p.locator('#preset').select_option('portrait')
        check(p.locator('#format').inner_text()=='JPEG','real 1200 × 628 JPEG decoded')
        check('58.1% of the width' in p.locator('#checks').inner_text(),'crop math and review still correct')
        badge_checks(p,'desktop')
        p.set_viewport_size({'width':390,'height':844})
        badge_checks(p,'390px mobile')
        check(p.evaluate('document.documentElement.scrollWidth<=innerWidth'),'no mobile overflow')
        p.locator('#preset').select_option('linkedin')
        check(p.locator('#findCount').inner_text()=='4 / 4 passed','landscape JPEG passes appropriate target')
        p.locator('#manual-legible').check(); p.locator('#notes').fill('SYNTHETIC_NOTE')
        check(p.locator('#manualCount').inner_text()=='1 / 5 checked','manual review recorded')
        p.locator('#preset').select_option('portrait')
        check(p.locator('#manualCount').inner_text()=='0 / 5 checked' and p.locator('#notes').input_value()=='','target change invalidates review')
        p.locator('#manual-details').check();p.locator('#notes').fill('SYNTHETIC_NOTE')
        with p.expect_download() as d: p.locator('#exportBtn').click()
        report=Path(d.value.path()).read_text()
        check('1200 × 628 px' in report and '[CONFIRMED] Names, dates & details confirmed' in report,'actual report exports current measurements and confirmation')
        check('SYNTHETIC_NOTE' in report and 'synthetic-review-1200x628.jpg' not in report,'report includes user note, excludes original filename')
        load(p,str(ROOT/'public/sample.png'),'1080 × 1350')
        check(p.locator('#findCount').inner_text()=='4 / 4 passed','actual PNG passes portrait target')
        check(p.locator('#manualCount').inner_text()=='0 / 5 checked' and p.locator('#notes').input_value()=='','image replacement invalidates review')
        for fmt in ('jpg','webp'):
            load(p,str(ROOT/'tests'/ 'fixtures'/f'low.{fmt}'),'480 × 320')
            check(p.locator('#format').inner_text()==('JPEG' if fmt=='jpg' else 'WebP'),f'real {fmt} fixture decoded')
            check(p.locator('#summaryTitle').inner_text()=='Needs new export',f'low resolution {fmt} rejected for target')
        corrupt=(ROOT/'tests'/'fixtures'/'low.png').read_bytes()[:24]
        p.locator('#file').set_input_files({'name':'corrupt.png','mimeType':'image/png','buffer':corrupt})
        p.wait_for_selector('#error:not([hidden])')
        check(p.locator('#exportBtn').is_disabled() and p.locator('#dim').inner_text()=='—','corrupt image reports error, clears old information, disables export')
        check(p.locator('#manualCount').inner_text()=='0 / 5 checked','corruption does not carry forward review confirmations')
        p.locator('#menuBtn').click(); check(p.locator('#mobileNav').is_visible(),'mobile menu opens')
        p.keyboard.press('Escape');check(not p.locator('#mobileNav').is_visible(),'Escape closes mobile menu')
        c.set_offline(True)
        p.reload(wait_until='domcontentloaded')
        p.wait_for_selector('html[data-ready=true]')
        p.locator('#sampleBtn').click()
        p.wait_for_function("document.querySelector('#dim').textContent==='1080 × 1350'")
        check(p.locator('#findCount').inner_text()=='4 / 4 passed','offline cached app loads and processes sample')
        load(p,jpg,'1200 × 628')
        p.locator('#preset').select_option('portrait')
        badge_checks(p,'offline after reload')
        check(not errors,'no uncaught page errors')
        check(not off,'no off-origin requests')
        b.close()
    print(f'{CHECKS} focused Chromium checks passed')
finally:
    server.terminate()
    server.wait(timeout=5)
