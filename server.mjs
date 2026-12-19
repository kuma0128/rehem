// Single-user local renderer. Never expose this server on a public interface.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {clothsy,FittingError,inspectPicture} from './clothsy.mjs';

const host='127.0.0.1:8791';
const allowed=/^\/(?:index\.html|room\.mjs|compare\.mjs|room\.css|assets\/[a-z0-9-]+\.(?:svg|woff2|jpg|png))$/;
const types={html:'text/html; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',jpg:'image/jpeg',png:'image/png',woff2:'font/woff2',svg:'image/svg+xml'};
const maxUpload=8_080_000;

async function parse(req){
 const content=req.headers['content-type'] || '';
 const size=Number(req.headers['content-length']);
 if(!/^multipart\/form-data; boundary=/.test(content) || !(size>0 && size<=maxUpload))throw new FittingError('image_size');
 const chunks=[];
 let n=0;
 for await(const chunk of req){
    n+=chunk.length;
    if(n>maxUpload)throw new FittingError('image_size');
    chunks.push(chunk);
 }
 const form=await new Response(Buffer.concat(chunks),{headers:{'Content-Type':content}}).formData();
 if(form.get('consent')!=='yes')throw new FittingError('consent');
 const title=form.get('title');
 if(typeof title!=='string'||!title.trim()||title.length>52)throw new FittingError('title');
 const data={consent:true,title};
 const sum=createHash('sha256').update('Rehem v1');
 for(const k of ['person','garment']){
    const file=form.get(k);
    if(!(file instanceof File))throw new FittingError('image_type');
    data[k]=Buffer.from(await file.arrayBuffer());
    inspectPicture(data[k]);
    sum.update(' '+file.size+' ').update(data[k]);
 }
 // Retrying an identical request reuses the same transaction, including across restarts.
 data.transaction='rehem-'+sum.update(title).digest('hex');
 return data;
}
export function room(service,sessionLimit=3,port=8791){
 if(!Number.isInteger(port)||port<1024||port>65535)throw new RangeError('invalid port');
 const host='127.0.0.1:'+port;
 const origin='http://'+host;
 let active=false;
 const known=new Set();
 return createServer(async(req,res)=>{
    function send(code,body,mime='text/plain'){
       res.writeHead(code,{'Content-Type':mime});res.end(body);
    }
    function report(event){if(!res.destroyed)res.write(JSON.stringify(event)+'\n')}
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; form-action 'self'");
    res.setHeader('Referrer-Policy','no-referrer');
    if(req.headers.host!==host)return send(403,'Local only.');
    if(req.method==='GET'){
       if(req.url==='/mode')return send(200,JSON.stringify({live:Boolean(service)}),'application/json');
       const name=req.url==='/'?'/index.html':req.url;
       if(!allowed.test(name))return send(404,'Not found.');
       try{return send(200,await readFile(new URL('.'+name,import.meta.url)),types[name.split('.').at(-1)])}
       catch{return send(404,'Not found.')}
    }
    if(req.method!=='POST'||req.url!=='/try-on'||req.headers.origin!==origin)return send(403,'Local only.');
    res.writeHead(200,{'Content-Type':'application/x-ndjson'});
    if(!service||active){report({error:service?'rate_limit':'missing_key'});res.end();return}
    active=true;
    try{
       const data=await parse(req);
       if(!known.has(data.transaction)){
          if(known.size>=sessionLimit)throw new FittingError('limit');
          if(await service.credits()<=0)throw new FittingError('balance');
          known.add(data.transaction);
       }
       const pic=await service.run({...data,onStep:phase=>report({phase})});
       report({image:pic.bytes.toString('base64'),type:pic.ext==='png'?'image/png':'image/jpeg'});
    }catch(error){
       report({error:error instanceof FittingError?error.code:'unavailable'});
    }finally{
       res.end();
       active=false;
    }
 });
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const key=process.env.CLOTHSY_API_KEY;
 room(key?clothsy(key):null).listen(8791,'127.0.0.1',()=>console.log('Rehem ready at http://'+host+' · '+(key?'local rendering':'gallery')));
}
