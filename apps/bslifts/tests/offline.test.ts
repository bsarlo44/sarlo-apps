import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{runInNewContext}from'node:vm';
// The app must work offline from a domain root (old host) and from a sub-path (GitHub Pages project site).
for(const [label,origin,root] of [['domain root','https://bslifts.example','/'],['GitHub Pages sub-path','https://bsarlo44.github.io','/sarlo-apps/bslifts/']] as const){
test(`service worker precaches complete app + local fonts and serves navigation/assets offline (${label})`,async()=>{
 const handlers:Record<string,(e:any)=>void>={};const stored=new Map<string,Response>();
 const url=(r:any)=>typeof r==='string'?new URL(r,origin+root).href:r.url;let offline=false;
 const fetcher=async(r:any)=>{if(offline)throw Error('Offline');const path=new URL(url(r)).pathname;
  if(path===root)return new Response('<html><script src="./assets/app.js"></script><link href="./assets/app.css"/></html>',{headers:{'Content-Type':'text/html'}});
  if(path===root+'assets/app.css')return new Response('@font-face{src:url(../fonts/test.woff2)}');
  return new Response('asset');};
 const cache={put:async(r:any,v:Response)=>{stored.set(url(r),v);},match:async(r:any)=>stored.get(url(r))?.clone(),add:async(r:any)=>{stored.set(url(r),await fetcher(r));},addAll:async(rs:any[])=>{for(const r of rs)stored.set(url(r),await fetcher(r));}};
 let claimed=false;
 runInNewContext(readFileSync('public/sw.js','utf8'),{self:{location:{origin,href:origin+root+'sw.js'},addEventListener:(n:string,fn:any)=>handlers[n]=fn,skipWaiting:()=>{},clients:{claim:async()=>{claimed=true;}}},caches:{open:async()=>cache,keys:async()=>['bslifts-v1'],delete:async()=>true},fetch:fetcher,URL,Response});
 let pending:Promise<any>=Promise.resolve();handlers.install({waitUntil:(p:Promise<any>)=>pending=p});await pending;
 assert(stored.has(origin+root+'assets/app.js'));assert(stored.has(origin+root+'fonts/test.woff2'));assert(stored.has(origin+root+'icon-512.png'));assert(stored.has(origin+root+'manifest.webmanifest'));
 handlers.activate({waitUntil:(p:Promise<any>)=>pending=p});await pending;assert(claimed);offline=true;
 let result:Promise<Response>=Promise.resolve(new Response());
 handlers.fetch({request:{method:'GET',url:origin+root,mode:'navigate'},respondWith:(p:Promise<Response>)=>result=p});assert((await(await result).text()).includes('./assets/app.js'));
 handlers.fetch({request:{method:'GET',url:origin+root+'assets/app.js'},respondWith:(p:Promise<Response>)=>result=p});assert.equal(await(await result).text(),'asset');
});}
