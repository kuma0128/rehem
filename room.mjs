import {fields, freshReference, samples, compare, signed, number, labels, summary, question, pack, unpack} from './compare.mjs';

const $=s=>document.querySelector(s);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lines={
 plus:'M5 12h14M12 5v14', x:'M5 5l14 14M19 5L5 19',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 2.8c-1 .4-1 1.2-1 2.2M12 17.1v.1',
 compare:'M3 4h7v16H3zM14 4h7v16h-7z',
 arrow:'M4 12h16m-7-7 7 7-7 7',
 external:'M6 18 18 6M6 6h12v12',
 edit:'m4 15 11-11 5 5-11 11H4zM13 6l5 5',
 check:'M4 12l5 5L20 6',
 ruler:'M2 8h20v9H2zM6 8v4m4-4v2m4-2v4m4-4v2',
 pin:'M21 10a9 9 0 1 0-18 0c0 5 6 10 9 12 3-2 9-7 9-12zM15 10a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
 detail:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6m-3-3v6',
 jacket:'M8 3 3 6 1 16l4 1 2-7v11h10V10l2 7 4-1-2-10-5-3-4 4-4-4zm4 4v14M9 3h6',
 copy:'M9 8h11v13H9zM15 8V3H4v13h5',
 chat:'M4 18V7a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9l-5 3zM8 10h9M8 14h6',
 warn:'M3.5 20a1 1 0 0 1-.8-1.6L11 4a1.2 1.2 0 0 1 2 0l8.3 14.4a1 1 0 0 1-.8 1.6zM12 9v4m0 3v.1',
 layers:'m2 8 10-5 10 5-10 5L2 8zm0 5 10 5 10-5m-20 5 10 5 10-5',
 link:'M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l3-3M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-3 3',
 camera:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
 swap:'M3 8h17l-4-4M21 16H4l4 4',
};
const ico=(n,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${lines[n]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=ico(el.dataset.icon));
const modal=$('#modal');
let rack=samples(),active=rack[0],ref=freshReference(),unit='cm',layer=false;
let view='look',panel='measure',live=false,rendering=false,timer,seq=0;
const share=unpack(location.hash);
if(share){rack.unshift(share);active=share;view='diagram'}
const label=s=>`<span class="status ${s}"><i></i>${labels[s]}</span>`;
const cm=x=>number(x,unit),delta=x=>signed(x,unit);
const measure=v=>cm(v)+(v==null?'':' '+unit);
const format=r=>r.delta==null?'Missing':(r.delta===0?'Same':delta(r.delta)+' '+unit);
const diffType=r=>r.state==='unknown'?'Missing':r.state==='inside'?'In range':r.state==='border'?'Check':'Outside';
function message(s){
 const t=$('#toast'); t.textContent=s;t.hidden=false;clearTimeout(timer);
 timer=setTimeout(()=>t.hidden=true,3400);
}
function action(name,content,cls='',extra=''){
 return `<button type="button" data-act="${name}" class="${cls}" ${extra}>${content}</button>`
}
function thumbnail(item){
 return item.listing?`<img alt="" src="${item.listing}" width="62" height="62">`:`<span class="blank">${ico('jacket',32)}</span>`;
}
function smallName(item){
 if(item.id==='oxide')return 'Rust canvas';
 if(item.id==='indigo')return 'Indigo denim';
 if(item.id==='moss')return 'Sage quilt';
 return esc(item.name);
}
function paintRack(){
 $('#amount').textContent=rack.length;
 $('#picks').innerHTML=rack.map(item=>{
   const r=compare(item,ref,layer);
   return action('choose',thumbnail(item)+`<span><strong>${smallName(item)}</strong>${label(r.status)}</span>`,'pick',`data-id="${item.id}" aria-pressed="${item===active}"`);
 }).join('');
 $('#favorite').innerHTML=`<div class="micro">Reference jacket</div>
 <div class="ref-title">${ico('jacket',24)} <strong>${esc(ref.name)}</strong></div>
 <div class="ref-line">Chest width <b>${measure(ref.cm[0])}</b></div>
 <div class="ref-line">Back length <b>${measure(ref.cm[1])}</b></div>
 ${action('favorite',ico('edit',15)+'Edit my jacket','text-button underline')}`;
}
function diagram(cmList,color,guide=-1){
 const [c,l,s,b]=cmList.map((v,i)=>v??[54,66,45,60][i]);
 const sw=s/2,cw=c/2, a=sw+Math.min(b*.6,30),y=Math.sqrt(b*b-(a-sw)**2)+6;
 const d=`M-9 0 L-${sw} 6 L-${a} ${y} L-${a-11} ${y+3} L-${cw} 23 L-${cw} ${l} H${cw} V23 L${a-11} ${y+3} L${a} ${y} L${sw} 6 L9 0 Q0 16 -9 0Z`;
 const paths=[`M-${cw} 23H${cw}`,`M0 0V${l}`,`M-${sw} 6H${sw}`,`M${sw} 6L${a} ${y}`];
 return `<g stroke="${color}" stroke-width=".72" stroke-linejoin="round" fill="none"><path d="${d}" fill="${color}" fill-opacity=".055"/><path opacity=".5" d="M0 8V${l}M-9 0L-13 8 -6 13 0 8 6 13 13 8 9 0"/></g>
 ${paths[guide]?`<path d="${paths[guide]}" stroke="#c34726" stroke-width="1.8" fill="none"/>`:''}`;
}
function sizingSketch(guide=-1){
 const max=Math.max(...[...ref.cm,...active.cm].map(n=>n??0),67);
 const w=Math.max(72,max*.95+20);
 return `<div class="flat"><svg role="img" aria-label="Flat jacket outlines with approximate proportions" viewBox="-${w} -7 ${2*w} ${max+21}">${diagram(ref.cm,'#7c8178')}${diagram(active.cm,'#bc4226',guide)}</svg>
 <div class="legend"><span>Mine</span><span>Listing</span></div>
 <small>Schematic only. Sleeve angles are illustrative.<br>Missing dimensions use a placeholder.</small></div>`;
}
function paintPhoto(){
 const i=active;
 const views=[['look','Try-on'],['person','Before'],['listing','Listing'],['diagram','Outline']].filter(v=>i[v[0]]||v[0]==='diagram');
 if(!views.some(r=>r[0]===view))view=views[0][0];
 const tag=view==='look'?'AI-generated try-on':view==='listing'?'Listing photo':view==='person'?'Starting photo':'Flat comparison';
 const inspector=i.detail?.where && (view==='look'||view==='listing');
 const target=inspector?i.detail[view==='listing'?'where':'there']:null;
 const detail=inspector?action('inspect',ico('detail',19),'pin',`aria-label="Inspect ${esc(i.detail.label)}" style="left:${target[0]*100}%;top:${target[1]*100}%"`):'';
 const isAI=view==='look';
 const desc=(isAI?'AI-generated Clothsy preview of an adult wearing ':tag+' · ')+esc(i.name);
 const caption=isAI?`${i.fixture?'Saved':'Live'} Clothsy AI preview. Fit and details may differ.`:view==='diagram'?'Only the numbers in the table are used for comparison.':i.fixture?'Fictional example image created with AI.':'Your local image.';
 $('#preview').innerHTML=`<div class="photo-box ${view}">
 <div class="picture-tag">${tag}</div>
 ${i[view]?`<div class="image-plane"><img class="primary-photo" src="${i[view]}" alt="${desc}">${detail}</div>`:sizingSketch()}
 <div class="switcher" aria-label="Photo views">${views.map(([k,t])=>action('photo',t,'',`data-view="${k}" aria-pressed="${view===k}"`)).join('')}</div>
 </div><div class="caption">${caption}</div>`;
}
function paintData(){
 const r=compare(active,ref,layer), i=active;
 const price=i.price?`<span class="price">$${i.price}</span>`:'';
 const note=i.detail?'Detail check':'Photo check';
 const tabs=`<div class="sections">${action('measure','Measurements','',`aria-pressed="${panel==='measure'}"`)}${action('details',note+' '+ico('detail',15),'',`aria-pressed="${panel==='detail'}"`)}</div>`;
 $('#sizing').innerHTML=`<div class="split"><div class="micro">${i.fixture?'Secondhand  /  0'+(samples().findIndex(x=>x.id===i.id)+1):'Your listing'}</div>
 ${action('edit',ico('edit',15)+'Edit listing','text-button subtle')}</div>
 <div class="title"><h1>${esc(i.name)}</h1>${price}</div>
 <p class="material">${esc(i.fabric)}<span>·</span>${esc(i.wear)}</p>
 <div class="finding ${r.status}">${ico(r.status==='inside'?'check':'ruler',21)}
  <div><strong>${summary(r,unit)}</strong><small>${describe(r)}</small></div></div>
 ${tabs}
 ${panel==='measure'?metrics(r):details(i)}
 <div class="actions">${action('question',ico('chat',19)+'Draft a seller question'+ico('arrow',18),'solid')}
 ${action('share',ico('link',20),'outline square','aria-label="Share listing measurements" title="Share listing measurements"')}</div>
 ${!i.fixture?action('try',ico('camera')+(live?'Create a live AI try-on':'How to try it on locally'),'linkline'):''}`;
}
function describe(c){
 if(c.status==='unknown')return 'Add the missing number to compare both jackets.';
 if(c.status==='inside')return 'Each full uncertainty range meets your preferences.';
 const r=c.first;
 if(c.status==='border')return 'Allowing for tape error, the result could go either way.';
 if(r.index===0&&active.id==='oxide'&&r.delta<0)return 'The preview leaves it open. Check the closed width.';
 return `Even allowing ±${measure(c.precision)}, this is outside your range.`;
}
function metrics(c){
 return `<div class="pref"><div class="toggle">${['cm','in'].map(n=>action('units',n,'',`aria-pressed="${unit===n}" data-unit="${n}"`)).join('')}</div>
 ${action('layer',`<i></i>Room for a sweater`,'layer',`aria-pressed="${layer}"`)}</div>
 <div class="numbers">
 <div class="row row-head"><span>Laid flat</span><span>Mine</span><span>Listing</span><span>Difference</span></div>
 ${c.rows.map(r=>action('row',`<span>${r.name}</span><span>${cm(r.from)}</span><span>${cm(r.to)}</span><span><b class="${r.state}">${format(r)}</b></span>`,'row',`data-row="${r.index}" aria-label="${r.name}, ${format(r)}. ${diffType(r)}. Show calculation."`)).join('')}
 </div>
 <div class="range">${action('formula',ico('help',15)+`Allowing ±${measure(c.precision)} tape error`,'text-button subtle')}${action('favorite','Edit mine','text-button underline')}</div>`;
}
function details(i){
 if(!i.detail?.where)return `<div class="notes"><h3>Check the original listing.</h3><p>Zoom in on repairs, buttons, pilling and stains. An AI try-on may change or hide small details.</p>${i.listing?action('original','See listing photo','outline'):''}<p>Record the one detail you want the seller to confirm.</p>${action('condition','Write a question','text-button underline')}</div>`;
 return `<div class="notes"><h3>${esc(i.detail.label)}</h3><p>${esc(i.detail.explanation)}</p>
 ${action('inspect',ico('detail')+'Compare close-ups','outline')}
 <p class="caption">A manual observation for this example. Rehem does not detect defects automatically.</p></div>`;
}
function draw(){
 paintRack();paintPhoto();paintData();
 $('#kind').textContent=active.fixture?'Example rack':'Private comparison';
 $('#footer-info').textContent=active.fixture?'Fictional garments, measurements and adult model.':'Changes last until you reset or reload.';
}

function dialog(title,html,wide=false){
 modal.className=wide?'wide':'';
 modal.innerHTML=`<div class="modal-header"><h2 id="modal-heading">${esc(title)}</h2>${action('close',ico('x',23),'close','aria-label="Close"')}</div><div class="modal-body">${html}</div>`;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
const btnSubmit=(txt)=>`<div class="formfoot"><button type="submit" class="solid">${txt} ${ico('arrow')}</button></div>`;
function form(kind){
 const mine=kind==='favorite',isNew=kind==='add';
 const it=mine?ref:isNew?{name:'',err:1,cm:[null,null,null,null]}:active;
 const scale=unit==='in'?2.54:1;
 const hint=mine?'Pick a similar jacket you like. Close the front and lay it flat without stretching it.':'Enter flat garment dimensions. Leave any unknown measurement blank.';
 dialog(mine?'My reference jacket':isNew?'Add a secondhand jacket':'Edit listing',`
 <form data-form="${kind}"><p>${hint}</p>
 <label class="field">${mine?'Reference name':'Listing title'}<input name="title" value="${esc(it.name)}" placeholder="e.g. Boxy denim jacket" minlength="1" maxlength="52" required></label>
 <div class="field-grid">${fields.map((f,j)=>`<label class="field">${f.name} (${unit})<input type="number" inputmode="decimal" step="any" min="${+(10/scale).toFixed(2)}" max="${+(180/scale).toFixed(2)}" name="m${j}" value="${it.cm[j]==null?'':cm(it.cm[j])}" placeholder="Unknown"></label>`).join('')}</div>
 <details><summary>How to measure</summary>${fields.map(f=>`<p><b>${f.name}</b> · ${f.guide}</p>`).join('')}</details>
 <label class="field">Possible tape error for this jacket<select name="err">${[.5,1,2].map((v,n)=>`<option value="${v}" ${it.err===v?'selected':''}>±${measure(v)}  ·  ${['Measured twice','Single measurement','Rough estimate'][n]}</option>`).join('')}</select></label>
 ${!mine&&!it.fixture?`<label class="field">Garment image (optional)<input type="file" name="listing" accept="image/png,image/jpeg"></label><small>One jacket only, JPG or PNG under 4 MB. Stays on this device unless you explicitly request a live try-on.</small>`:''}
 <p class="error" role="alert"></p>
 ${btnSubmit(mine?'Save my jacket':isNew?'Add to rack':'Update comparison')}
 </form>`);
}
function imageOK(file){
 return file && file.size>30 && file.size<=4000000 && ['image/jpeg','image/png'].includes(file.type);
}
function invalidate(it){
 for(const k of ['person','look']){if(it[k]?.startsWith('blob:')) URL.revokeObjectURL(it[k]);delete it[k]}
 delete it.transaction;
}
function save(kind,form){
 const data=new FormData(form),mine=kind==='favorite',isNew=kind==='add';
 const item=mine?ref:isNew?{id:'new-'+(++seq),fabric:'My find',wear:'Personal listing',fixture:false}:active;
 const fail=s=>{form.querySelector('.error').textContent=s};
 const name=data.get('title').trim();
 if(!name)return fail('Enter a title.');
 const values=fields.map((field,n)=>{
    const raw=data.get('m'+n);
    if(raw==='')return null;
    if(item.cm && item.cm[n]!=null && +raw===+cm(item.cm[n]))return item.cm[n];
    const v=+raw*(unit==='in'?2.54:1);
    return +(Math.round(v*10)/10).toFixed(1);
 });
 if(values.some(v=>v!=null&&(!Number.isFinite(v)||v<10||v>180)))return fail('Check each measurement. Use flat dimensions from '+measure(10)+' to '+measure(180)+'.');
 const pic=data.get('listing');
 if(pic?.size&&!imageOK(pic))return fail('Use a JPEG or PNG no larger than 4 MB.');
 if(pic?.size){
    invalidate(item);
    if(item.listing?.startsWith('blob:')) URL.revokeObjectURL(item.listing);
    item.listing=URL.createObjectURL(pic);
    item.file=pic;
 }
 if(!item.fixture&&item.name!==name) invalidate(item);
 Object.assign(item,{name,cm:values,err:+data.get('err')});
 if(mine)ref=item;
 else{
   if(isNew)rack.push(item);
   active=item;
   if(!item.look)view=item.listing?'listing':'diagram';
 }
 modal.close();draw();
 message(mine?'Reference updated for every jacket':'Comparison updated');
}
function inspect(){
 const d=active.detail;
 const pair=(url,loc,tag)=>`<figure><div class="crop"><img alt="${esc(tag+' · '+d.label)}" src="${url}" style="left:50%;top:50%;transform:translate(-${loc[0]*100}%,-${loc[1]*100}%)"></div><figcaption>${tag}</figcaption></figure>`;
 dialog(d.label,`<div class="pair">${pair(active.listing,d.where,'Listing photo')+pair(active.look,d.there,'AI-generated try-on')}</div>
 <p class="lead">${esc(d.explanation)}</p>
 <p class="caption">Manually marked in this example. Always check the seller’s photo.</p>
 ${action('question','Draft a seller question '+ico('arrow'),'solid')}`,true);
}
function all(){
 dialog('Compare the rack',`<p>Compared with <b>${esc(ref.name)}</b> in ${unit}. ${layer?'Extra room for a sweater.':'Matching your usual cut.'}</p>
 <div class="compare-list">${rack.map(i=>{
    const c=compare(i,ref,layer);
    return action('choose',thumbnail(i)+`<span><strong>${esc(i.name)}</strong> ${label(c.status)}<br>${summary(c,unit)}<br><small>${fields.map((f,j)=>f.name+' '+format(c.rows[j])).join(' · ')}</small></span>${ico('arrow',20)}`,'pick long',`data-id="${i.id}"`);
 }).join('')}</div><p class="caption">Flat dimensions can’t predict fabric stretch or how a jacket will move on you.</p>`,true);
}
function showRange(n){
 const c=compare(active,ref,layer),r=c.rows[n];
 dialog(r.name,`<p class="lead">${r.guide}</p>
 ${sizingSketch(n)}
 ${label(r.state)}
 <div class="arith">
 <p>Target difference <b>${delta(r.lo)} to ${delta(r.hi)} ${unit}</b></p>
 ${r.delta==null?`<p>Missing value <b>${r.from==null?'My jacket':'Listing'}</b></p>`:`<p>Listing minus mine <b>${cm(r.to)} − ${cm(r.from)} = ${delta(r.delta)} ${unit}</b></p>
 <p>Combined tape error <b>± (${cm(active.err)} + ${cm(ref.err)}) ${unit}</b></p>
 <p>Possible difference <b>${delta(r.a)} to ${delta(r.b)} ${unit}</b></p>`}</div>
 <p class="caption">${layer&&n===0?'The sweater option adds '+measure(2.5)+' of desired flat width. ':''}We compare the full interval before rounding. These are preferences for this comparison.</p>
 ${action(r.from==null?'favorite':'edit',r.from==null?'Edit reference':'Edit listing','outline')}`);
}
function how(){
 dialog('How Rehem works',`<div class="guide">
 <h3>1 · Start with a jacket you wear</h3><p>Measure it flat. Edit your reference once and every listing on the rack updates.</p>
 <h3>2 · Check what the image missed</h3><p>Switch between the original, the listing and the Clothsy AI try-on. Select the magnifier to see what happened to the repair. The example notes were marked by hand.</p>
 <h3>3 · Check the numbers</h3><p>Open any row for its calculation. A perfect-looking preview can hide a jacket that’s too narrow to close.</p>
 <h3>4 · Ask before buying</h3><p>Copy a question about the missing or outlying dimensions. Share a link to a listing’s measurements without sending photos or your own measurements.</p></div>
 ${action('favorite','Edit my jacket '+ico('arrow'),'solid')}`);
}
function explain(){
 dialog('How the ranges work',`<p>We subtract your reference measurements from the listing and add the two tape errors. The full range matters.</p>
 <p class="worked">A 49 cm jacket and a 54 cm reference differ by −5 cm. With ±1 cm and ±0.5 cm errors, the difference is between −6.5 cm and −3.5 cm.</p>
 <p>For a similar cut we allow ±${measure(2)} for the chest, sleeves and shoulders, and ±${measure(3)} for back length. The sweater setting shifts only the chest target up by ${measure(2.5)}. These preferences are adjustable by selecting a different reference.</p>
 ${[['outside','A full interval falls outside the target.'],['unknown','At least one value is missing.'],['border','An interval crosses a target edge.'],['inside','All four intervals are entirely inside the targets.']].map(([k,v])=>`<p class="line-legend">${label(k)} <span>${v}</span></p>`).join('')}
 <small>Rules are applied in this order. They compare garments and do not estimate body size.</small>`);
}
function ask(){
 const q=question(active,compare(active,ref,layer),unit);
 dialog('A question for the seller',`<p>Edit this draft before copying. It only includes listing information.</p>
 <label class="field">Message<textarea id="note" rows="7" maxlength="1200">${esc(q)}</textarea></label>
 ${action('copy',ico('copy')+'Copy question','solid')}<p role="status" class="reply"></p>`);
}
function sendLink(){
 const url=location.href.split('#')[0]+pack(active);
 dialog('Share measurements',`<p>This link includes the listing title, four measurements and tape error. It leaves out both photos and your reference values.</p>
 <label class="field">Review link<textarea id="note" rows="3" readonly>${esc(url)}</textarea></label>
 ${action('copy',ico('copy')+'Copy link','solid')}<p role="status" class="reply"></p>`);
}

function privacy(){
 dialog('Photos & privacy',`<h3>Public fitting room</h3>
 <p>Three example looks were generated with the Clothsy API from an original fictional adult and three synthetic product photos. These are saved results with the original metadata. The sample dimensions are illustrative.</p>
 <p>Rehem keeps new images and measurements in this tab until reload or reset. The public gallery doesn’t upload your photos. Copying a link shares the listing title and dimensions only.</p>
 <h3>Optional local rendering</h3>
 <p>Run the local server with your own developer key to request a live try-on. The key stays on the server. A successful request consumes a credit.</p>
 <p>Only use your own consenting adult photo, never a minor or public figure. You must have rights to both images. Clothsy retains the photos and result for 90 days for quality review. The provider can help with earlier deletion.</p>
 <p><a href="https://clothsyai.fabricvton.com/tos" target="_blank" rel="noreferrer">Clothsy terms</a> · <a href="https://github.com/kuma0128/rehem#run-locally" target="_blank" rel="noreferrer">Local setup</a></p>`);
}
function tryOn(){
 if(!live){privacy();return}
 if(!active.file){dialog('Add the jacket photo',`<p>A live try-on needs both a jacket photo and an adult shopper photo.</p>${action('edit','Add a garment image','solid')}`);return}
 dialog('Try on this listing',`<form data-form="render">
 <p>One successful render uses one Clothsy credit. This preview cannot establish real fit.</p>
 <label class="agreement"><input name="sample" type="checkbox" checked> <span>Use Rehem’s fictional adult model instead of my photo</span></label>
 <label class="field">Photo of one adult<input type="file" name="person" accept="image/jpeg,image/png" required disabled></label>
 <small>A clear, front-facing, full-length image works best. JPG or PNG under 4 MB.</small>
 <p>Your local server sends the selected photo, jacket image and listing title to Clothsy. Clothsy retains both images and the result for up to 90 days for quality review. <a href="https://clothsyai.fabricvton.com/tos" target="_blank" rel="noreferrer">Terms</a></p>
 <label class="agreement"><input name="consent" type="checkbox" required> <span>I am an adult. I’m using the fictional model or a photo of myself only. I have the rights to both images and consent to this processing and retention. Neither image features a minor or a public figure.</span></label>
 <p role="alert" class="error"></p>${btnSubmit('Generate an AI preview')}</form>`);
}
async function render(form){
 if(rendering)return;
 const data=new FormData(form),sample=data.has('sample'),item=active;
 let p=data.get('person');
 const err=form.querySelector('.error');
 if((!sample&&!imageOK(p))||!imageOK(item.file)){err.textContent='Use a JPEG or PNG up to 4 MB.';return}
 if(data.get('consent')!=='on'){err.textContent='Please review the consent notice.';return}
 const submit=form.querySelector('[type="submit"]');
 const status=s=>{submit.textContent=s};
 const messages={balance:'No credits available.',rate_limit:'Please wait and try again.',consent:'Consent is required.',declined:'The service declined this render. Check your images.',still_pending:'Still processing. Retry with the same inputs to check progress.',key:'Check your server configuration.',limit:'Local session limit reached.',missing_key:'No key configured.'};
 rendering=true;
 for(const n of modal.querySelectorAll('input,button')) n.disabled=true;
 err.textContent='';status('Uploading images…');
 try{
   if(sample){
     const response=await fetch('assets/case-mira.png');
     if(!response.ok)throw Error('unavailable');
     p=await response.blob();
   }
   const body=new FormData();
   body.set('consent','yes');body.set('person',p);body.set('garment',item.file);body.set('title',item.name);
   const endpoint=new URL('try-on',location.href);
   const response=await fetch(endpoint,{method:'POST',body});
   if(!response.ok)throw Error('unavailable');
   const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
   let buf='',complete=false;
   for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      buf+=value;
      if(buf.length>17_000_000)throw Error('image_size');
      while(buf.includes('\n')){
         const pos=buf.indexOf('\n'),step=JSON.parse(buf.slice(0,pos));buf=buf.slice(pos+1);
         if(step.error)throw Error(step.error);
         if(step.phase==='rendering')status('Clothsy is fitting the jacket…');
         if(step.phase==='retrieving')status('Receiving the preview…');
         if(step.image){
           const bytes=Uint8Array.from(atob(step.image),s=>s.charCodeAt(0));
           invalidate(item);
           item.person=URL.createObjectURL(p);
           item.look=URL.createObjectURL(new Blob([bytes],{type:step.type}));
           complete=true;
         }
      }
   }
   if(!complete)throw Error('unavailable');
   view='look';panel='measure';modal.close();draw();message('Live Clothsy AI preview ready');
 }catch(e){
   err.textContent=messages[e.message]||'Could not complete the request. Check your connection and try the same images again.';
 }finally{
   rendering=false;
   for(const n of modal.querySelectorAll('input,button')) n.disabled=false;
   form.elements.person.disabled=sample;
   status('Generate an AI preview');
 }
}
function restore(){
 for(const i of rack) if(!i.fixture){
   invalidate(i); if(i.listing)URL.revokeObjectURL(i.listing);
 }
 rack=samples();active=rack[0];ref=freshReference();view='look';panel='measure';layer=false;unit='cm';
 if(location.hash)history.replaceState(null,'',location.pathname);
 modal.close();draw();message('Example rack restored');
}
const actions={
 close:()=>modal.close(), add:()=>form('add'),edit:()=>form('edit'),favorite:()=>form('favorite'), compare:all,
 help:how,formula:explain,privacy, inspect,question:ask,share:sendLink,try:tryOn, restore,
 row:b=>showRange(+b.dataset.row),
 choose:b=>{
   const it=rack.find(r=>r.id===b.dataset.id);
   if(!it)return;
   if(modal.open)modal.close();
   active=it;panel='measure';view=it.look?'look':it.listing?'listing':'diagram';
   draw();
   const now=$('#picks [aria-pressed="true"]'); now.focus({preventScroll:true});
   if(matchMedia('(max-width:820px)').matches) now.scrollIntoView({block:'nearest',inline:'nearest'});
 },
 photo:b=>{view=b.dataset.view;paintPhoto();$('.switcher [aria-pressed=true]').focus({preventScroll:true})},
 original:()=>{view='listing';paintPhoto()},
 units:b=>{unit=b.dataset.unit;draw();$('.toggle [aria-pressed=true]').focus({preventScroll:true})},
 layer:()=>{layer=!layer;draw();$('.layer').focus({preventScroll:true})},
 measure:()=>{panel='measure';paintData();$('.sections [aria-pressed=true]').focus({preventScroll:true})},
 details:()=>{panel='detail';paintData();$('.sections [aria-pressed=true]').focus({preventScroll:true})},
 condition:()=>{
   dialog('Check a detail',`<form data-form="condition"><label class="field">What would you like to ask?<textarea name="detail" maxlength="220" rows="4" placeholder="Could you show a close-up of the worn cuff?">${esc(active.detail?.question??'')}</textarea></label>${btnSubmit('Use in my draft')}</form>`)
 },
 reset:()=>dialog('Reset your fitting room?',`<p>Discard changes and temporary images in this tab and return to the three examples.</p>${action('restore','Reset fitting room','solid')}`),
 copy:async()=>{
   const note=$('#note');
   if(!note?.value.trim())return;
   try{await navigator.clipboard.writeText(note.value);$('.reply').textContent='Copied. Nothing has been sent.'}
   catch{note.focus();note.select();$('.reply').textContent='Select Copy in your browser to finish.'}
 }
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');
 if(!b||b.disabled||rendering)return;
 actions[b.dataset.act]?.(b);
});
modal.addEventListener('cancel',e=>{if(rendering)e.preventDefault()});
modal.addEventListener('change',e=>{
 if(e.target.name==='sample'){
    const f=e.target.form;
    f.elements.person.disabled=e.target.checked;
    f.elements.consent.checked=false;
 }
 if(e.target.name==='person')e.target.form.elements.consent.checked=false;
});
modal.addEventListener('submit',e=>{
 e.preventDefault();
 const f=e.target,k=f.dataset.form;
 if(k==='render')render(f);
 else if(k==='condition'){
   active.detail={question:new FormData(f).get('detail').trim()};
   ask();
 }else save(k,f);
});
draw();
if(location.hostname==='127.0.0.1'){
 fetch('./mode').then(r=>r.ok?r.json():{}).then(o=>{live=o.live===true;if(live)paintData()}).catch(()=>{});
}
