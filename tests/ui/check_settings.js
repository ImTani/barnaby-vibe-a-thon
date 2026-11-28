/* Settings contract and browser regression tests. No provider calls or microphone access. */
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert');
const ROOT = path.resolve(__dirname, '../..');
const puppeteer = require(path.join(ROOT, 'video/node_modules/puppeteer-core'));
const fixture = {
 ready:false, brain:{mode:'provider',provider:{id:'openrouter',model:'test-model'},providers:[{id:'openrouter',label:'OpenRouter',needs_key:true,key_name:'OPENROUTER_API_KEY',installed:true,default_model:'test-model'}]},
 voice:{listen:'whisper',whisper_device:'auto',whisper_model:'large-v3-turbo',whisper_language:'en',kokoro_voice:'bm_george:75,bm_fable:25',speed:1.06,wake:false,bot:{running:false}},
 synapse:{cli:{found:true,version:'0.1.9'},compose_key:{set:false}}, keys:{},approvals:{voice_yes_for_writes:true,auto_approve:''},look:{theme:'light'},checks:[]
};
(async()=>{
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost').pathname;
 const f=path.join(ROOT,u==='/'?'ui/index.html':u); if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('{}');}
 res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[path.extname(f)]||'application/json');fs.createReadStream(f).pipe(res);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await puppeteer.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
 const p=await browser.newPage(),errors=[],writes=[];p.on('pageerror',e=>errors.push(e.message));
 await p.setViewport({width:1280,height:800}); await p.setRequestInterception(true);
 p.on('request',r=>{
 const u=new URL(r.url()); if(!u.pathname.startsWith('/api/'))return r.continue();
 let data={}; const method=r.method();
 if(u.pathname==='/api/setup'){
  if(method==='PUT'){const patch=JSON.parse(r.postData());writes.push(patch);for(const [k,v] of Object.entries(patch))fixture[k]={...fixture[k],...v};}
  data=fixture;
 }else if(u.pathname==='/api/setup/secret'){
  const {name,value}=JSON.parse(r.postData()); fixture.keys[name]={set:!!value,hint:value.slice(-4)}; fixture.ready=!!value;data=fixture.keys[name];
 }else if(u.pathname==='/api/state')data={systems:[],approvals:[],busy:false};
 else if(u.pathname==='/api/voice/options')data={whisper_models:[{id:'tiny',label:'Tiny (75 MB)'},{id:'large-v3-turbo',label:'Large v3 turbo (1.6 GB)'}],voices:[{id:'bm_george',label:'George'},{id:'bm_fable',label:'Fable'}]};
 else if(u.pathname==='/api/events')return r.respond({status:200,contentType:'text/event-stream',body:': ready\n\n'});
 return r.respond({status:200,contentType:'application/json',body:JSON.stringify(data)});
 });
 await p.goto(`http://127.0.0.1:${server.address().port}`,{waitUntil:'networkidle0'});
 await p.waitForSelector('dialog.settings[open]');
 assert.equal(await p.$eval('.set-h',n=>n.textContent),'Brain');
 assert.equal(await p.$eval('.set-key input',n=>n.type),'password');
 await p.type('.set-key input','test-secret-123456789');
 await p.click('.set-key .primary');
 await p.waitForFunction(()=>document.querySelector('.set-keysaved'));
 assert(!(await p.$eval('dialog.settings',n=>n.innerText)).includes('test-secret-123456789'));
 assert(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes('test-secret'));
 await p.click('[data-s="voice"]');
 for(const label of ['Whisper model','Language','Microphone','Speaker','Voice or blend','Speed'])assert(await p.$(`[aria-label="${label}"]`),`Missing ${label} control`);
 await p.select('[aria-label="Whisper model"]','tiny');
 await p.waitForFunction(()=>window.BarnabySettings.data.voice.whisper_model==='tiny');
 assert(writes.some(x=>x.voice?.whisper_model==='tiny'));
 for(const s of ['synapse','systems','can','approvals','look','status','brain']){await p.click(`[data-s="${s}"]`);assert(!(await p.$eval('dialog.settings',n=>n.textContent)).includes('couldn’t be shown'),`${s} failed`);}
 assert.equal(await p.$eval('dialog.settings',n=>getComputedStyle(n).display),'grid','Settings must have a bounded two-column layout');
 await p.screenshot({path:path.join(ROOT,'.cache/settings-desktop.png')});
 await p.setViewport({width:390,height:760});await p.click('[data-s="voice"]');
 assert(await p.$eval('dialog.settings',n=>n.getBoundingClientRect().width<=innerWidth),'Settings exceed mobile width');
 assert(await p.$eval('.set-main',n=>n.scrollWidth<=n.clientWidth+1),'Voice controls overflow mobile panel');
 await p.screenshot({path:path.join(ROOT,'.cache/settings-mobile.png')});
 await p.keyboard.press('Escape');assert(!(await p.$eval('dialog.settings',n=>n.open)));
 await p.click('button.settings'); await p.waitForSelector('dialog[open]');
 await p.keyboard.press('Tab'); assert(await p.$eval('dialog.settings',n=>n.contains(document.activeElement)));
 assert.deepEqual(errors,[]); console.log('PASS Settings onboarding, masked keys, all sections, voice controls, saves, desktop/mobile layout and keyboard access');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
