export const LIMIT_BYTES=20_000_000, LIMIT_PIXELS=40_000_000;
export const PRESETS=[
 {id:'square',name:'Square social',detail:'1:1 · design target',w:1080,h:1080,maxBytes:5_000_000,safe:[6,6,6,6],source:'House design target; 5 MB is a conservative working budget.'},
 {id:'portrait',name:'Portrait social',detail:'4:5 · design target',w:1080,h:1350,maxBytes:5_000_000,safe:[6,6,6,6],source:'House design target; 5 MB is a conservative working budget.'},
 {id:'story',name:'Instagram Story',detail:'9:16 · 1080 × 1920',w:1080,h:1920,maxBytes:5_000_000,safe:[14,6,35,6],source:'Meta Stories learning guide; conservative overlay from Meta Stories image ad guide (14% top, 35% bottom, 6% sides). 5 MB is our working budget, not an official limit.',url:'https://en-gb.facebook.com/business/learn/lessons/instagram-stories'},
 {id:'meta-feed',name:'Meta feed image ad',detail:'4:5 · 1440 × 1800',w:1440,h:1800,maxBytes:30_000_000,safe:[6,6,6,6],formats:['JPEG','PNG'],source:'Meta Instagram Feed engagement image ad recommendations. 6% margin is a house guide; platform limit 30 MB exceeds this app’s local 20 MB cap.',url:'https://business-auth.facebook.com/business/ads-guide/update/image/instagram-feed/outcome-engagement'},
 {id:'linkedin',name:'LinkedIn landscape',detail:'~1.91:1 · 1200 × 628',w:1200,h:628,maxBytes:5_000_000,safe:[6,6,6,6],source:'House landscape target; LinkedIn organic photo help: 552 × 276 minimum, 1080px recommended width, 5 MB upload limit. Other ratios may be valid.',url:'https://www.linkedin.com/help/linkedin/answer/a527229/share-photos-or-videos?lang=en'}
];
export const CHECKLIST=[
 {id:'legible',title:'Legible at phone size',desc:'Headline, numbers and small print can be read at thumbnail scale.'},
 {id:'details',title:'Names, dates & details confirmed',desc:'Check spelling, dates, time zone, location and contact details against the brief.'},
 {id:'safe',title:'Important content inside guide',desc:'Ensure logos, title and calls to action sit clear of simulated crop and UI.'},
 {id:'contrast',title:'Contrast & visual hierarchy checked',desc:'Inspect contrast manually; this tool does not assess text accessibility.'},
 {id:'rights',title:'Rights & approvals checked',desc:'Confirm images, logos, brand use and any necessary publishing approval.'}
];
const str=(b,start,len)=>String.fromCharCode(...b.subarray(start,start+len));
function bad(){throw new Error('File is not a supported PNG, JPEG or WebP image, or its header is incomplete.');}
function checked(format,w,h){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>LIMIT_PIXELS/h)throw new Error('Image exceeds the 40 megapixel safety limit or has invalid dimensions.');return {format,width:w,height:h};}
export function parseImageHeader(b){
 if(!(b instanceof Uint8Array))b=new Uint8Array(b);
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(b.length>=24 && b[0]===137&&str(b,1,3)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10&&v.getUint32(8)===13&&str(b,12,4)==='IHDR')return checked('PNG',v.getUint32(16),v.getUint32(20));
 if(b.length>=4&&b[0]===255&&b[1]===216){
  let p=2;
  while(p+4<=b.length){if(b[p++]!==255)break;while(p<b.length&&b[p]===255)p++;if(p>=b.length)break;const marker=b[p++];if(marker===0xD9||marker===0xDA)break;if(marker===0x01||marker>=0xD0&&marker<=0xD7)continue;if(p+2>b.length)break;const len=v.getUint16(p);if(len<2||p+len>b.length)break;if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&len>=8)return checked('JPEG',v.getUint16(p+5),v.getUint16(p+3));p+=len;}
  bad();
 }
 if(b.length>=20&&str(b,0,4)==='RIFF'&&str(b,8,4)==='WEBP'){
  for(let p=12;p+8<=b.length;){const tag=str(b,p,4),len=v.getUint32(p+4,true),q=p+8;if(len>b.length-q)break;
   if(tag==='VP8X'&&len>=10)return checked('WebP',1+b[q+4]+(b[q+5]<<8)+(b[q+6]<<16),1+b[q+7]+(b[q+8]<<8)+(b[q+9]<<16));
   if(tag==='VP8L'&&len>=5&&b[q]===0x2f){const packed=v.getUint32(q+1,true);return checked('WebP',1+(packed&0x3fff),1+((packed>>>14)&0x3fff));}
   if(tag==='VP8 '&&len>=10&&b[q+3]===0x9d&&b[q+4]===1&&b[q+5]===0x2a)return checked('WebP',v.getUint16(q+6,true)&0x3fff,v.getUint16(q+8,true)&0x3fff);
   p=q+len+(len%2);
  }
 }
 bad();
}
export function formatBytes(n){return n>=1e6?(n/1e6).toFixed(2)+' MB':n>=1000?(n/1000).toFixed(1)+' KB':n+' B'}
export function cropLoss(w,h,tw,th){let r=w/h,t=tw/th;return {horizontal:Math.max(0,1-t/r),vertical:Math.max(0,1-r/t)}}
export function analyseImage(image,preset){
 if(!image||!preset)return [];
 const {width:w,height:h,format,bytes}=image;const ratioDelta=Math.abs((w/h)/(preset.w/preset.h)-1);const loss=cropLoss(w,h,preset.w,preset.h);
 const croppedW=w*(1-loss.horizontal),croppedH=h*(1-loss.vertical);
 const scale=Math.min(croppedW/preset.w,croppedH/preset.h);
 let checks=[
  {id:'ratio',title:'Aspect & framing',level:ratioDelta<=0.01?'pass':'review',desc:ratioDelta<=0.01?'Within 1% of the target aspect ratio.':`A centered fill would remove ${(100*Math.max(loss.horizontal,loss.vertical)).toFixed(1)}% of the ${loss.horizontal>0?'width':'height'}. Reframe the original if needed.`},
  {id:'pixels',title:'Pixel dimensions',level:scale>=.999999?'pass':scale>=.7?'review':'fail',desc:scale>=.999999?`Enough native pixels for the ${preset.w} × ${preset.h} target after center crop.`:`Estimated ${Math.round(croppedW)} × ${Math.round(croppedH)} native pixels after center crop, ${Math.round(scale*100)}% of target. Avoid upscaling for sharp text.`},
  {id:'size',title:'File size',level:bytes<=preset.maxBytes?'pass':'review',desc:`${formatBytes(bytes)} · ${bytes<=preset.maxBytes?'within':'above'} the ${formatBytes(preset.maxBytes)} target budget.`},
  {id:'format',title:'Image format',level:preset.formats&&!preset.formats.includes(format)?'review':'pass',desc:preset.formats&&!preset.formats.includes(format)?`${format} decoded; export to JPG or PNG for this ad preset.`:`${format} signature and browser decode verified.`}
 ];
 return checks;
}
export function statusFor(checks,manual){if(checks.some(c=>c.level==='fail'))return 'Needs new export';if(checks.some(c=>c.level==='review'))return 'Review technical checks';if(CHECKLIST.every(x=>manual.includes(x.id)))return 'Ready for final human review';return 'Manual checks pending'}
export function report({image,preset,manual,checks,notes=''}){
 return ['POSTER PREFLIGHT — REVIEW REPORT',`Generated: ${new Date().toISOString()}`,'File name intentionally omitted.',`Format: ${image.format} | ${image.width} × ${image.height} px | ${formatBytes(image.bytes)}`,`Target: ${preset.name} — ${preset.w} × ${preset.h}`,`Status: ${statusFor(checks,manual)}`,'','TECHNICAL CHECKS',...checks.map(c=>`[${c.level.toUpperCase()}] ${c.title}: ${c.desc}`),'','MANUAL REVIEW',...CHECKLIST.map(x=>`[${manual.includes(x.id)?'CONFIRMED':'PENDING'}] ${x.title}`),'',`Notes: ${notes||'None'}`,'',`Source: ${preset.source}`,preset.url||'','No OCR, image-content analysis or platform approval. Crop and safe areas are guides; final platform behavior can differ. User-supplied notes are not verified.'].join('\n')
}
