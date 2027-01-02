import {chromium} from 'playwright';
import assert from 'node:assert/strict';import fs from 'node:fs';import http from 'node:http';import pathmod from 'node:path';import vm from 'node:vm';
const ctx={window:{}};vm.runInNewContext(fs.readFileSync('assets/social-book-study-data.js','utf8'),ctx);const data=ctx.window.EABookStudyData,books=data.books,concepts=data.concepts,keys=JSON.parse(fs.readFileSync('tests/social-book-concept-keys.json')),caseKeys=JSON.parse(fs.readFileSync('tests/social-book-case-keys.json'));
assert.equal(Object.keys(books).length,11);assert.equal(Object.keys(concepts).length,104);
assert.equal(Object.values(books).reduce((n,b)=>n+b.pages,0),1673);
assert.equal(Object.values(books).reduce((n,b)=>n+b.toc.length,0),137);
assert.equal(Object.values(books).reduce((n,b)=>n+b.toc.reduce((m,c)=>m+c.ids.length,0),0),581);
for(const [id,c] of Object.entries(concepts)){assert.equal(c.o[c.a],keys[id]);assert.equal(new Set(c.o).size,3);assert.ok(c.explain.length>45&&c.written&&c.model&&c.q)}
let mapped=0,matched=0,caseCount=0;const sceneQs=new Set();
for(const [id,b] of Object.entries(books)){
 assert.match(b.sha256,/^[a-f0-9]{64}$/);assert.equal(b.pagesInfo.length,b.pages);
 const seen=new Set();
 b.toc.forEach((c,i)=>{assert.ok(c.case);assert.equal(c.case.o[c.case.a],caseKeys[id+':'+i]);assert.equal(new Set(c.case.o).size,3);assert.ok(c.case.explain.length>40&&c.case.written&&c.case.model);assert.ok(!sceneQs.has(c.case.q));sceneQs.add(c.case.q);caseCount++;assert.equal(c.pdfPage,c.start+5);assert.ok(c.end+5<=b.pages);assert.ok(c.ids.length>=3);assert.equal(c.ids.length,new Set(c.ids).size);for(let p=c.start+5;p<=c.end+5;p++){assert.ok(!seen.has(p));seen.add(p);assert.equal(b.pagesInfo[p-1].chapter,i);assert.ok(b.pagesInfo[p-1].matched.every(x=>c.ids.includes(x)));assert.ok(b.pagesInfo[p-1].matched.length||b.pagesInfo[p-1].review,'page with neither OCR nor manual guidance');mapped++;if(b.pagesInfo[p-1].matched.length)matched++}});
 b.pagesInfo.forEach((p,i)=>{if(!seen.has(i+1))assert.ok(['front','glossary','other'].includes(p.kind))});
}
assert.equal(mapped,1603);assert.equal(matched,1465);assert.equal(Object.values(books).flatMap(b=>b.pagesInfo).filter(p=>p.review).length,158);assert.equal(caseCount,137);assert.equal(Object.keys(caseKeys).length,137);
assert.equal(books['ssc-bgs'].pagesInfo[49].chapter,3);assert.equal(books['ssc-bgs'].toc[3].tocStart,46);
console.log('PASS data: 11 real source records, 137 TOC chapters, 1673 indexed pages, 1603 lesson pages, 1465 OCR term matches, 104 independently keyed concepts, 581 existing chapter links; 137 unique chapter case MCQ/written, 158 page reviews, all lesson pages now have support');
const index=fs.readFileSync('index.html');
for(const n of ['social-book-study-data','social-book-study-ui'])assert.ok(index.toString().includes('<script id="ea-'+n+'">\n'+fs.readFileSync('assets/'+n+'.js','utf8')+'</script>'),'standalone inline asset matches '+n);
const server=http.createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;if(p==='/'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(index)}const file=pathmod.resolve(p.slice(1));if(!file.startsWith(process.cwd()+pathmod.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end()}const mime={'.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript'};res.setHeader('Content-Type',mime[pathmod.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res)}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const live=process.env.EA_STUDY_LIVE==='1',url=live?'https://shohojhub.com/modules/examarena-bd':'http://127.0.0.1:'+server.address().port+'/?path=academic';
const browser=await chromium.launch({args:['--no-sandbox','--disable-http2'],...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}}:{})});
const widths=process.env.EA_STUDY_WIDTHS?.split(',').map(Number)??(live?[390,1440]:[320,360,390,412,768,1440]);
try{
 for(const width of widths){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768,reducedMotion:'reduce',ignoreHTTPSErrors:live}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  if(!live)await page.route('https://drive.google.com/file/d/**/preview',r=>r.fulfill({contentType:'text/html',body:'<h1>External viewer fixture</h1>'}));
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});if(live)await page.locator('a[href*="academic"]').first().click({timeout:30000});
  const root=live?page.frameLocator('iframe[src*="examarena-bd"]'):page,path=root.locator('#eaLearningPath');await path.waitFor({state:'visible',timeout:30000});
  async function click(id){
   const el=path.locator('[data-ealp="'+id+'"]').first();await el.waitFor({state:'visible'});await el.evaluate(n=>n.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
   for(let i=0;i<25;i++){const a=await el.boundingBox();await page.waitForTimeout(35);const b=await el.boundingBox();const hit=await el.evaluate(e=>{const r=e.getBoundingClientRect(),n=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!n&&e.contains(n)&&!e.disabled});if(a&&b&&hit&&Math.abs(a.x-b.x)<2&&Math.abs(a.y-b.y)<2){await page.mouse.click(b.x+b.width/2,b.y+b.height/2);return}}throw Error('Unable to click '+id);
  }
  const topic=async t=>{const id=(await path.locator('[data-ealp^="topic:"]').evaluateAll(xs=>xs.map(e=>[e.dataset.ealp,e.childNodes[0]?.textContent.trim()]))).find(x=>x[1]===t)?.[0];assert.ok(id,t);await click(id);await click('original-book:'+t)};
  const tab=async t=>await path.locator('[data-book-tab="'+t+'"]').first().click();
  const act=async a=>await path.locator('#eaStudyPage [data-study-action="'+a+'"]').first().click();
  const num=path.locator('#eaStudyPageNum'),chapter=path.locator('#eaStudyChapter');
  async function complete(bankIndex,b){
   await act('quiz:'+bankIndex);
   const seen=new Set(),chapter=b.toc[bankIndex],total=chapter.ids.length+1,bookKey=Object.keys(books).find(k=>books[k]===b);
   for(let i=0;i<total;i++){
    const text=await path.locator('.ea-study-question').innerText(),id=text===chapter.case.q?'chapter-case':Object.keys(concepts).find(k=>concepts[k].q===text);
    assert.ok(id==='chapter-case'||chapter.ids.includes(id),id);assert.ok(!seen.has(id));seen.add(id);
    if(i===0){await act('answer');assert.match(await path.locator('#eaStudyStatus').innerText(),/উত্তর বেছে/)}
    const answer=id==='chapter-case'?caseKeys[bookKey+':'+bankIndex]:keys[id],label=path.locator('.ea-study-options label').filter({hasText:answer});assert.equal(await label.count(),1);
    await label.click();await act('answer');
   }
   assert.equal(seen.size,total);assert.ok(seen.has('chapter-case'));assert.match(await path.locator('.ea-study-score').innerText(),new RegExp(total.toLocaleString('bn-BD')+' / '+total.toLocaleString('bn-BD')));
   assert.equal(await path.locator('.ea-study-paper .ea-study-concept').count(),total*2);assert.ok((await path.locator('.ea-study-paper').innerText()).includes(chapter.case.written));

  }
  await click('course:grade-10');await topic('বাংলাদেশ ও বিশ্বপরিচয়');await tab('study');
  assert.equal(await num.inputValue(),'6');await chapter.selectOption('3');assert.equal(await num.inputValue(),'50');assert.match(await path.locator('#eaStudyPage h3').innerText(),/ভূপ্রকৃতি ও জলবায়ু/);
  await act('read');assert.match(await path.locator('#eaStudySourceTarget').innerText(),/৫০/);
  if(live){await root.frameLocator('#ealpOfficialBook').getByText(/Page 1 of 206/).first().waitFor({timeout:45000})}
  await tab('study');await act('next');assert.equal(await num.inputValue(),'51');assert.equal(await path.locator('[data-study-reviewed]').count(),1);assert.match(await path.locator('[data-study-reviewed]').innerText(),/পলি/);
  await num.fill('17');await num.dispatchEvent('change');assert.equal(await path.locator('[data-study-reviewed]').count(),1);assert.match(await path.locator('[data-study-reviewed]').innerText(),/মাতৃভাষা/);assert.equal(await path.locator('.ea-study-review').count(),0);await num.fill('51');await num.dispatchEvent('change');await act('notes');assert.equal(await path.locator('#eaBookNotePage').inputValue(),'51');await path.locator('#eaBookNoteText').fill('নিজস্ব পৃষ্ঠা ৫১ নোট');await path.locator('#eaBookSaveNote').click();
  await tab('study');await act('mark');assert.match(await path.locator('.ea-study-progress').innerText(),/১\/২০০/);await act('mark');assert.match(await path.locator('.ea-study-progress').innerText(),/০\/২০০/);await act('mark');
  await complete(3,books['ssc-bgs']);
  await tab('guide');assert.equal(await path.locator('.ea-original-chapter').count(),15);const details=path.locator('.ea-original-chapter').nth(3);await details.locator('summary').first().click();assert.match(await details.locator('[data-study-chapter-result]').innerText(),new RegExp((books['ssc-bgs'].toc[3].ids.length+1).toLocaleString('bn-BD')+' / '+(books['ssc-bgs'].toc[3].ids.length+1).toLocaleString('bn-BD')));
  await tab('study');await path.locator('#eaStudyPage [data-study-action="page:50"]').click();assert.equal(await num.inputValue(),'50');
  // Navigate away and back: page progress, result and notes remain separate.
  await click('backtopic');await click('original-book:বাংলাদেশ ও বিশ্বপরিচয়');await tab('study');assert.equal(await num.inputValue(),'50');assert.match(await path.locator('.ea-study-progress').innerText(),/১\/২০০/);
  await act('next');await act('notes');assert.equal(await path.locator('#eaBookNoteText').inputValue(),'নিজস্ব পৃষ্ঠা ৫১ নোট');
  await tab('study');assert.ok(await root.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  if(width===390){fs.mkdirSync('test-artifacts',{recursive:true});await page.screenshot({path:'test-artifacts/social-book-study-'+(live?'live':'local')+'-390.png'})}
  await click('backtopic');await click('backcourse');await click('menu:academic');await click('course:grade-3');await topic('বাংলাদেশ ও বিশ্বপরিচয়');await tab('guide');assert.equal(await path.locator('.ea-original-chapter').count(),12);
  await tab('study');assert.equal(await num.inputValue(),'6');assert.match(await path.locator('.ea-study-progress').innerText(),/০\/১১১/);await complete(0,books['3']);
  assert.deepEqual(errors,[]);console.log('PASS',live?'LIVE':'local',width,'SSC page #50 corrected, source jump hint, per-page note and progress persistence, shuffled full score, class3 independent chapter bank, no overflow');await context.close();
 }
}finally{await browser.close();server.close()}
