// Numbers are flat garment dimensions, never derived from images or body size.
export const fields = [
  {id:'chest', name:'Chest width', short:'width', spot:'from pit to pit with the front closed', minus:'narrower', plus:'wider', target:2, guide:'Close the jacket. Lay it flat and measure straight across between the underarm seams.'},
  {id:'length', name:'Back length', short:'back length', spot:'down the centre back, from the base of the collar to the hem', minus:'shorter', plus:'longer', target:3, guide:'From the seam below the back collar, run the tape straight to the bottom hem.'},
  {id:'shoulders', name:'Shoulders', short:'shoulder span', spot:'across the back between shoulder seams', minus:'narrower', plus:'wider', target:2, guide:'Measure from one shoulder seam to the other across the back. Leave blank for raglan sleeves.'},
  {id:'sleeve', name:'Sleeve', short:'sleeve', spot:'from the shoulder seam to the end of the cuff', minus:'shorter', plus:'longer', target:2, guide:'Follow the outside of one sleeve from the shoulder seam to the cuff edge, with the cuff unfolded.'}
];
export const freshReference = () => ({name:'My everyday jacket',cm:[54,66,45,60],err:0.5});
export function samples(){
  return [
    {id:'oxide',name:'Rust chore jacket', fabric:'Cotton canvas',price:68,wear:'Mended pocket',cm:[49,65,44,null],err:1,
     detail:{label:'Pocket repair',where:[.73,.65],there:[.66,.585],
        explanation:'Four blue stitches sit on the lower pocket. They disappear in the try-on. The preview also shows the jacket open.',
        question:'Could you share a close-up of the mended pocket and confirm the stitching is secure?'}},
    {id:'indigo',name:'Indigo work coat',fabric:'Washed denim',price:82,wear:'Patched hem',cm:[54.5,67,45,60.5],err:0.5,
     detail:{label:'Hem patch',where:[.75,.90],there:[.68,.80],
         explanation:'The grid of white thread by the hem almost vanishes in the try-on. The listing shows its full size.',
         question:'Is the stitched patch near the hem a repair, and is there any thinning behind it?'}},
    {id:'moss',name:'Sage quilted bomber',fabric:'Quilted cotton',price:55,wear:'Repaired cuff',cm:[56,57,45.5,62],err:1,
     detail:{label:'Cuff stitching',where:[.826,.846],there:[.776,.815],
         explanation:'The cream stitching on the right of the flat photo moves in the preview. Look at the original before judging the repair.',
         question:'Is the repaired cuff still stretchy? Could you send a close-up of it?'}}
  ].map(it=>({...it,listing:'assets/'+it.id+'.png',look:'assets/look-'+it.id+'.jpg',person:'assets/case-mira.png',fixture:true}));
}
export function number(v,unit='cm'){
  if (v == null) return '—';
  const value=unit==='in'?v/2.54:v;
  return String(+value.toFixed(unit==='in'?2:1)).replace('-','−');
}
export function signed(v,unit='cm'){return (v>0?'+':'')+number(v,unit)}
export function compare(item,ref,layer=false){
  const precision=Number((item.err+ref.err).toFixed(4));
  const rows=fields.map((field,i)=>{
    const from=ref.cm[i], to=item.cm[i];
    const aim=(layer && !i)?2.5:0;
    const lo=aim-field.target, hi=aim+field.target;
    if(from==null || to==null) return {...field,index:i,from,to,lo,hi,state:'unknown'};
    const delta=+(to-from).toFixed(4);
    const a=+(delta-precision).toFixed(4), b=+(delta+precision).toFixed(4);
    const state=b<lo || a>hi ? 'outside':a>=lo && b<=hi ? 'inside':'border';
    return {...field,index:i,from,to,delta,a,b,lo,hi,state,distance:Math.abs(delta-aim)-field.target};
  });
  const outside=rows.filter(r=>r.state==='outside').sort((a,b)=>b.distance-a.distance);
  const unknown=rows.filter(r=>r.state==='unknown');
  const border=rows.filter(r=>r.state==='border').sort((a,b)=>b.distance-a.distance);
  const first=outside[0] || unknown[0] || border[0] || rows[0];
  const status=first.state;
  return {rows, first, status, outside, unknown, border, precision, layer};
}
export const labels={outside:'Outside range',unknown:'Missing data',border:'Worth checking',inside:'Close match'};
export function summary(check,unit){
  const r=check.first;
  if(check.status==='unknown'){
    return r.from==null?'Measure your '+r.short:'Ask for the '+r.short;
  }
  if(check.status==='inside') return 'All four measurements are close';
  const what=r.delta<0?r.minus:r.plus;
  if(Math.abs(r.delta)<.01) return 'Check room for a layer';
  return number(Math.abs(r.delta),unit)+' '+unit+' '+what+[' at the chest',' in back',' across the shoulders',' in the sleeve'][r.index];
}
export function question(item,check,unit='cm'){
  const q=[];
  const focus=check.outside[0]||check.border[0];
  if(focus) q.push(`Could you confirm the ${focus.short} of ${number(focus.to,unit)} ${unit} by measuring ${focus.spot}?`);
  for (const r of check.unknown.filter(r=>r.to==null)) q.push(`Could you measure the ${r.short} ${r.spot}?`);
  if(item.detail?.question) q.push(item.detail.question);
  if(!q.length) q.push('Has the jacket been altered or shrunk since the measurements were taken?');
  return `Hi! I’m interested in the ${item.name}. ${q.join(' ')} Thanks!`;
}
export function pack(item){
  // A fragment may contain these five numbers and the listing title only.
  const compact=JSON.stringify([item.name,...item.cm,item.err]);
  return '#jacket='+encodeURIComponent(compact);
}
export function unpack(hash){
  if(!hash.startsWith('#jacket=') || hash.length>1350) return null;
  try {
    const data=JSON.parse(decodeURIComponent(hash.slice(8)));
    if(!Array.isArray(data) || data.length!==6) return null;
    const [name,...cm]=data, err=cm.pop();
    if(typeof name!=='string'|| !name.trim() || name.length>52 || /[\x00-\x1f]/.test(name))return null;
    if(!cm.every(x=>x===null||(Number.isFinite(x) && x>=10 && x<=180))||![.5,1,2].includes(err))return null;
    return {id:'shared',name,cm,err,wear:'Shared measurements',fabric:'Jacket',fixture:false};
  } catch{return null;}
}
