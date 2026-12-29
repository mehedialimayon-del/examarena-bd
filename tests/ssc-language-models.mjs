import {chromium} from 'playwright';
import http from 'node:http';import fs from 'node:fs';import pathmod from 'node:path';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
const ctx=vm.createContext({});for(const id of ['data','ui'])vm.runInContext(html.match(new RegExp('<script id="ea-ssc-'+id+'">([\\s\\S]*?)<\\/script>'))[1],ctx);
const {EASscPapers:papers,EASscModels:model}=ctx;
const signatures={b1:[15,15,50,10,10],b2:[30,10,10,10,10,10,20],e1:[7,10,5,5,10,5,8,10,10,15,15],e2:[10,5,10,10,5,5,5,5,5,10,10,20]};
const answerKeys={b1:['বারান্দা','সময়ের দ্রুত প্রবাহ','কথক','শ্রবণ','তার সিদ্ধান্ত নিতে দ্বিধা','স্মৃতির মূল্য','প্রথমে, পরে, শেষে','বক্তব্য ও আচরণ','সময় ও স্থান','নিজেকে আলাদা করা','বৃষ্টি নামা','দাবির সঙ্গে প্রমাণ মেলানো','পরার্থপরতা','জটিলতার সূচনা','বারবার ফিরে আসা মূল ধারণা খোঁজা','মানবায়ন','দৃশ্য','ঢেউয়ের ডাক','রূপক','যেন','পঙ্‌ক্তির একটি গুচ্ছ','ধ্বন্যাত্মক','আশা','প্রতিকূলতায় দৃঢ়তা','রত্ন','ধ্বনিগত সুর','অপেক্ষা','প্রাচুর্যের কাব্যিক ধারণা','সবসময় একই ব্যক্তি নাও হতে পারেন','নতুন সূচনার আশা'],b2:['বিশেষ্য','ক্রিয়াবিশেষণ','বিশেষণ','সর্বনাম','যোজক','বিদ্যা + আলয়','নর + ইন্দ্র','হিম + আলয়','ষষ্ঠী তৎপুরুষ','দ্বন্দ্ব','কর্মধারয়','অ','তা','লেখ্','ছেলেরা','বই','বাগানে','কলম দিয়ে','বাড়ি থেকে','মুহূর্ত','উজ্জ্বল','দায়িত্ব','দিন','বন','অতি প্রিয়','অবাস্তব কল্পনা','কৃতজ্ঞ','ভঙ্গুর','প্রশ্নবোধক','যৌগিক'],e1:['To describe a community solution to a water problem','keep for future use','Helping repair existing equipment','They saw the practical value of the records','The residents who doubted the records','Observe, investigate and improve','Cooperation based on evidence']};
for(const [id,p] of Object.entries(papers)){
 const marks=Array.from(p.sections,s=>s.choose*s.items[0].marks);assert.deepEqual(marks,signatures[id]);assert.equal(marks.reduce((a,b)=>a+b),100);
 const a={answers:{},choices:{},review:{}},questions=[];
 for(const [si,s] of p.sections.entries()){
  assert.ok(s.choose<=s.items.length);const picked=s.minEach?[0,1,2,4,5]:Array.from({length:s.choose},(_,i)=>i);if(s.choose<s.items.length)a.choices[si]=picked;
  for(const [i,q] of s.items.entries()){assert.equal(q.marks,s.items[0].marks);assert.ok(q.q.trim());if(q.kind==='mcq'){assert.equal(new Set(q.options).size,4);assert.ok(q.why);questions.push(q.options[q.correct]);}else{assert.ok(q.model&&q.rubric)}if(picked.includes(i)){a.answers[si+'-'+i]=q.kind==='mcq'?q.correct:'written sample';if(q.kind==='written')a.review[si+'-'+i]=q.marks}}
 }assert.deepEqual(questions,answerKeys[id]||[]);assert.equal(model.validSelections(p,a),true);assert.equal(model.results(p,a).total,100);assert.equal(model.results(p,a).pending,0);
 a.review={};assert.equal(model.results(p,a).total,questions.length);assert.equal(model.results(p,a).pending,100-questions.length);
 if(id==='b1'){a.choices[2]=[0,1,2,3,4];assert.equal(model.validSelections(p,a),false);assert.ok(model.results(p,a).total<=100)}
}
console.log('PASS 4 papers / 400 marks, 67 independently checked MCQ keys, written choices and scoring');
const server=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;if(pathname==='/'||pathname==='/index.html'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(html)};const relative=pathname.replace(/^\/+/,''),file=pathmod.resolve(relative);if(!file.startsWith(process.cwd()+pathmod.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end('Not found')};const mime={'.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.woff2':'font/woff2','.css':'text/css','.js':'text/javascript'};res.setHeader('Content-Type',mime[pathmod.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res)}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));const live=process.env.EA_SSC_LIVE==='1';const url=live?'https://shohojhub.com/modules/examarena-bd':'http://127.0.0.1:'+server.address().port+'/?path=academic';const browser=await chromium.launch({args:['--no-sandbox'],...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}}:{})});
try{for(const width of (live?[390,1440]:[320,360,390,412,768,1440])){
 const c=await browser.newContext({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768,ignoreHTTPSErrors:live,reducedMotion:'reduce'});const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});if(live)await page.locator('a[href*="academic"]').first().click({timeout:30000});const root=live?page.frameLocator('iframe[src*="examarena-bd"]'):page;const path=root.locator('#eaLearningPath');await path.waitFor({state:'visible',timeout:30000});const click=async id=>{const el=path.locator('[data-ealp="'+id+'"]').first();await el.waitFor({state:'visible'});try{await el.scrollIntoViewIfNeeded();await el.click()}catch(error){fs.mkdirSync('test-artifacts',{recursive:true});await page.screenshot({path:'test-artifacts/ssc-'+width+'-'+id.replace(/[^a-z0-9-]/gi,'-')+'.png'});console.error('Click bounds',id,await el.boundingBox());throw error}};const sc=path.locator('#sscModel');const press=act=>sc.locator('[data-ssc="'+act+'"]').click();
 await click('course:grade-10');assert.equal(await path.locator('[data-ealp^="ssc-model:"]').count(),4);
 for(const [id,p] of Object.entries(papers)){
  await click('ssc-model:'+id);assert.equal(await sc.getAttribute('data-paper'),id);assert.ok(await sc.getByText('১০০ নম্বর',{exact:false}).first().isVisible());await press('start');
  assert.ok(await sc.locator('#sscTimer').isVisible());assert.equal(await sc.locator('.ssc-model').count(),0);
  for(const [si,s] of p.sections.entries()){
   await sc.locator('#sscSection').selectOption(String(si));
   assert.equal(await sc.locator('[data-ssc-question]').count(),s.items.length);
   if(s.minEach){for(const j of [0,1,2])await sc.locator('[data-ssc-choice="'+j+'"]').check();await sc.locator('[data-ssc-choice="3"]').click();assert.equal(await sc.locator('[data-ssc-choice="3"]').isChecked(),false);for(const j of [4,5])await sc.locator('[data-ssc-choice="'+j+'"]').check();}
   else if(s.choose<s.items.length)for(let j=0;j<s.choose;j++)await sc.locator('[data-ssc-choice="'+j+'"]').check();
   const picked=s.minEach?[0,1,2,4,5]:Array.from({length:s.choose},(_,i)=>i);
   for(const j of picked){const q=s.items[j];if(q.kind==='mcq')await sc.locator('[data-ssc-answer="'+si+'-'+j+'"][value="'+q.correct+'"]').check();else await sc.locator('textarea[data-ssc-answer="'+si+'-'+j+'"]').fill('My answer / আমার উত্তর');}
   assert.ok(await sc.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'horizontal overflow '+id+' '+si+' '+width);
  }
  if(id==='b1'){await press('back');await click('ssc-model:b1');assert.ok(await sc.locator('[data-ssc-answer="0-0"][value="'+p.sections[0].items[0].correct+'"]').isChecked(),'resumed');await sc.locator('#sscSection').selectOption('2');assert.equal(await sc.locator('textarea[data-ssc-answer="2-0"]').inputValue(),'My answer / আমার উত্তর');}
  await press('submit');assert.ok(await sc.locator('[data-ssc="confirm-submit"]').isVisible());await press('confirm-submit');
  const max=answerKeys[id]?.length||0;const bn=x=>Number(x).toLocaleString('bn-BD');assert.equal(await sc.locator('#sscAuto').innerText(),bn(max)+' / '+bn(max));
  const sections=sc.locator('.ssc-review');for(let i=0;i<await sections.count();i++){const d=sections.nth(i);if(!(await d.getAttribute('open')!==null))await d.locator('summary').click();const selects=d.locator('[data-ssc-review]');for(let j=0;j<await selects.count();j++){const x=selects.nth(j);const k=await x.getAttribute('data-ssc-review');const [si,idx]=k.split('-').map(Number);await x.selectOption(String(p.sections[si].items[idx].marks))}}
  assert.equal(await sc.locator('#sscTotal').innerText(),'১০০ / ১০০');await press('back');await click('ssc-model:'+id);assert.equal(await sc.locator('#sscTotal').innerText(),'১০০ / ১০০');await press('back');
 }
 await click('menu:academic');await click('course:grade-9');await path.locator('[data-ealp^="topic:"]').filter({hasText:'বাংলা'}).first().click();assert.equal(await path.locator('[data-ealp^="ssc-model:"]').count(),2);await click('ssc-model:b1');assert.ok(await sc.locator('[data-ssc=start]').isVisible(),'grade 9 independent');await press('start');
 // Test deadline auto-submit without waiting three hours: simulated clock change on page.
 const frame=live?page.frames().find(f=>f.parentFrame()&&f.url().includes('examarena-bd')):page;await frame.evaluate(()=>{const now=Date.now;Date.now=()=>now()+181*60000});await sc.locator('#sscTotal').waitFor({timeout:3000});assert.match(await sc.innerText(),/সময় শেষ/);assert.equal(await sc.locator('#sscTotal').innerText(),'০ / ১০০');await press('back');
 if(live){await root.locator('.ea-shell-exit').click();assert.ok(await page.locator('a[href*="academic"]').first().isVisible())}
 assert.deepEqual(errors,[]);console.log('PASS '+(live?'LIVE':'local')+' '+width+'px all 4 papers, 100/100 workflow, persistence, deadline, no overflow');await c.close();
}}finally{await browser.close();server.close()}
