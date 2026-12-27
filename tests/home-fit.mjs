import {chromium} from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const origin=http.createServer((req,res)=>{
  if(req.url?.includes('examarena-logo.svg')){res.setHeader('Content-Type','image/svg+xml');return res.end(fs.readFileSync('assets/examarena-logo.svg'));}
  if(req.url?.includes('examarena-home.png')){res.setHeader('Content-Type','image/png');return res.end(fs.readFileSync('examarena-home.png'));}
  res.setHeader('Content-Type','text/html');res.end(fs.readFileSync('index.html'));
}).listen(0,'127.0.0.1');
await new Promise(resolve=>origin.once('listening',resolve));
const source='http://127.0.0.1:'+origin.address().port;
const shell=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end('<meta name="viewport" content="width=device-width"><style>body{margin:0}iframe{display:block;width:100vw;height:82.18dvh;border:0}</style><iframe sandbox="allow-scripts allow-same-origin allow-forms" src="'+source+'"></iframe>')}).listen(0,'localhost');
await new Promise(resolve=>shell.once('listening',resolve));
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try {
 for(const width of [320,360,390,412,768,1440]){
  const ctx=await browser.newContext({viewport:{width,height:844},hasTouch:width<768,isMobile:width<768});
  const page=await ctx.newPage();await page.goto('http://localhost:'+shell.address().port);
  const f=page.frameLocator('iframe');await f.locator('body').waitFor();
  await f.locator('body').evaluate(async()=>{await document.fonts.ready});
  const geometry=await f.locator('body').evaluate(()=>{
    const c=document.querySelector('#eaHomeRescue .ehr-hero-copy'),p=c?.querySelector('p'),strip=document.querySelector('#eaHomeRescue .ehr-five');
    return {hasOverflow:document.documentElement.scrollWidth>innerWidth+1,heroVisible:!!c?.getBoundingClientRect().width,
      textBottom:p?.getBoundingClientRect().bottom,stripTop:strip?.getBoundingClientRect().top,cut:p&&p.scrollHeight>p.clientHeight+1};
  });
  assert.equal(geometry.hasOverflow,false,'horizontal overflow: '+width);
  if(width<768){assert.equal(geometry.heroVisible,true);assert.equal(geometry.cut,false);assert.ok(geometry.textBottom<=geometry.stripTop)}
  if(width===390){
   const home=async()=>{await f.locator('.mobile-nav a[href="#home"]').click();await f.locator('#eaHomeRescue').waitFor({state:'visible'});assert.equal(await f.locator('body').evaluate(()=>window.eaCurrentPortal()),null)};
   for(const key of ['jobs','private','admission','language','academic','madrasa','technical','defense','career','other']){
    await f.locator('#eaHomeRescue [data-ehr="'+key+'"]').click();
    const expected=['jobs','private','admission','language','academic','defense','career'].includes(key)?'eaLearningPath':'eaCategoryPage';
    assert.equal(await f.locator('body').evaluate(()=>window.eaCurrentPortal()),expected);
    assert.equal(await f.locator('#'+expected).isVisible(),true);
    await home();
   }
   for(const btn of await f.locator('#eaHomeRescue [data-ehr-open]').all()){
    const target=await btn.getAttribute('data-ehr-open');await btn.click();assert.equal(await f.locator('#'+target).isVisible(),true);await home();
   }
   await f.locator('[data-ea-utility="search"]').click();await f.locator('#eaGlobalSearch').fill('BCS');
   assert.ok((await f.locator('#eaSearchResults button').count())>=1);await f.locator('.ea-utility-close').click();
   await f.locator('[data-ea-utility="notifications"]').click();assert.equal(await f.locator('#eaReminderPlan').isVisible(),true);assert.equal(await f.locator('#eaDailyReminder').count(),0);await f.locator('#eaReminderPlan').click();assert.ok(await f.locator('#eaLearningPath').isVisible());await home();
   await f.locator('.mobile-nav a[href="#academy"]').click();assert.equal(await f.locator('#academy').isVisible(),true);await home();
   await f.locator('.mobile-nav a[href="#myDashboard"]').click();assert.equal(await f.locator('#myDashboard').isVisible(),true);await home();
   console.log('PASS 10 category buttons, 8 feature buttons, search, reminder panel, academy, profile and home return');
  }
  await ctx.close();console.log('PASS responsive home',width);
 }
}finally{await browser.close();origin.close();shell.close();}
