import {chromium} from 'playwright';import http from 'node:http';import fs from 'node:fs';import assert from 'node:assert/strict';
const a=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(fs.readFileSync('index.html'))}).listen(0,'127.0.0.1');
await new Promise(resolve=>a.once('listening',resolve));
const site='http://127.0.0.1:'+a.address().port;
const shell=http.createServer((req,res)=>{res.setHeader("Content-Type","text/html");res.end('<meta name="viewport" content="width=device-width"><style>body{margin:0}</style><iframe style="width:100vw;height:90vh;border:0" sandbox="allow-scripts allow-same-origin allow-forms" src="'+site+'"></iframe>')}).listen(0,'localhost');
await new Promise(resolve=>shell.once('listening',resolve));
const embed='http://localhost:'+shell.address().port;
const b=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH||undefined,args:['--no-sandbox']});
for (const width of [390,320,768]){
 const c=await b.newContext({viewport:{width,height:844},ignoreHTTPSErrors:true});const p=await c.newPage();let dialogs=0;p.on('dialog',async d=>{dialogs++;await d.dismiss()});p.on('pageerror',e=>console.log('error',e.message));
 await p.goto(embed,{waitUntil:'domcontentloaded'});const f=p.frameLocator('iframe');
 const mockButton=f.locator('[data-ehr-open="mockArea"]:visible,[data-ea-open="mockArea"]:visible,[data-portal="mockArea"]:visible,a[href="#mockArea"]:visible').first();await mockButton.click();await f.locator('#mock').click();await f.locator('#options button').first().click();assert.equal(await f.locator('#next').isEnabled(),true);
 await f.locator('#quit').click();await f.locator('#eaDecision').waitFor({state:'visible'});await f.locator('#eaDecisionCancel').click();assert.equal(await f.locator('#quiz').isVisible(),true);assert.equal(await f.locator('#next').isEnabled(),true);
 await f.locator('#portalBack').click();await f.locator('#eaDecisionCancel').click();assert.equal(await f.locator('#quiz').isVisible(),true);
 await f.locator('#quit').click();await f.locator('#eaDecisionConfirm').click();await f.locator('#mock').waitFor({state:'visible'});assert.equal(await f.locator('#quiz').isVisible(),false);
 await f.locator('#mock').click();for(let i=0;i<10;i++){await f.locator('#options button').first().click();await f.locator('#next').click()}
 await f.locator('#result').waitFor({state:'visible'});assert.match(await f.locator('#score').innerText(),/\/10/);
 await f.locator('#portalBack').click();await f.locator('#mock').waitFor({state:'visible'});assert.equal(await f.locator('#quiz').isVisible(),false);assert.equal(await f.locator('#result').isVisible(),false);
 await f.locator('[data-ehr-open="historyArea"]:visible,[data-ea-open="historyArea"]:visible,[data-portal="historyArea"]:visible,a[href="#historyArea"]:visible').first().click();
 await f.locator('#history').getByText(/ফ্রি মক টেস্ট/).waitFor();await f.locator('#export').click();await f.locator('#eaDecision').waitFor({state:'visible'});assert.match(await f.locator('#eaDecisionCsv').inputValue(),/"Date","Exam","Score","Total","Percentage"/);await f.locator('#eaDecisionConfirm').click();
 await f.locator('#clear').click();await f.locator('#eaDecisionCancel').click();assert.match(await f.locator('#history').innerText(),/ফ্রি মক টেস্ট/);
 await p.reload();const g=p.frameLocator('iframe');await g.locator('[data-ehr-open="historyArea"]:visible,[data-ea-open="historyArea"]:visible,[data-portal="historyArea"]:visible,a[href="#historyArea"]:visible').first().click();await g.locator('#history').getByText(/ফ্রি মক টেস্ট/).waitFor();await g.locator('#clear').click();await g.locator('#eaDecisionConfirm').click();await g.locator('#history').getByText(/এখনো কোনো ফলাফল নেই/).waitFor();assert.equal(dialogs,0);console.log('PASS embedded',width);await c.close();
}
const c=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true});const p=await c.newPage();await p.goto(site);await p.locator('[data-ehr-open="mockArea"]:visible,[data-ea-open="mockArea"]:visible,[data-portal="mockArea"]:visible,a[href="#mockArea"]:visible').first().click();await p.locator('#mock').click();for(let i=0;i<10;i++){await p.locator('#options button').first().click();await p.locator('#next').click()}await p.locator('[data-ehr-open="historyArea"]:visible,[data-ea-open="historyArea"]:visible,[data-portal="historyArea"]:visible,a[href="#historyArea"]:visible').first().click();const dl=p.waitForEvent('download');await p.locator('#export').click();const download=await dl;assert.equal(download.suggestedFilename(),'examarena-results.csv');console.log('PASS standalone download');await b.close();a.close();shell.close();
