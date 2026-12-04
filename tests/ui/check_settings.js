/* Settings contract and browser regression tests. No provider calls or microphone access. */
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert');
const ROOT = path.resolve(__dirname, '../..');
const puppeteer = require(path.join(ROOT, 'video/node_modules/puppeteer-core'));
const fixture = {
 ready:false, brain:{mode:'provider',provider:{id:'openrouter',model:'test-model'},providers:[{id:'openrouter',label:'OpenRouter',needs_key:true,key_name:'OPENROUTER_API_KEY',installed:true,default_model:'test-model'}]},
 voice:{listen:'whisper',whisper_device:'auto',whisper_model:'large-v3-turbo',whisper_language:'en',kokoro_voice:'bm_george:75,bm_fable:25',speed:1.06,wake:false,bot:{running:false}},
 locked:['OPENAI_API_KEY','WHISPER_LANGUAGE'], synapse:{cli:{found:true,version:'0.1.9'},compose_key:{set:false},
  compose:{via:'provider',model:'',ready:true,state:'ok',detail:'OpenRouter, test-model, through Synapse’s local Custom mode; no Synapse key needed.',fix:'',route:'provider',uses_model:'test-model'}}, keys:{},approvals:{voice_yes_for_writes:true,auto_approve:''},look:{theme:'light'},checks:[{id:'claude',label:'Claude Code',state:'missing',detail:'Not signed in.',fix:'claude auth login'}]
};
(async()=>{
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost').pathname;
 const f=path.join(ROOT,u==='/'?'ui/index.html':u); if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('{}');}
 res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[path.extname(f)]||'application/json');fs.createReadStream(f).pipe(res);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await puppeteer.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
 const p=await browser.newPage(),errors=[],writes=[],tests=[]; let liveState={systems:[],approvals:[],busy:false};p.on('pageerror',e=>errors.push(e.message));
 await p.setViewport({width:1280,height:800}); await p.setRequestInterception(true);
 p.on('request',r=>{
 const u=new URL(r.url()); if(!u.pathname.startsWith('/api/'))return r.continue();
 let data={}; const method=r.method();
 if(u.pathname==='/api/setup'){
  if(method==='PUT'){const patch=JSON.parse(r.postData());writes.push(patch);for(const [k,v] of Object.entries(patch)){
   if(k==='synapse'&&v.compose)fixture.synapse.compose={...fixture.synapse.compose,...v.compose};else fixture[k]={...fixture[k],...v};}}
  data=fixture;
 }else if(u.pathname==='/api/setup/test'){
  const {target}=JSON.parse(r.postData());tests.push(target);data={ok:true,ms:4,detail:'Synapse would compose on OpenRouter, test-model.'};
 }else if(u.pathname==='/api/setup/secret'){
  const {name,value}=JSON.parse(r.postData()); fixture.keys[name]={set:!!value,hint:value.slice(-4)}; fixture.ready=!!value;data=fixture.keys[name];
 }else if(u.pathname==='/api/state')data=liveState;
 else if(u.pathname==='/api/voice/options')data={whisper_models:[{id:'tiny',label:'Tiny (75 MB)'},{id:'large-v3-turbo',label:'Large v3 turbo (1.6 GB)'}],voices:[{id:'bm_george',label:'George'},{id:'bm_fable',label:'Fable'}]};
 else if(u.pathname==='/api/events')return r.respond({status:200,contentType:'text/event-stream',body:': ready\n\n'});
 return r.respond({status:200,contentType:'application/json',body:JSON.stringify(data)});
 });
 await p.goto(`http://127.0.0.1:${server.address().port}`,{waitUntil:'networkidle0'});
 await p.waitForSelector('dialog.settings[open]');
 assert.equal(await p.$eval('.set-h',n=>n.textContent),'Brain');
 // the environment note is scoped: a locked key is said at its own field, so Brain has no note; Voice names WHISPER_LANGUAGE
 assert(!(await p.$('.set-body > .set-note')),'Brain shows no environment note for a locked key');
 assert.equal(await p.$eval('.set-key input',n=>n.type),'password');
 await p.type('.set-key input','test-secret-123456789');
 await p.click('.set-key .primary');
 await p.waitForFunction(()=>document.querySelector('.set-keysaved'));
 assert(!(await p.$eval('dialog.settings',n=>n.innerText)).includes('test-secret-123456789'));
 assert(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes('test-secret'));
 // the Claude Code login's model: a field of its own, shown only while the login is on; the Build writer model says
 // it isn't used then
 assert(!(await p.$('[aria-label="Claude Code model"]')),'No Claude Code model while a model provider is the brain');
 fixture.brain.worker_model='claude-opus-5-5';
 await p.click('[aria-label="Use your Claude Code login instead"]');
 await p.waitForSelector('[aria-label="Claude Code model"]');
 assert.equal(await p.$eval('[aria-label="Claude Code model"]',n=>n.value),'claude-opus-5-5');
 assert((await p.$eval('.set-adv',n=>n.textContent)).includes('On the Claude Code login, Build uses the Claude Code model above.'));
 await p.$eval('[aria-label="Claude Code model"]',n=>{n.value='';}); await p.type('[aria-label="Claude Code model"]','claude-sonnet-5-5'); await p.keyboard.press('Enter');
 await p.waitForFunction(()=>window.BarnabySettings.data.brain.worker_model==='claude-sonnet-5-5');
 assert(writes.some(x=>x.brain?.worker_model==='claude-sonnet-5-5'),'The model is saved as brain.worker_model');
 await p.click('[aria-label="Use your Claude Code login instead"]');
 await p.waitForFunction(()=>!document.querySelector('[aria-label="Claude Code model"]'));
 await p.click('[data-s="voice"]');
 for(const label of ['Whisper model','Language','Microphone','Speaker','His voice','Speaking speed','Echo cancellation','Noise suppression','Hands-free','Wake phrase'])assert(await p.$(`[aria-label="${label}"]`),`Missing ${label} control`);
 assert((await p.$eval('.set-body > .set-note',n=>n.textContent)).includes('WHISPER_LANGUAGE'),'Voice names its locked setting');
 assert(await p.$eval('[aria-label="Language"]',n=>n.disabled),'A setting the environment fixes is shown switched off');
 assert(!(await p.$eval('[aria-label="Whisper model"]',n=>n.disabled)),'Other settings stay editable');
 assert(!(await p.$eval('.set-body > .set-note',n=>n.textContent)).includes('OPENAI_API_KEY'),'A locked key is not listed in another section');
 assert.equal(await p.$$eval('[aria-label="Wake phrase"]',n=>n.length),1,'One wake phrase switch');
 assert(await p.$eval('[aria-label="His voice"]',n=>[...n.options].some(o=>o.textContent==='Barnaby (George and Fable)')),'His voice offers Barnaby’s blend by name');
 await p.select('[aria-label="Whisper model"]','tiny');
 await p.waitForFunction(()=>window.BarnabySettings.data.voice.whisper_model==='tiny');
 assert(writes.some(x=>x.voice?.whisper_model==='tiny'));
 // Synapse: Compose on Barnaby's model provider by default (no Synapse key field), its model the brain's unless one
 // is given; the hosted service shows the key and says it is down upstream; Test is the readiness check
 await p.click('[data-s="synapse"]');
 assert.deepEqual(await p.$eval('[aria-label="Compose with"]',n=>[n.value,[...n.options].map(o=>o.textContent)]),
  ['provider',['Barnaby’s model provider (no Synapse key needed)','Synapse’s hosted service (needs a Synapse key)']]);
 assert.equal(await p.$eval('[aria-label="Compose model"]',n=>n.placeholder),'Same as the brain');
 assert(!(await p.$('[data-secret="SYNAPSE_API_KEY"]')),'No Compose key on the provider route');
 assert((await p.$eval('.set-synapse',n=>n.textContent)).includes('Ready'),'The provider route says it is ready');
 await p.click('[aria-label="Test Compose"]');
 await p.waitForSelector('.set-synapse .set-tout.ok');
 assert.deepEqual(tests,['compose'],'Test runs the Compose readiness check');
 await p.type('[aria-label="Compose model"]','test/compose-model'); await p.keyboard.press('Enter');
 await p.waitForFunction(()=>window.BarnabySettings.data.synapse.compose.model==='test/compose-model');
 assert(writes.some(x=>x.synapse?.compose?.model==='test/compose-model'));
 await p.select('[aria-label="Compose with"]','hosted');
 await p.waitForFunction(()=>window.BarnabySettings.data.synapse.compose.via==='hosted');
 assert(writes.some(x=>x.synapse?.compose?.via==='hosted'));
 await p.waitForSelector('[data-secret="SYNAPSE_API_KEY"] input[type="password"]');
 assert((await p.$eval('.set-synapse',n=>n.textContent)).includes('down upstream'),'Hosted says it is down upstream');
 assert(!(await p.$('[aria-label="Compose model"]')),'No model field on the hosted route');
 assert(await p.$eval('[aria-label="Compose with"]',n=>n.scrollWidth<=n.clientWidth+1),'The Compose choice reads whole');
 await p.screenshot({path:path.join(ROOT,'.cache/settings-compose-hosted.png')});
 assert(await p.$eval('.set-synapse',n=>[...n.querySelectorAll('.set-rd,.set-rl,.set-state')].every(e=>parseFloat(getComputedStyle(e).fontSize)>=15)),'Compose text keeps the 15px floor');
 await p.select('[aria-label="Compose with"]','provider');
 await p.waitForFunction(()=>window.BarnabySettings.data.synapse.compose.via==='provider');
 for(const s of ['synapse','systems','can','approvals','look','status','brain']){await p.click(`[data-s="${s}"]`);assert(!(await p.$eval('dialog.settings',n=>n.textContent)).match(/couldn’t be shown|\[object /),`${s} failed`);}
 assert.equal(await p.$eval('dialog.settings',n=>getComputedStyle(n).display),'grid','Settings must have a bounded two-column layout');
 await p.screenshot({path:path.join(ROOT,'.cache/settings-desktop.png')});
 await p.setViewport({width:390,height:760});await p.click('[data-s="voice"]');
 assert(await p.$eval('dialog.settings',n=>n.getBoundingClientRect().width<=innerWidth),'Settings exceed mobile width');
 assert(await p.$eval('.set-main',n=>n.scrollWidth<=n.clientWidth+1),'Voice controls overflow mobile panel');
 await p.screenshot({path:path.join(ROOT,'.cache/settings-mobile.png')});
 await p.keyboard.press('Escape');assert(!(await p.$eval('dialog.settings',n=>n.open)));
 await p.click('button.settings'); await p.waitForSelector('dialog[open]');
 await p.keyboard.press('Tab'); assert(await p.$eval('dialog.settings',n=>n.contains(document.activeElement)));
 await p.evaluate(()=>window.BarnabySettings.close());
 fixture.brain.providers.push(...['anthropic','openai','google','groq','ollama'].map(id=>({id,label:id,needs_key:id!=='ollama',key_name:id.toUpperCase()+'_API_KEY',installed:true,default_model:'test-model'})));
 liveState.systems=[{name:'shop',title:'The shop',running:true,exposed:['POST /api/jobs/{job_id}/status'],denied:[],
  endpoints:[{key:'POST /api/jobs/{job_id}/status',method:'POST',path:'/api/jobs/{job_id}/status',tool:'update_status',description:'Change a job status.',exposed:true,read_only:false}],
  skills:[{tool:'hand_back',name:'Hand back a bike in one step',chain:['notify','update_status']}]}];
 await p.evaluate(()=>window.Barnaby.refreshState());
 await p.click('#toggle-map'); await p.waitForSelector('#map .qa');
 for(const width of [1280,390]) {
  await p.setViewport({width,height:800});
  for(const theme of ['light','dark']) {
   await p.evaluate(t=>window.Barnaby.app.applyTheme(t,false),theme);
   const styles=await p.$$eval('#map .qa',nodes=>nodes.map(n=>{
    const s=getComputedStyle(n),r=n.getBoundingClientRect(),parent=n.parentElement.getBoundingClientRect();
    return {text:n.textContent,radius:s.borderRadius,border:s.borderTopStyle,column:s.gridColumnStart,
      rightAligned:Math.abs(r.right-n.parentElement.querySelector('.state,.today').getBoundingClientRect().right)<1,
      fits:r.left>=parent.left && r.right<=parent.right};
   }));
   assert(styles.some(s=>s.text==='Take the key back') && styles.some(s=>s.text==='Remove'));
   assert(styles.every(s=>s.radius==='8px' && s.border==='none' && s.column==='2' && s.fits && s.rightAligned),JSON.stringify(styles));
  }
 }
 await p.click('.tech-toggle');
 assert(await p.$$eval('#map .ab.has-qa',rows=>rows.every(row=>row.querySelector('.qa').getBoundingClientRect().top>=row.querySelector('.tech').getBoundingClientRect().bottom)),'Management actions stay below visible technical detail');
 const shortcutRow=await p.$('#map .sys > .abilities:last-child > .ab');
 await shortcutRow.screenshot({path:path.join(ROOT,'.cache/shortcut-action-aligned.png')});
 await p.click('#map .qa'); await p.waitForSelector('dialog.settings[open]');
 assert(!(await p.$eval('dialog.settings',n=>n.textContent)).includes('[object '),'Management lists must render elements, not object strings');
 await p.waitForSelector('.set-confirm');
 assert((await p.$eval('.set-confirm',n=>n.textContent)).includes('Take back the key'));
 for(const width of [1280,390]) {
  await p.setViewport({width,height:800});
  for(const theme of ['light','dark']) {
   await p.evaluate(t=>window.Barnaby.app.applyTheme(t,false),theme);
   for(const section of ['brain','voice','synapse','systems','can','approvals','look','status']) {
    await p.click(`[data-s="${section}"]`);
    const rendered=await p.$eval('dialog.settings',n=>n.textContent);
    assert(!/\[object |couldn’t be shown/.test(rendered),`${section} renders all elements`);
    const gap=await p.evaluate(()=>{
      const note=document.querySelector('.set-body > .set-note');
      if(!note)return 99;
      const next=note.nextElementSibling;
      return next.getBoundingClientRect().top-note.getBoundingClientRect().bottom;
    });
    assert(gap>=24,`${section} note needs section spacing at ${width} ${theme}: ${gap}px`);
    if(['brain','voice','synapse'].includes(section))await p.screenshot({path:path.join(ROOT,`.cache/gaps-${section}-${width}-${theme}.png`)});
    assert(await p.$eval('.set-main',n=>n.scrollWidth<=n.clientWidth+1),`${section} overflows at ${width} ${theme}`);
    if(section==='can') {
     assert.equal(await p.$$eval('.set-can .set-row.thing',n=>n.length),2,'Key and shortcut are rendered as real rows');
     await p.screenshot({path:path.join(ROOT,`.cache/management-${width}-${theme}.png`)});
    }
   }
  }
 }
 await p.click('[data-s="brain"]');
 await p.waitForSelector('[name="set-prov"][value="anthropic"]');
 await p.focus('[name="set-prov"][value="openrouter"]');await p.keyboard.press('ArrowRight');
 await p.waitForFunction(()=>window.BarnabySettings.data.brain.provider.id==='anthropic');
 assert(await p.evaluate(()=>document.activeElement.name==='set-prov' && document.activeElement.value==='anthropic'),'Provider selection preserves keyboard focus');
 const metrics=await p.evaluate(()=>{
  const reference=document.createElement('div'); reference.className='card';reference.style.position='fixed';reference.style.left='-9999px';
  reference.innerHTML='<div class="actions"><button class="secondary">Existing secondary</button></div>';
  document.body.append(reference);
  const original=getComputedStyle(reference.querySelector('button')), added=getComputedStyle(document.querySelector('.set-btn:not(.primary)'));
  const properties=['height','fontFamily','fontSize','fontWeight','borderRadius','backgroundColor','color'];
  const result=properties.every(k=>original[k]===added[k]);reference.remove();return result;
 });assert(metrics,'Settings buttons must reuse the existing card button styling');
 await p.click('[data-s="approvals"]');
 const control=await p.$('[role="switch"]');await control.focus();await p.keyboard.press('Space');
 await p.waitForFunction(()=>window.BarnabySettings.data.approvals.voice_yes_for_writes===false);
 assert(await p.evaluate(()=>document.activeElement.getAttribute('role')==='switch'),'Saving a switch preserves keyboard focus');
 for(const width of [1280,390]) {
 await p.setViewport({width,height:800});
 await p.click('[data-s="brain"]');
 await p.$eval('.set-main',n=>{n.scrollTop=160;});
 const closeLayout=await p.evaluate(()=>{
  const close=document.querySelector('.set-close'),header=document.querySelector('.set-head'),main=document.querySelector('.set-main');
  const c=close.getBoundingClientRect(),m=main.getBoundingClientRect();
  return {inHeader:header.contains(close),aboveContent:c.bottom<=m.top,
    headingVisible:header.getBoundingClientRect().top>=document.querySelector('dialog.settings').getBoundingClientRect().top};
 });assert(closeLayout.inHeader && closeLayout.aboveContent && closeLayout.headingVisible,`Close button needs its own fixed header: ${JSON.stringify(closeLayout)}`);
 await p.screenshot({path:path.join(ROOT,`.cache/settings-header-scrolled-${width}.png`)});
 }
 // Ollama chosen but not running: Brain says so in its own row with the command to copy (no key to paste), and
 // Compose's fix, which is in Brain, offers Open Brain
 const startOllama='Start Ollama: open the Ollama app, or run `ollama serve` in a terminal. If it runs at another address, set it under Base URL in Settings (Brain).';
 fixture.ready=false; fixture.brain={...fixture.brain,mode:'provider',provider:{id:'ollama',model:'llama3.2',base_url:''}};
 fixture.checks=[...fixture.checks,{id:'brain',label:'Brain',state:'error',detail:"Ollama isn't answering at http://127.0.0.1:11434.",fix:startOllama}];
 fixture.synapse.compose={...fixture.synapse.compose,via:'provider',model:'',ready:false,state:'warn',uses_model:'llama3.2',
  detail:"Compose runs on Barnaby's model provider. Ollama isn't answering at http://127.0.0.1:11434.",fix:startOllama};
 await p.evaluate(()=>window.BarnabySettings.open('brain'));
 await p.waitForFunction(()=>window.BarnabySettings.data.brain.provider.id==='ollama'&&[...document.querySelectorAll('.set-rl')].some(n=>n.textContent==='Ollama'));
 const brainText=await p.$eval('.set-body',n=>n.textContent);
 assert(brainText.includes('Not running')&&brainText.includes("Ollama isn't answering at http://127.0.0.1:11434."),'Brain shows Ollama not running');
 assert(await p.$$eval('.set-cmd code',n=>n.some(c=>c.textContent==='ollama serve')),'The start command is code to copy');
 assert((await p.$eval('.set-says',n=>n.textContent)).startsWith('I need a model to think with, and I can’t use'),'No key to paste for Ollama');
 await p.$eval('.set-rl',()=>{const r=[...document.querySelectorAll('.set-rl')].find(n=>n.textContent==='Ollama');r.scrollIntoView({block:'center'});});
 await p.screenshot({path:path.join(ROOT,'.cache/settings-brain-ollama.png')});
 await p.click('[data-s="synapse"]');
 await p.waitForSelector('[data-field="action:set-link:Open Brain"]');
 await p.click('[data-field="action:set-link:Open Brain"]');
 assert.equal(await p.$eval('.set-h',n=>n.textContent),'Brain','Open Brain goes to Brain');
 await p.click('.set-close');assert(!(await p.$eval('dialog.settings',n=>n.open)));
 assert.deepEqual(errors,[]); console.log('PASS Settings onboarding, masked keys, all sections, voice controls, saves, desktop/mobile layout, keyboard access and styled management controls');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
