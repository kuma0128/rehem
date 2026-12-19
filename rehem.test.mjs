import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {samples,freshReference,compare,question,pack,unpack,number} from './compare.mjs';
import {clothsy,inspectPicture} from './clothsy.mjs';
import {room} from './server.mjs';

const [rust,blue,sage]=samples(),ref=freshReference();
test('Interval arithmetic and missing measurements are independent',()=>{
  const check=compare(rust,ref);
  assert.deepEqual(check.rows.map(r=>r.state),['outside','inside','border','unknown']);
  assert.deepEqual([check.first.a,check.first.b],[-6.5,-3.5]);
  assert.equal(check.status,'outside');
  assert.equal(compare(blue,ref).status,'inside');
  assert.equal(compare(blue,ref,true).status,'border');
  assert.equal(compare(sage,ref).first.delta,-9);
  assert.equal(compare({...blue,cm:[null,67,45,61]},ref).status,'unknown');
  assert.equal(number(25.4,'in'),'10');
});
test('The seller draft covers the measurement and repair, without the reference name',()=>{
  const text=question(rust,compare(rust,ref));
  assert.match(text,/49 cm/);assert.match(text,/sleeve/);assert.match(text,/mended/);
  assert.ok(!text.includes(ref.name));
});
test('Fragments restore only title and listing dimensions',()=>{
  const data=pack({...rust,name:'Test • A&B',person:'never',file:'private'});
  assert.ok(!data.includes('private') && !data.includes('never'));
  assert.deepEqual(unpack(data).cm,rust.cm);
  assert.equal(unpack(data).name,'Test • A&B');
  for(const bad of ['#jacket=notJSON','#jacket=["bad",1,2,3,4,1]','#jacket=[1,50,50,50,50,1]','#bad'])assert.equal(unpack(bad),null);
});
test('Gallery files retain provenance and the input photos meet upload limits',async()=>{
  for(const a of [rust,blue,sage]){
    const pic=await readFile(new URL(a.look,import.meta.url));
    assert.ok(pic.includes('compositeWithTrainedAlgorithmicMedia'));
    assert.ok(pic.includes('Clothsy AI'));
    assert.equal(inspectPicture(pic),'jpg');
    assert.equal(inspectPicture(await readFile(new URL(a.listing,import.meta.url))),'png');
  }
});
const file=Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(60)]);
const opts={person:file,garment:file,consent:true,title:'Example',transaction:'example-application-01'};
test('Consent and both inputs are checked before sending any data',async()=>{
  let calls=0;
  const c=clothsy('fixture',{request:()=>{calls++}});
  await assert.rejects(c.run({...opts,consent:false}),/consent/);
  await assert.rejects(c.run({...opts,garment:Buffer.alloc(33)}),/image_type/);
  await assert.rejects(c.run({...opts,person:Buffer.alloc(4_000_001)}),/image_size/);
  assert.equal(calls,0);
});
test('One transaction survives rate limiting and polling. Result bytes are preserved.',async()=>{
  const seen=[],phases=[];
  const request=async(url,config)=>{
    const path=new URL(url).pathname;
    assert.equal(config.redirect,'error');
    if(path==='/i/example'){
      assert.equal(config.headers,undefined);
      return new Response(file);
    }
    if(path.endsWith('images'))return Response.json({id:'img_example'});
    if(path.endsWith('tryons')){
       seen.push(config.headers['Idempotency-Key']);
       if(seen.length===1)return new Response('',{status:429});
       return Response.json({id:'example',status:'pending'});
    }
    return Response.json({id:'example',status:'success',resultUrl:'https://api.clothsyai.fabricvton.com/i/example'});
  };
  const pic=await clothsy('fixture',{request,wait:async()=>{}}).run({...opts,onStep:s=>phases.push(s)});
  assert.deepEqual(seen,[opts.transaction,opts.transaction]);
  assert.deepEqual(phases,['uploading','rendering','retrieving']);
  assert.deepEqual(pic.bytes,file);
});
test('A declined job is surfaced without another render',async()=>{
  let attempts=0;
  const request=async u=>u.endsWith('/images')?Response.json({id:'img_1'}):(++attempts,Response.json({id:'example',status:'failed'}));
  await assert.rejects(clothsy('fixture',{request}).run(opts),/declined/);
  assert.equal(attempts,1);
});
test('A replayed POST with success but no image URL resolves through GET',async()=>{
  let gets=0;
  const request=async u=>{
    if(u.endsWith('images'))return Response.json({id:'img_example'});
    if(u.endsWith('tryons'))return Response.json({id:'existing',status:'success'},{status:202});
    if(u.endsWith('tryons/existing')){
      gets++;
      return Response.json({id:'existing',status:'success',resultUrl:'https://api.clothsyai.fabricvton.com/i/saved'});
    }
    return new Response(file);
  };
  const pic=await clothsy('fixture',{request}).run(opts);
  assert.equal(gets,1);assert.deepEqual(pic.bytes,file);
});
test('Only opt-in local requests reach the renderer and the session cap is enforced',async t=>{
 const used=[];
 const app=room({credits:async()=>1,run:async({transaction})=>{used.push(transaction);return {bytes:file,ext:'jpg'}}},1,8796);
 await new Promise(resolve=>app.listen(8796,'127.0.0.1',resolve));
 t.after(()=>app.close());
 const base='http://127.0.0.1:8796';
 const post=async(title,consent,origin=base)=>{
    const form=new FormData();
    form.set('consent',consent);form.set('title',title);
    for(const name of ['person','garment'])form.set(name,new Blob([file],{type:'image/jpeg'}),'test.jpg');
    return fetch(base+'/try-on',{method:'POST',headers:{Origin:origin},body:form});
 };
 assert.equal((await fetch(base+'/server.mjs')).status,404);
 assert.equal((await post('coat','yes','https://example.org')).status,403);
 assert.equal((await (await post('coat','no')).json()).error,'consent');
 for(let i=0;i<2;i++)assert.ok((await (await post('coat','yes')).json()).image);
 assert.equal(used.length,2);assert.equal(used[0],used[1]);
 assert.equal((await (await post('blue','yes')).json()).error,'limit');
});
