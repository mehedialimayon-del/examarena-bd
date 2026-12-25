"use strict";
const {chromium}=require("playwright");
const fs=require("node:fs");
const http=require("node:http");
const path=require("node:path");
(async()=>{
 const server=http.createServer((req,res)=>{if(req.url==="/assets/examarena-logo.svg"){res.writeHead(200,{"Content-Type":"image/svg+xml"});res.end(fs.readFileSync(path.resolve("assets/examarena-logo.svg")));return}if(req.url!=="/"&&req.url!=="/index.html"){res.writeHead(404);res.end();return}res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(fs.readFileSync(path.resolve("index.html")))});
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 let browser;
 let page;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH||undefined});
  page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.goto("http://127.0.0.1:"+server.address().port+"/");
  if(!(await page.locator("#portalHub").isVisible()))throw Error("Category hub hidden on initial homepage");
  const brandLogo=page.locator(".logo-mark img");
  if(await brandLogo.getAttribute("src")!=="assets/examarena-logo.svg")throw Error("Supplied brand logo missing from fixed header");
  if(!(await brandLogo.evaluate(img=>img.complete&&img.naturalWidth>0)))throw Error("Brand logo failed to load");
  const hubButtonBg=await page.locator("#portalHub .portal-grid button").first().evaluate(el=>getComputedStyle(el).backgroundImage);
  if(!hubButtonBg.includes("gradient"))throw Error("Premium category card background missing");

  if(await page.locator("#academy").isVisible())throw Error("Academy leaked into initial homepage");
  for(const key of ["government","bank","private","defense","academic","english"]){
   await page.locator(`[data-career="${key}"]`).click();
   if(!(await page.locator("#careerHub").isVisible()))throw Error("Career sector not visible: "+key);
   if(await page.locator("#academy").isVisible())throw Error("Academy leaked into sector: "+key);
   if((await page.locator("#careerList article").count())<3)throw Error("Sector has no subcategories: "+key);
   await page.locator('a[href="#home"]').first().click();
  }
  await page.locator('[data-admission-direct]').click();
  if(!(await page.locator("#academy").isVisible()))throw Error("Admission category not visible");
  if(await page.locator("#academyAdmission").getAttribute("aria-pressed")!=="true")throw Error("Admission tab not selected");
  await page.locator('a[href="#home"]').first().click();
  for(const [target,heading] of [["cadetCoaching","ক্যাডেট কলেজ ভর্তি কোচিং"],["kidsCoaching","শিশুদের ক্রিয়েটিভ কোচিং"],["membershipGuide","ফ্রি শেখা ও ভবিষ্যৎ সাবস্ক্রিপশন"]]){
   await page.locator(`[data-portal="${target}"]`).click();
   if(!(await page.locator("#"+target).isVisible()))throw Error("Learning section hidden: "+target);
   if(!(await page.locator("#"+target).innerText()).includes(heading))throw Error("Section heading missing: "+target);
   await page.locator('a[href="#home"]').first().click();
  }
  await page.locator("#homeBCS").click();
  if(!(await page.locator("#bcsRoadmap").isVisible()))throw Error("Home BCS did not open BCS course directly");
  await page.locator("#bcsBatch").selectOption("prelim");
  await page.locator("#bcsStudyMinutes").selectOption("60");
  await page.locator("#bcsDaysLeft").fill("2");
  await page.locator("#bcsReadiness").selectOption("beginner");
  if(!(await page.locator("#bcsDailyPlan").innerText()).includes("শেষ মুহূর্তের"))throw Error("Two-day BCS revision strategy missing");
  if(!(await page.locator("#bcsFeasibility").innerText()).includes("নতুন অধ্যায়ের সূচি নয়"))throw Error("Two-day syllabus feasibility warning missing");
  if(await page.locator("#bcsWeekPreview article").count()!==2)throw Error("Two-day preview should have two entries");
  await page.locator("#bcsSavePlan").click();
  if(!(await page.locator("#bcsPlanStatus").innerText()).includes("সংরক্ষিত"))throw Error("BCS study plan was not saved");

  if(await page.locator("#academyAdmission").isVisible())throw Error("Admission shown after opening BCS from home");
  await page.reload();
  if(!(await page.locator("#bcsRoadmap").isVisible()))throw Error("BCS course lost on refresh");
  if(await page.locator("#bcsBatch").inputValue()!=="prelim")throw Error("BCS batch lost on refresh");
  if(await page.locator("#bcsStudyMinutes").inputValue()!=="60")throw Error("BCS daily study time lost on refresh");
  if(await page.locator("#bcsDaysLeft").inputValue()!=="2")throw Error("BCS exam countdown lost on refresh");
  await page.locator("#bcsDaysLeft").fill("1");
  if(!(await page.locator("#bcsDailyPlan").innerText()).includes("প্রবেশপত্র"))throw Error("One-day exam checklist missing");
  await page.locator("#bcsDaysLeft").fill("365");
  if(!(await page.locator("#bcsDailyPlan").innerText()).includes("মোট সম্ভাব্য সময়"))throw Error("Long-term BCS time budget missing");
  if(await page.locator("#bcsWeekPreview article").count()!==7)throw Error("Seven-day preview missing");
  await page.locator("#bcsWeekNext").click();
  if(!(await page.locator("#bcsWeekRange").innerText()).includes("৮–১৪"))throw Error("BCS next-week navigation failed");
  await page.locator("#bcsWeekPrev").click();
  if(!(await page.locator("#bcsWeekRange").innerText()).includes("১–৭"))throw Error("BCS previous-week navigation failed");

  const beforeBCS=await page.locator("#bcsCompletedCount").innerText();
  const beforeRemaining=await page.locator("#bcsFeasibility").innerText();
  await page.locator("#bcsWeekPreview article input[type=checkbox]").first().check();
  if(await page.locator("#bcsCompletedCount").innerText()===beforeBCS)throw Error("BCS chapter completion did not update");
  if(await page.locator("#bcsFeasibility").innerText()===beforeRemaining)throw Error("BCS remaining syllabus estimate did not recalculate");
  await page.reload();
  if(!(await page.locator("#bcsCompletedCount").innerText()).includes("1/"))throw Error("BCS chapter completion did not persist after refresh");

  if(!(await page.locator("#bcsFeasibility").innerText()).includes("প্রাথমিক অধ্যায়"))throw Error("BCS chapter estimate missing");
  await page.locator("#bcsDaysLeft").fill("-1");
  if(await page.locator("#bcsWeekPreview article").count()!==0)throw Error("Invalid days retained stale preview");
  await page.locator("#bcsDaysLeft").fill("365");


  if(await page.locator("#academyAdmission").isVisible())throw Error("Admission shown after BCS refresh");
  await page.locator('a[href="#home"]').first().click();
  if(!(await page.locator("#portalHub").isVisible()))throw Error("Home hub missing after BCS direct route");
  await page.locator('[data-portal="academy"]').click();
  if(!(await page.locator("#academy").isVisible()))throw Error("Academy screen not visible");
  // Verify isolated sections and return navigation before entering a course.
  if(await page.locator("#studyAbroad").isVisible())throw Error("Unrelated study-abroad section visible in Academy");
  await page.locator("#portalBack").click();
  if(!(await page.locator("#portalHub").isVisible()))throw Error("Category hub did not return");
  if(await page.locator("#academy").isVisible())throw Error("Academy leaked into homepage after Back");
  await page.locator('[data-portal="academy"]').click();
  await page.reload();
  if(!(await page.locator("#academy").isVisible()))throw Error("Focused Academy screen was lost on refresh");
  if(await page.locator("#portalHub").isVisible())throw Error("Category hub unexpectedly visible after focused refresh");
  await page.locator("#academyJobs").click();
  await page.locator("#academyCourses button").first().click();
  if(!(await page.locator("#bcsRoadmap").isVisible()))throw Error("BCS-specific pathway missing");
  if(await page.locator("#officialSyllabus").isVisible())throw Error("Prelim syllabus leaked into BCS rules stage");
  await page.locator('[data-bcs-stage="written"]').click();
  if(!(await page.locator("#bcsRoadmap").getAttribute("data-stage")==="written"))throw Error("Written stage did not activate");
  if(await page.locator("#officialSyllabus").isVisible())throw Error("Prelim syllabus leaked into written stage");
  await page.locator('[data-bcs-stage="viva"]').click();
  if(!(await page.locator('[data-bcs-stage="viva"]').getAttribute("aria-pressed")==="true"))throw Error("Viva stage not selected");
  await page.locator('[data-bcs-stage="prelim"]').click();
  if(!(await page.locator("#officialSyllabus").isVisible()))throw Error("Prelim syllabus missing when prelim selected");
  await page.locator("#bcsSubjectFilter").selectOption("ইংরেজি ভাষা ও সাহিত্য");
  if(!(await page.locator("#bcsChapterCount").innerText()).includes("১টি বিষয়"))throw Error("BCS subject filter failed");
  await page.locator("#bcsChapterList .bcs-chapter-row button").first().click();
  if(!(await page.locator("#bcsChapterPreview").isVisible()))throw Error("BCS chapter preview failed");
  if(!(await page.locator("#bcsPreviewTitle").innerText()).includes("Parts of Speech"))throw Error("BCS chapter preview selected wrong chapter");
  await page.locator("#bcsPreviewClose").click();
  await page.locator("#bcsSubjectFilter").selectOption("all");

  if(await page.locator("#academyAdmission").isVisible())throw Error("Admission tab still visible inside BCS course");
  for(const [stage,heading] of [["rules","পরীক্ষা ও বিধিমালা"],["prelim","প্রিলিমিনারি"],["written","লিখিত"],["viva","ভাইভা"]]){await page.locator(`[data-bcs-stage="${stage}"]`).click();if(!(await page.locator("#bcsRoadmap .bcs-stage-grid article:visible").innerText()).includes(heading))throw Error("BCS stage missing: "+heading)}
  await page.locator('[data-bcs-stage="prelim"]').click();

  await page.locator("#courseSave").click();
  if(!(await page.locator("#courseSaved").innerText()).includes("সংরক্ষিত"))throw Error("Goal save failed");
  await page.locator("#bcsChapterList details").first().locator("summary").click();
  await page.locator("#bcsChapterList button").click();
  if(!(await page.locator("#bcsLesson").isVisible()))throw Error("Nested BCS lesson is hidden by category navigation");
  await page.locator('input[name="bcsMemoryAnswer"][value="adjective"]').check();
  await page.locator("#bcsMemoryCheck").click();
  if(!(await page.locator("#bcsMemoryFeedback").innerText()).includes("সঠিক"))throw Error("Memory mini challenge feedback failed");

  if(!(await page.locator("#bcsLesson").innerText()).includes("পাঠ প্রস্তুতকারক"))throw Error("Textbook attribution missing");
  await page.locator("#bcsLessonQuiz").click();
  if(await page.locator("#quiz").evaluate(el=>el.classList.contains("hidden")))throw Error("Quiz did not open");
  await page.locator('.mobile-nav a[href="#home"]').click();
  await page.locator("#eaDecisionCancel").click();
  if(!(await page.locator("#quiz").isVisible()))throw Error("Cancelled Home navigation interrupted active quiz");
  await page.locator('.mobile-nav a[href="#academy"]').click();
  await page.locator("#eaDecisionCancel").click();
  if(!(await page.locator("#quiz").isVisible()))throw Error("Cancelled Academy navigation interrupted active quiz");
  await page.locator("#portalBack").click();
  await page.locator("#eaDecisionCancel").click();
  if(!(await page.locator("#quiz").isVisible()))throw Error("Cancelled Back navigation interrupted active quiz");
  if(!(await page.locator("#progress").innerText()).includes("1 / 15"))throw Error("Cancelled navigation reset question progress");
  for(let i=0;i<15;i++){
   if(i===14){await page.locator("#skip").click();continue}
   await page.locator("#options button").first().click();
   await page.locator("#next").click();
  }
  if(await page.locator("#result").evaluate(el=>el.classList.contains("hidden")))throw Error("Result not shown");
  if(await page.locator("#chapterProgress").evaluate(el=>el.classList.contains("hidden")))throw Error("Chapter progress not shown");
  if(await page.locator("#chapterAssessment").evaluate(el=>el.classList.contains("hidden")))throw Error("Full chapter assessment not shown");
  if(!(await page.locator("#chapterAssessment").innerText()).includes("অফিসিয়াল পাস নম্বর নয়"))throw Error("Unofficial assessment disclaimer missing");
  // Revisit only missed answers; a partial retry must not be a full-chapter assessment.
  const missedCount=await page.locator('#review [data-outcome]:not([data-outcome="correct"])').count();
  if(missedCount<1)throw Error("Skipped question was not marked for retry");
  if(missedCount>0){
   await page.locator("#retryMistakes").click();
   if(!(await page.locator("#quiz").isVisible()))throw Error("Mistake retry did not open");
   for(let n=0;n<missedCount;n++){
    await page.locator("#options button").first().click();
    await page.locator("#next").click();
   }
   if(!(await page.locator("#result").isVisible()))throw Error("Mistake retry result missing");
   if(await page.locator("#chapterAssessment").isVisible())throw Error("Partial retry incorrectly marked as full chapter");
   if(await page.locator("#chapterProgress").isVisible())throw Error("Partial retry incorrectly saved as full chapter progress");
  }
  await page.locator("#portalBack").click();
  if(!(await page.locator("#bcsLesson").isVisible()))throw Error("Back from result did not restore BCS lesson");
  if(await page.locator("#result").isVisible())throw Error("Result remains visible after returning to lesson");
  await page.locator('a[href="#home"]').last().click();
  if(!(await page.locator("#dashboardLatest").innerText()).includes("15"))throw Error("Dashboard did not update");
  await page.reload();
  if(!(await page.locator("#dashboardGoal").innerText()).includes("BCS"))throw Error("Goal not persistent");
  if(!(await page.locator("#dashboardLatest").innerText()).includes("15"))throw Error("Chapter score not persistent");
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("examarena_chapter_progress_v1")||"[]"));
  if(saved.length!==1||saved[0].chapterId!=="bcs-bangla-grammar-01"||saved[0].total!==15)throw Error("Full chapter history missing or partial retry was persisted");
  if(!Number.isInteger(saved[0].score)||saved[0].score<0||saved[0].score>15)throw Error("Invalid saved chapter score");
  // Switching to an unrelated course must not show BCS chapter scores.
  await page.locator('.mobile-nav a[href="#academy"]').click();
  if(!(await page.locator("#academy").isVisible()))throw Error("Academy navigation from results failed");
  await page.locator("#academyAdmission").click();
  await page.locator("#academyCourses button").first().click();
  await page.locator("#courseSave").click();
  if(!(await page.locator("#dashboardLatest").innerText()).includes("এই নির্বাচিত কোর্সে"))throw Error("BCS score leaked into admission dashboard");
  await page.reload();
  if(!(await page.locator("#dashboardGoal").innerText()).includes("মেডিকেল ভর্তি"))throw Error("Admission goal not persistent");
  if(errors.length)throw Error("Browser errors: "+errors.join(" | "));
  console.log("PASS: mobile academy → course → save → chapter → quiz → result → dashboard → reload");
 }catch(error){
  if(page){
   try{const output=path.resolve("test-artifacts");fs.mkdirSync(output,{recursive:true});await page.screenshot({path:path.join(output,"mobile-failure.png"),fullPage:true,timeout:10000});fs.writeFileSync(path.join(output,"mobile-failure.txt"),String(error.stack||error)+"\\nURL: "+page.url()+"\\n");console.error("Browser failure screenshot and details saved in test-artifacts/")}catch(captureError){console.error("Could not capture failure:",captureError.message)}
  }
  throw error;
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(err=>{console.error(err);process.exitCode=1});
