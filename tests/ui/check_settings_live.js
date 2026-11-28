/* Real API + browser smoke: a separate local server, isolated settings/state and no model requests. */
const fs=require('fs'),path=require('path'),http=require('http'),{spawn}=require('child_process'),assert=require('assert');
const ROOT=path.resolve(__dirname,'../..'),puppeteer=require(path.join(ROOT,'video/node_modules/puppeteer-core'));
(async()=>{
 const temp=fs.mkdtempSync(path.join(ROOT,'.cache/settings-live-')); fs.writeFileSync(path.join(temp,'empty.env'),'');
 const socket=http.createServer();await new Promise(r=>socket.listen(0,'127.0.0.1',r));const port=socket.address().port;await new Promise(r=>socket.close(r));
 const env={...process.env};for(const k of Object.keys(env))if(k.startsWith('BARNABY_')||/_API_KEY$/.test(k)||['WHISPER_MODEL','WHISPER_DEVICE','WHISPER_LANGUAGE','SHERPA_WS_URL','GROQ_STT_MODEL'].includes(k))delete env[k];
 Object.assign(env,{BARNABY_PORT:String(port),BARNABY_STATE:path.join(temp,'state'),BARNABY_SETUP_DIR:path.join(temp,'setup'),BARNABY_DOTENV:path.join(temp,'empty.env'),PYTHONIOENCODING:'utf-8'});
 const log=fs.openSync(path.join(temp,'server.log'),'a'); const server=spawn(path.join(ROOT,'.venv/Scripts/python.exe'),['-m','barnaby','serve'],{cwd:ROOT,env,windowsHide:true,stdio:['ignore',log,log]});
 let browser;const base=`http://127.0.0.1:${port}`;
 try{
  for(let n=0;n<120;n++){try{if((await fetch(base+'/api/state')).ok)break;}catch(_){}if(n===119)throw new Error('Server never became ready');await new Promise(r=>setTimeout(r,250));}
  browser=await puppeteer.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  // Model suggestions are public but not necessary for this offline integration test.
  await p.setRequestInterception(true);p.on('request',r=>r.url().includes('/api/setup/models')?r.respond({status:200,contentType:'application/json',body:'{"models":[]}'}):r.continue());
  await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForSelector('dialog.settings[open]');
  assert.equal(await p.$eval('.set-h',n=>n.textContent),'Brain');
  assert(await p.$eval('[name="set-prov"][value="openrouter"]',n=>n.checked));
  await p.click('[data-s="voice"]');await p.waitForSelector('[aria-label="Whisper model"]');
  await p.select('[aria-label="Whisper model"]','tiny');
  await p.waitForFunction(()=>window.BarnabySettings.data.voice.whisper_model==='tiny');
  const speed=await p.$('[aria-label="Speed"]');await speed.click();await p.keyboard.down('Control');await p.keyboard.press('KeyA');await p.keyboard.up('Control');await p.keyboard.type('1.2');await speed.press('Tab');
  await p.waitForFunction(()=>Number(window.BarnabySettings.data.voice.speed)===1.2);
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('dialog.settings[open]');
  await p.click('[data-s="voice"]');await p.waitForSelector('[aria-label="Whisper model"]');
  assert.equal(await p.$eval('[aria-label="Whisper model"]',n=>n.value),'tiny');
  assert.equal(await p.$eval('[aria-label="Speed"]',n=>n.value),'1.2');
  const payload=await(await fetch(base+'/api/setup')).json();assert.equal(payload.voice.whisper_model,'tiny');assert.equal(payload.brain.mode,'provider');
  const bad=await fetch(base+'/api/setup',{method:'PUT',headers:{'Content-Type':'application/json','Origin':'https://other.example'},body:JSON.stringify({look:{theme:'dark'}})});assert.equal(bad.status,403);
  await p.click('[data-s="systems"]');assert(await p.$('#connect-form'));await p.click('[data-s="brain"]');await p.click('[data-s="systems"]');assert(await p.$('#connect-form'),'connect form survives settings refresh');
  await p.keyboard.press('Escape');assert(await p.$('#connect-form'),'connect form returned to original panel');assert.deepEqual(errors,[]);
  console.log('PASS Real API/browser: first-run provider setup, voice saves survive reload, cross-origin refusal, connect form survives navigation');
 }finally{if(browser)await browser.close();server.kill();fs.closeSync(log);}
})().catch(e=>{console.error(e);process.exitCode=1});
