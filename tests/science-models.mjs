import {chromium} from 'playwright';
import http from 'node:http';import fs from 'node:fs';import pathmod from 'node:path';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8'),ctx=vm.createContext({});ctx.window=ctx;
for(const id of ['ea-ssc-data','ea-hsc-data','ea-science-model-data','ea-ssc-ui'])vm.runInContext(html.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)<\\/script>'))[1],ctx);
const papers=ctx.EASciencePapers,model=ctx.EAScienceModels,keys=JSON.parse(fs.readFileSync('tests/science-model-answer-keys.json'));
const pick=s=>Array.from({length:s.choose},(_,i)=>i);
let theory=0,practical=0,mcqs=0,cq=0,short=0;
for(const [id,p] of Object.entries(papers)){
 const gen=id==='ssc-general',hsc=id.startsWith('hsc'),lab=p.mode==='practical';
 assert.equal(p.max,lab?25:gen?100:75);assert.equal(p.minutes,lab?120:180);assert.ok(p.sourceNote.includes('নিজস্ব')||p.sourceNote.includes('স্ব-মূল্যায়ন'));
 const shapes=p.sections.map(s=>[s.items.length,s.choose,s.choose*s.items[0].marks]);
 assert.deepEqual(JSON.parse(JSON.stringify(shapes)),lab?[[1,1,15],[1,1,5],[1,1,5]]:gen?[[30,30,30],[8,5,50],[15,10,20]]:hsc?[[25,25,25],[8,5,50]]:[[25,25,25],[7,4,40],[7,5,10]]);
 const a={answers:{},choices:{},review:{}},actualKeys=[];
 for(const [si,s] of p.sections.entries()){
  if(s.choose<s.items.length)a.choices[si]=pick(s);
  for(const [i,q] of s.items.entries()){
   assert.equal(q.marks,s.items[0].marks);assert.ok(q.q.trim());if(q.kind==='mcq'){mcqs++;assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.why);actualKeys.push(q.options[q.correct]);}
   else{assert.ok(q.model&&q.rubric);if(q.marks===10){cq++;assert.equal(q.q.split('\n').length,4);assert.equal(q.model.split('\n').length,4);assert.ok(q.passage)}if(q.marks===2)short++}
   if(i<s.choose){const key=si+'-'+i;a.answers[key]=q.kind==='mcq'?q.correct:'স্ব-মূল্যায়ন পরীক্ষা';if(q.kind==='written')a.review[key]=q.marks;}
  }
 }
 assert.deepEqual(actualKeys,keys[id]||[]);assert.equal(model.validSelections(p,a),true);assert.equal(model.results(p,a).total,p.max);assert.equal(model.results(p,a).pending,0);
 a.review={};assert.equal(model.results(p,a).total,actualKeys.length);assert.equal(model.results(p,a).pending,p.max-actualKeys.length);
 for(const [si,s] of p.sections.entries())if(s.choose<s.items.length){a.choices[si]=[];assert.equal(model.validSelections(p,a),false);a.choices[si]=pick(s)}
 if(lab)practical++;else theory++;
}
assert.deepEqual([theory,practical,mcqs,cq,short],[10,9,255,77,36]);
console.log('PASS 10 theory papers + 9 digital practicals, 255 MCQ keys, 77 CQ, 36 short questions, selection rules, score range');
const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;if(pathname==='/'||pathname==='/index.html'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(html)};const relative=pathname.replace(/^\/+/,''),file=pathmod.resolve(relative);if(!file.startsWith(process.cwd()+pathmod.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end('Not found')};const mime={'.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.woff2':'font/woff2','.css':'text/css','.js':'text/javascript'};res.setHeader('Content-Type',mime[pathmod.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res)}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const live=process.env.EA_SCI_MODEL_LIVE==='1',url=live?'https://shohojhub.com/modules/examarena-bd':'http://127.0.0.1:'+server.address().port+'/?path=academic';
const browser=await chromium.launch({args:['--no-sandbox'],...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}}:{})});
const groups=[{g:10,s:1,ids:['ssc-general']},{g:10,s:0,ids:['ssc-physics','ssc-chemistry','ssc-biology']},{g:12,s:0,ids:['hsc-physics1','hsc-physics2','hsc-chemistry1','hsc-chemistry2','hsc-botany','hsc-zoology']}];
const bn=n=>Number(n).toLocaleString('bn-BD');
try{for(const width of (process.env.EA_SCI_MODEL_WIDTHS?process.env.EA_SCI_MODEL_WIDTHS.split(',').map(Number):live?[390,1440]:[320,360,390,412,768,1440])){
 const c=await browser.newContext({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768,ignoreHTTPSErrors:live,reducedMotion:'reduce'});const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});if(live)await page.locator('a[href*="academic"]').first().click({timeout:30000});
 const root=live?page.frameLocator('iframe[src*="examarena-bd"]'):page,path=root.locator('#eaLearningPath'),sc=path.locator('#sscModel');await path.waitFor({state:'visible',timeout:30000});
 const realClick=async el=>{await el.waitFor({state:'visible'});await el.evaluate(n=>n.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));for(let i=0;i<15;i++){const a=await el.boundingBox();await page.waitForTimeout(35);const b=await el.boundingBox();const hit=await el.evaluate(e=>{const r=e.getBoundingClientRect(),n=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!n&&e.contains(n)&&!e.disabled});if(a&&b&&hit&&Math.abs(a.x-b.x)<2&&Math.abs(a.y-b.y)<2&&Math.abs(a.width-b.width)<2&&Math.abs(a.height-b.height)<2){await page.mouse.click(b.x+b.width/2,b.y+b.height/2);return}}throw Error('No stable clickable element: '+await el.textContent())};
 const click=id=>realClick(path.locator('[data-ealp="'+id+'"]').first()),press=act=>realClick(sc.locator('[data-ssc="'+act+'"]').first());
 let completed=0,opened=0;
 const full=width===390;
 for(const group of groups){
  await click('course:grade-'+group.g);if(group.s)await click('stage:'+group.s);
  const expected=group.ids.flatMap(k=>[k,...(papers[k+'-practical']?[k+'-practical']:[])]);
  assert.deepEqual((await path.locator('[data-ealp^="science-model:"]').evaluateAll(xs=>xs.map(x=>x.dataset.ealp.slice(14)))).sort(),expected.slice().sort());
  for(const id of expected){
   const p=papers[id];await click('science-model:'+id);assert.equal(await sc.getAttribute('data-paper'),id);assert.match(await sc.innerText(),new RegExp(bn(p.max)+' নম্বর'));assert.ok(await sc.locator('[data-ssc=start]').isVisible());opened++;
   if(!full&&!['ssc-general','ssc-physics','ssc-physics-practical','hsc-chemistry2','hsc-chemistry2-practical'].includes(id)){await press('back');continue}
   await press('start');assert.ok(await sc.locator('#sscTimer').isVisible());assert.equal(await sc.locator('.ssc-model').count(),0);
   for(const [si,s] of p.sections.entries()){
    await sc.locator('#sscSection').selectOption(String(si));assert.equal(await sc.locator('[data-ssc-question]').count(),s.items.length);
    if(s.choose<s.items.length){if(id==='ssc-general'&&si===1){await press('submit');assert.equal(await sc.locator('[data-ssc=confirm-submit]').count(),0);await press('cancel-submit');}
    for(let j=0;j<s.choose;j++)await sc.locator('[data-ssc-choice="'+j+'"]').check();await sc.locator('[data-ssc-choice="'+s.choose+'"]').click();assert.equal(await sc.locator('[data-ssc-choice="'+s.choose+'"]').isChecked(),false);}
    for(let j=0;j<s.choose;j++){const q=s.items[j],k=si+'-'+j;if(q.kind==='mcq')await sc.locator('[data-ssc-answer="'+k+'"][value="'+q.correct+'"]').check();else await sc.locator('textarea[data-ssc-answer="'+k+'"]').fill('আমার উত্তর '+id+' '+k);}
    assert.ok(await sc.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'overflow '+id+' '+width);
   }
   if(id==='ssc-general'){await press('back');await click('science-model:'+id);assert.ok(await sc.locator('[data-ssc-answer="0-0"][value="'+p.sections[0].items[0].correct+'"]').isChecked());await sc.locator('#sscSection').selectOption('1');assert.equal(await sc.locator('textarea[data-ssc-answer="1-0"]').inputValue(),'আমার উত্তর '+id+' 1-0');}
   await press('submit');await press('confirm-submit');
   const mc=keys[id]?.length||0;if(p.mode==='practical')assert.equal(await sc.locator('#sscAuto').count(),0);else assert.equal(await sc.locator('#sscAuto').innerText(),bn(mc)+' / '+bn(mc));assert.equal(await sc.locator('#sscTotal').innerText(),bn(mc)+' / '+bn(p.max));
   for(const [si,s] of p.sections.entries()){
    const d=sc.locator('.ssc-review').nth(si);if(await d.getAttribute('open')===null)await realClick(d.locator('summary'));
    for(let j=0;j<s.choose;j++)if(s.items[j].kind==='written')await d.locator('[data-ssc-review="'+si+'-'+j+'"]').selectOption(String(s.items[j].marks));
   }
   assert.equal(await sc.locator('#sscTotal').innerText(),bn(p.max)+' / '+bn(p.max));await press('back');await click('science-model:'+id);assert.equal(await sc.locator('#sscTotal').innerText(),bn(p.max)+' / '+bn(p.max));if(width===390&&['ssc-general','hsc-chemistry2-practical'].includes(id)){fs.mkdirSync('test-artifacts',{recursive:true});await page.screenshot({path:'test-artifacts/science-model-'+(live?'live':'local')+'-'+id+'.png'});}await press('back');completed++;
   console.log('PASS completed',width,id);
  }
  await click('menu:academic');
 }
 // independent grade 9 and subject panel; no science paper reachable in a different stream
 await click('course:grade-9');await click('stage:2');assert.equal(await path.locator('[data-ealp^="science-model:"]').count(),1);await click('science-model:ssc-general');assert.ok(await sc.locator('[data-ssc=start]').isVisible());await press('start');
 const frame=live?page.frames().find(f=>f.parentFrame()&&f.url().includes('examarena-bd')):page;
 await frame.evaluate(()=>{window.__eaOriginalNow=Date.now;Date.now=()=>window.__eaOriginalNow()+181*60000});await sc.locator('#sscTotal').waitFor({timeout:5000});assert.equal(await sc.locator('#sscTotal').innerText(),'০ / ১০০');await frame.evaluate(()=>{Date.now=window.__eaOriginalNow;delete window.__eaOriginalNow});await press('back');
 await click('stage:0');assert.equal(await path.locator('[data-ealp^="science-model:"]').count(),6);await realClick(path.locator('[data-ealp^="topic:"]').filter({hasText:'পদার্থবিজ্ঞান'}).first());assert.equal(await path.locator('[data-ealp^="science-model:"]').count(),2);await click('science-model:ssc-physics-practical');await press('start');await frame.evaluate(()=>{window.__eaOriginalNow=Date.now;Date.now=()=>window.__eaOriginalNow()+121*60000});await sc.locator('#sscTotal').waitFor({timeout:5000});assert.equal(await sc.locator('#sscTotal').innerText(),'০ / ২৫');await frame.evaluate(()=>{Date.now=window.__eaOriginalNow;delete window.__eaOriginalNow});await press('back');assert.equal(await path.locator('[data-ealp^="science-model:"]').count(),2);
 if(live){await root.locator('.ea-shell-exit').click();assert.ok(await page.locator('a[href*="academic"]').first().isVisible())}
 assert.deepEqual(errors,[]);console.log('PASS '+(live?'LIVE':'local')+' '+width+'px '+opened+' entries, '+completed+' complete sessions, selection/resume/score/deadlines/overflow');await c.close();
}}finally{await browser.close();server.close()}
