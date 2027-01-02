import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync('assets/social-book-study-data.js','utf8'),ctx);
const data=ctx.window.EABookStudyData;
const conceptKeys=JSON.parse(fs.readFileSync('tests/social-book-concept-keys.json','utf8'));
const caseKeys=JSON.parse(fs.readFileSync('tests/social-book-case-keys.json','utf8'));
const browser=await chromium.launch({args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.setContent('<main id="book"></main>');
 await page.addScriptTag({path:'assets/social-book-study-data.js'});
 await page.addScriptTag({path:'assets/social-book-study-ui.js'});
 const report=await page.evaluate(({conceptKeys,caseKeys})=>{
  const E=window.EABookStudy; const books=E.data.books,host=document.querySelector('#book');
  const ok=(condition,info)=>{if(!condition)throw new Error(info)};
  let chapters=0,mcq=0,reviewed=0,lesson=0,wrong=0;
  for(const [key,b] of Object.entries(books)){
   const c=document.createElement('section');
   host.replaceChildren(c);
   c.innerHTML='<div id="eaStudyPage"></div><section id="guide">'+E.guideMarkup(key)+'</section>';
   const record={last:6},persisted=[];
   E.mount({container:c,key,record,persist:()=>{persisted.push(JSON.parse(JSON.stringify(record)));return true},selectTab:()=>{},readPage:()=>{},notePage:()=>{}});
   const press=a=>{const el=c.querySelector('#eaStudyPage [data-study-action="'+a+'"]')||c.querySelector('[data-study-action="'+a+'"]');ok(el,'button absent '+key+' '+a);el.click()};
   const setPage=n=>{const el=c.querySelector('#eaStudyPageNum');el.value=String(n);el.dispatchEvent(new Event('change',{bubbles:true}))};
   for(let p=0;p<b.pagesInfo.length;p++){
    if(!Number.isInteger(b.pagesInfo[p].chapter))continue;
    setPage(p+1);lesson++;
    ok(c.querySelector('#eaStudyPage h3')?.textContent===b.toc[b.pagesInfo[p].chapter].title,'page '+key+':'+p);
    const direct=c.querySelector('[data-study-reviewed]');
    ok(Boolean(direct)===Boolean(b.pagesInfo[p].review),'review '+key+':'+p);
    if(direct){reviewed++;ok(direct.textContent.includes(b.pagesInfo[p].review.q),'missing reviewed question '+key+':'+p)}
   }
   for(let i=0;i<b.toc.length;i++){
    const chapter=b.toc[i],bank=[...chapter.ids.map(id=>({q:E.data.concepts[id].q,key:conceptKeys[id]})),{q:chapter.case.q,key:caseKeys[key+':'+i]}];
    setPage(chapter.pdfPage);
    ok(c.querySelector('#eaStudyPage .ea-study-case')?.textContent.includes(chapter.case.written),'chapter written missing '+key+':'+i);
    press('quiz:'+i);
    const observed=new Set();
    let target=bank.length;
    for(let n=0;n<bank.length;n++){
     const q=c.querySelector('.ea-study-question')?.textContent;
     const item=bank.find(e=>e.q===q);ok(item&&!observed.has(q),'question mismatch '+key+':'+i);observed.add(q);
     const options=[...c.querySelectorAll('.ea-study-options label')];
     const correct=options.filter(l=>l.querySelector('span').textContent===item.key);
     ok(correct.length===1,'ambiguous rendered key '+key+':'+i);
     // Wrong answer in one chapter of every book; test score separation and persistence.
     const deliberatelyWrong=i===0&&q===chapter.case.q;
     const pick=deliberatelyWrong?options.find(l=>l!==correct[0]):correct[0];
     if(deliberatelyWrong){target--;wrong++}
     pick.querySelector('input').click();press('answer');mcq++;
    }
    ok(observed.size===bank.length,'missing questions '+key+':'+i);
    ok(record.results[i].total===bank.length&&record.results[i].correct===target,'score '+key+':'+i);
    ok(persisted.at(-1).results[i].correct===target,'persistence '+key+':'+i);
    ok(c.querySelector('#eaStudyPage .ea-study-paper').textContent.includes(chapter.case.written),'writing model missing '+key+':'+i);
    ok(c.querySelectorAll('#eaStudyPage .ea-study-concept').length===bank.length*2,'incomplete result feedback '+key+':'+i);
    press('page:'+chapter.pdfPage);chapters++;
   }
  }
  return {chapters,mcq,reviewed,lesson,wrong};
 },{conceptKeys,caseKeys});
 assert.deepEqual(report,{chapters:137,mcq:718,reviewed:158,lesson:1603,wrong:11});
 console.log('PASS all chapters & source page paths:',JSON.stringify(report));
}finally{await browser.close()}
