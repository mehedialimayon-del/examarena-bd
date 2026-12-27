import {chromium} from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const origin=http.createServer((req,res)=>{
 if(req.url?.includes('examarena-logo.svg')){res.setHeader('Content-Type','image/svg+xml');return res.end(fs.readFileSync('assets/examarena-logo.svg'))}
 if(req.url?.includes('examarena-home.png')){res.setHeader('Content-Type','image/png');return res.end(fs.readFileSync('examarena-home.png'))}
 res.setHeader('Content-Type','text/html');res.end(fs.readFileSync('index.html'));
}).listen(0,'127.0.0.1');
await new Promise(r=>origin.once('listening',r));
const url='http://127.0.0.1:'+origin.address().port;
const shell=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end('<meta name="viewport" content="width=device-width"><style>body{margin:0}iframe{width:100%;height:83dvh;border:0}</style><iframe sandbox="allow-scripts allow-same-origin allow-forms" src="'+url+'"></iframe>')}).listen(0,'localhost');
await new Promise(r=>shell.once('listening',r));
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 for(const width of [320,360,390,412,768,1440]){
  const ctx=await browser.newContext({viewport:{width,height:844},isMobile:width<768,hasTouch:width<768});
  const page=await ctx.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:'+shell.address().port);
  const f=page.frameLocator('iframe'),path=f.locator('#eaLearningPath');
  const category=async k=>{const btn=f.locator('[data-ehr="'+k+'"]:visible,[data-ea-category="'+k+'"]:visible').first();await btn.click();await path.waitFor({state:'visible'})};
  const click=async id=>{await path.locator('[data-ealp="'+id+'"]').click()};
  const home=async()=>{await f.locator('.mobile-nav a[href="#home"]:visible,a[href="#home"]:visible').last().click();await path.waitFor({state:'hidden'})};
  const noOverflow=async()=>assert.equal(await f.locator('body').evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await category('jobs');await noOverflow();
  await click('menu:banks');assert.equal(await path.locator('#ealpDirectory [data-find]').count(),63);await noOverflow();
  await path.locator('#ealpSearch').fill('Sonali');assert.equal(await path.locator('#ealpDirectory [data-find]:visible').count(),1);
  await click('course:bank-sonali-bank');assert.equal(await path.locator('h2').innerText(),'Sonali Bank');
  await click('days:7');await click('saveplan');assert.equal(await path.locator('[data-ealp-day]').count(),7);
  await path.locator('[data-ealp-day="1"]').click();assert.match(await path.locator('.ealp-stats').innerText(),/১\/৭/);
  await click('topic:1');await click('startquiz');await click('answer:1');await click('nextq');await click('answer:0');await click('nextq');assert.match(await path.locator('h3').innerText(),/২ \/ ২/);
  await click('backcourse');assert.match(await path.locator('.ealp-stats').innerText(),/১০০%/);if(width===390){await click('mock');await click('answer:1');await click('nextq');await click('quitquiz');assert.match(await path.innerText(),/প্রাথমিক মিনি মক/);await click('mock');for(let i=0;i<10;i++){await click('answer:0');await click('nextq');}assert.match(await path.locator('h2').innerText(),/ফলাফল/);await click('backcourse');assert.match(await path.innerText(),/সর্বশেষ:/);}
  await click('stage:1');assert.match(await path.locator('.ealp-stats').innerText(),/০\/৩০/);
  await home();await category('academic');assert.equal(await path.locator('[data-ealp^="course:grade-"]').count(),12);await click('course:grade-1');await click('topic:2');assert.match(await path.innerText(),/যোগ ও বিয়োগ/);
  await click('backcourse');await home();await category('admission');assert.equal(await path.locator('#ealpDirectory [data-find]').count(),61);await path.locator('#ealpSearch').fill('বাংলাদেশ কৃষি বিশ্ববিদ্যালয়');assert.equal(await path.locator('#ealpDirectory [data-find]:visible').count(),1);await click('course:uni-2');assert.match(await path.innerText(),/সমন্বিত ১০০ MCQ/);await noOverflow();await home();
  await category('language');assert.equal(await path.locator('[data-ealp^="course:"]').count(),13);await click('course:ielts-ac');if(width===390){const bd=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const now=new Date(bd+'T00:00:00Z');now.setUTCDate(now.getUTCDate()+7);await path.locator('#ealpDate').fill(now.toISOString().slice(0,10));assert.equal(await path.locator('#ealpDays').inputValue(),'7');await click('saveplan');assert.equal(await path.locator('[data-ealp-day]').count(),7);}await click('days:30');await click('saveplan');await click('nextplan');assert.equal(await path.locator('[data-ealp-day="8"]').count(),1);assert.match(await path.innerText(),/প্রস্তাবিত পূর্ণ কোর্স মূল্য/);
  await home();await category('jobs');await click('menu:banks');await click('course:bank-sonali-bank');assert.match(await path.locator('.ealp-stats').innerText(),/১\/৭/);assert.match(await path.locator('.ealp-stats').innerText(),/১০০%/);
  await page.reload();await category('jobs');await click('menu:banks');await click('course:bank-sonali-bank');assert.match(await path.locator('.ealp-stats').innerText(),/১\/৭/);assert.match(await path.locator('.ealp-stats').innerText(),/১০০%/);
  assert.equal(errors.length,0,errors.join(' | '));console.log('PASS full learning path',width);await ctx.close();
 }
}finally{await browser.close();origin.close();shell.close()}
