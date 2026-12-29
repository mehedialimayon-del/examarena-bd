import {chromium} from 'playwright';
import http from 'node:http';import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
const {banglaBooks,englishBooks}=vm.runInNewContext(html.slice(html.indexOf('const Q=(question'),html.indexOf('function seniorBook(c,t)'))+'\n({banglaBooks,englishBooks})');
const {languageGradeSources,languageAuditGaps,languagePrimaryPages,sscLanguageMarks}=vm.runInNewContext(html.slice(html.indexOf('const languageAuditSources='),html.indexOf('function languageAuditPanel'))+'\n({languageGradeSources,languageAuditGaps,languagePrimaryPages,sscLanguageMarks})');
assert.equal(Object.keys(languageGradeSources).length,12);
assert.equal(languageAuditGaps.বাংলা.length,12);assert.equal(languageAuditGaps.English.length,12);
assert.deepEqual(Array.from(languagePrimaryPages.বাংলা),[13,27,43,61,79]);assert.deepEqual(Array.from(languagePrimaryPages.English),[115,127,139,157,179]);
for(const rows of Object.values(sscLanguageMarks)){assert.equal(rows.length,2);for(const row of rows){const n=row[1].replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d)).match(/\d+/g).map(Number);assert.equal(n.reduce((a,b)=>a+b),100);}}
assert.match(sscLanguageMarks.বাংলা[1][2],/অনুবাদের বরাদ্দ প্রতিবেদনে/);
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const live=process.env.EA_AUDIT_LIVE==='1',url=live?'https://shohojhub.com/modules/examarena-bd':'http://127.0.0.1:'+server.address().port+'/?path=academic';
const browser=await chromium.launch({args:['--no-sandbox'],...(live&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1'}}:{})});
try{
 for(const width of (live?[390,1440]:[320,360,390,412,768,1440])){
 const ctx=await browser.newContext({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768,ignoreHTTPSErrors:live});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 if(live)await page.locator('a[href*="academic"]').first().click({timeout:30000});
 const root=live?page.frameLocator('iframe[src*="examarena-bd"]'):page;
 const path=root.locator('#eaLearningPath');await path.waitFor({state:'visible',timeout:30000});
 const click=async id=>path.locator('[data-ealp="'+id+'"]').first().click();
 let count=0;
 for(const g of (width===390?Array.from({length:12},(_,i)=>i+1):[1,8,10,12])){
  await click('course:grade-'+g);
  for(const [t,books,action] of [['বাংলা',banglaBooks,'bangla'],['English',englishBooks,'english']]){
   await path.locator('[data-ealp^="topic:"]').filter({hasText:t}).first().click();
   const audit=path.locator('#ealpLanguageAudit');assert.equal(await audit.getAttribute('data-grade'),String(g));assert.equal(await audit.getAttribute('data-subject'),t);assert.equal(await audit.getAttribute('data-status'),'partial');
   await audit.locator('summary').first().click();
   const body=await audit.innerText();assert.ok(body.includes(languageGradeSources[g][1]));assert.ok(body.includes(languageAuditGaps[t][g-1]));
   for(const chapter of books[g])assert.ok(body.includes(chapter.title));
   assert.equal(await audit.locator('li').count(),6);
   assert.ok(await audit.locator('summary').count()>=2);await audit.locator('.ealp-source summary').first().click();assert.equal(await audit.locator('.ealp-source code').first().innerText(),languageGradeSources[g][0]);assert.match(body,/আংশিক যাচাই/);
   if(g===1)assert.match(body,/পরিমার্জিত ২০২৫/);
   if(g===10&&t==='বাংলা')assert.match(body,/অনুবাদের বরাদ্দ প্রতিবেদনে/);
   if(g===10&&t==='English')assert.match(body,/Reading 70 · Writing 30/);
   if(g>=11)assert.match(body,/নতুন.*সংস্করণ নিশ্চিত/);
   assert.ok(await audit.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
   assert.equal(await path.locator('[data-ealp^="chapter:"]').count(),6);
   await click('chapter:0');assert.ok((await path.locator('.ealp-reader').innerText()).includes(books[g][0].title));await click('backtopic');await click(action+'-mock');assert.ok(await path.locator('#ealpTimer').isVisible());await click('quitquiz');await click('backcourse');
   count++;
  }
  await click('menu:academic');
 }
 if(live){await page.locator('.ea-shell-exit').click();assert.ok(await page.locator('a[href*="academic"]').first().isVisible());}assert.deepEqual(errors,[]);console.log('PASS '+(live?'LIVE':'local')+' '+width+'px '+count+' grade/subject reviews + lesson/mock navigation');await ctx.close();
 }
}finally{await browser.close();server.close()}
