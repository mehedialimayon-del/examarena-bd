/* Original supplementary learning aids. No source PDF text is shipped.
   Page associations are derived from verified TOC and OCR term signals; never
   claim they are independently reviewed sentence-level explanations. */
(() => {
  'use strict';
  const d=window.EABookStudyData;
  if(!d)return;
  const bn=n=>Number(n).toLocaleString('bn-BD',{useGrouping:false});
  const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const info=s=>'<p class="ea-study-info">'+esc(s)+'</p>';
  const btn=(a,t,more='')=>'<button type="button" data-study-action="'+esc(a)+'" '+more+'>'+esc(t)+'</button>';
  const clamp=(v,n)=>Math.max(1,Math.min(n,Math.floor(Number(v)||1)));
  const summary=b=>({chapters:b.toc.length,lesson:b.pagesInfo.filter(p=>Number.isInteger(p.chapter)).length,matched:b.pagesInfo.filter(p=>p.matched?.length).length,reviewed:b.pagesInfo.filter(p=>p.review).length,covered:b.pagesInfo.filter(p=>Number.isInteger(p.chapter)&&(p.review||p.matched?.length)).length,cases:b.toc.filter(c=>c.case).length,concepts:new Set(b.toc.flatMap(c=>c.ids)).size});
  const questionsFor=c=>[...c.ids.map(id=>({id,...d.concepts[id]})),...(c.case?[{id:'chapter-case',...c.case}]:[])];
  const countFor=c=>questionsFor(c).length;
  function casePreview(c){
    if(!c.case)return '';
    return '<details class="ea-study-all ea-study-case"><summary>অধ্যায়ের আলাদা প্রয়োগমূলক পাঠ ও লিখিত অনুশীলন</summary><article class="ea-study-concept"><h4>কেন ও কীভাবে?</h4><p>'+esc(c.case.explain)+'</p><h4>নিজে লিখে দেখো</h4><p>'+esc(c.case.written)+'</p><details><summary>মডেল উত্তর</summary><p>'+esc(c.case.model)+'</p></details></article></details>';
  }
  const activities={
    front:'বইয়ের নাম, শ্রেণি, সংস্করণ ও সূচি দেখে সঠিক বই নিশ্চিত করো।',
    glossary:'অপরিচিত শব্দ খুঁজে নিজের ভাষায় অর্থ ও একটি নতুন উদাহরণ লিখো।',
    other:'এটি নির্ধারিত অধ্যায়ের পাঠসীমার বাইরে। মূল পৃষ্ঠা দেখে প্রচ্ছদ, ফাঁকা বা পরিশিষ্ট কিনা যাচাই করো।',
    exercise:'আগে মূল বইয়ের এই পৃষ্ঠার অনুশীলন নিজে করো। তারপর নিচে একই অধ্যায়ের মৌলিক প্রশ্নে নিজের ধারণা যাচাই করো।',
    visual:'মূল পৃষ্ঠার ছবি, ছক বা মানচিত্র থাকলে প্রথমে কী দেখছ তা বলো, তারপর কেন/কীভাবে প্রশ্নের যুক্তি দাও।',
    reading:'এক অনুচ্ছেদ করে মূল পৃষ্ঠা পড়ো। বই না দেখে কেন্দ্রীয় ধারণা, একটি কারণ ও নিজের একটি উদাহরণ বলো।'
  };
  function conceptCard(id,{question=true}={}) {
    const c=d.concepts[id]; if(!c)return '';
    return '<article class="ea-study-concept" data-study-concept="'+esc(id)+'"><h4>'+esc(c.title)+'</h4><p>'+esc(c.explain)+'</p>'+
      (question?'<details><summary>নিজে লিখে দেখো · সমাধান</summary><p>'+esc(c.written)+'</p><details><summary>মডেল উত্তর দেখুন</summary><p>'+esc(c.model)+'</p></details></details>':'')+'</article>';
  }
  function guideMarkup(k){
    const b=d.books[k];if(!b)return '';
    const n=summary(b);
    return info(b.edition+' · '+bn(n.chapters)+'টি আসল অধ্যায় · '+bn(n.concepts)+'টি আলাদা সহায়ক ধারণা · '+bn(n.cases)+'টি অধ্যায়ের নিজস্ব প্রয়োগ · '+bn(n.covered)+'/'+bn(n.lesson)+' পৃষ্ঠায় সহায়ক ধারণা/ব্যাখ্যা; এর মধ্যে '+bn(n.reviewed)+'টি সরাসরি পৃষ্ঠা দেখে লেখা। মূল বইয়ের সম্পূর্ণ পাঠের বদলে নয়।')+
       b.toc.map((c,i)=>'<details class="ealp-box ea-original-chapter"><summary>'+bn(i+1)+'. '+esc(c.title)+' · মুদ্রিত '+bn(c.start)+'–'+bn(c.end)+'</summary>'+info('PDF পৃষ্ঠা '+bn(c.pdfPage)+' থেকে। '+(c.tocStart?'সূচিতে '+bn(c.tocStart)+'; আসল অধ্যায় শুরুর পৃষ্ঠা '+bn(c.start)+' দেখে সংশোধিত।':''))+
       '<div class="ea-study-pair">'+btn('page:'+c.pdfPage,'পৃষ্ঠা ধরে পড়ুন')+btn('quiz:'+i,'অধ্যায় প্রশ্নব্যাংক · '+bn(countFor(c))+' MCQ + '+bn(countFor(c))+' লিখিত')+'</div>'+
       '<div class="ea-study-chapter-result" data-study-chapter-result="'+i+'"></div>'+c.ids.map(id=>conceptCard(id)).join('')+casePreview(c)+'</details>').join('');
  }
  function mount({container,key,record,persist,selectTab,readPage,notePage}){
    const b=d.books[key];if(!b)return;
    const host=container.querySelector('#eaStudyPage'); if(!host)return;
    const n=summary(b), state=record;
    state.read??={};state.results??={};
    let page=clamp(state.last||6,b.pages),mode='page',quiz=null;
    const setStatus=msg=>{const el=host.querySelector('#eaStudyStatus,#eaStudyReadStatus');if(el)el.textContent=msg;};
    const progress=()=>Object.keys(state.read).filter(p=>state.read[p]===true&&Number.isInteger(b.pagesInfo[Number(p)-1]?.chapter)).length;
    const changePage=v=>{
      page=clamp(v,b.pages);mode='page';quiz=null;state.last=page;persist();
      render();selectTab('study');
    };
    const chapterSelect=(selected)=>'<label for="eaStudyChapter">মূল বইয়ের অধ্যায়</label><select id="eaStudyChapter"><option value="">অধ্যায় নির্বাচন করুন</option>'+b.toc.map((c,i)=>'<option value="'+i+'" '+(selected===i?'selected':'')+'>'+bn(i+1)+'. '+esc(c.title)+'</option>').join('')+'</select>';
    function render(){
      const p=b.pagesInfo[page-1], ch=b.toc[p.chapter], checked=state.read[page]===true, exact=(p.matched||[]).length>0;
      updateChapterResults();
      if(mode==='quiz'&&quiz){renderQuiz();return;}
      const title=ch?ch.title:({front:'প্রচ্ছদ ও প্রারম্ভিক পৃষ্ঠা',glossary:'শব্দভাণ্ডার',other:'অধ্যায়ের বাইরের পৃষ্ঠা'}[p.kind]||'মূল বই');
      host.innerHTML='<div class="ea-study-controls"><div class="ea-study-kicker">২০২৬ মূল বই · পৃষ্ঠা ধরে প্রস্তুতি</div><div class="ea-study-progress" role="status">'+bn(progress())+'/'+bn(n.lesson)+' পাঠপৃষ্ঠা নিজে সম্পন্ন করেছেন</div><div class="ea-study-kicker">পৃষ্ঠা সহায়ক '+bn(n.covered)+'/'+bn(n.lesson)+' · সরাসরি যাচাই '+bn(n.reviewed)+'/'+bn(n.lesson)+' · অধ্যায়ের প্রয়োগ '+bn(n.cases)+'/'+bn(n.chapters)+'</div><progress max="'+n.lesson+'" value="'+progress()+'" aria-label="নিজস্ব পাঠের অগ্রগতি"></progress>'+chapterSelect(p.chapter)+'<div class="ea-study-nav">'+btn('prev','← আগের','aria-label="আগের PDF পৃষ্ঠা" '+(page===1?'disabled':''))+'<label for="eaStudyPageNum">PDF পৃষ্ঠা<input type="number" id="eaStudyPageNum" min="1" max="'+b.pages+'" value="'+page+'" inputmode="numeric"></label>'+btn('next','পরের →','aria-label="পরের PDF পৃষ্ঠা" '+(page===b.pages?'disabled':''))+'</div></div>'+
       '<div class="ea-study-paper"><div class="ea-study-kicker">PDF '+bn(page)+' / '+bn(b.pages)+(ch?' · মুদ্রিত পৃষ্ঠা '+bn(page-5):'')+'</div><h3>'+esc(title)+'</h3>'+
       '<div class="ea-study-pair">'+btn('read','মূল পৃষ্ঠা দেখুন')+btn('notes','এই পৃষ্ঠার নোট')+'</div>'+
       info(activities[p.kind]||activities.reading)+
       (p.review?'<article class="ea-study-concept" data-study-reviewed="true"><div class="ea-study-kicker" style="color:#81540e">সরাসরি মূল পৃষ্ঠা মিলিয়ে লেখা সহায়ক ব্যাখ্যা</div><p>'+esc(p.review.explain)+'</p><h4>নতুন প্রয়োগ প্রশ্ন</h4><p>'+esc(p.review.q)+'</p><details><summary>মডেল উত্তর</summary><p>'+esc(p.review.answer)+'</p></details></article>':'')+

       (ch?(exact?'<div class="ea-study-badge">পৃষ্ঠার OCR শব্দ-সংকেতের ভিত্তিতে সম্ভাব্য প্রাসঙ্গিক ধারণা · বই দেখে মিলিয়ে নিন</div>'+p.matched.map(id=>conceptCard(id)).join(''):p.review?'':'<div class="ea-study-badge ea-study-review">এই পৃষ্ঠার নির্দিষ্ট বিষয় স্বতন্ত্রভাবে নিশ্চিত নয়'+(p.lowText?' · ছবি/পাঠ-সংকেত সীমিত':'')+'। অধ্যায়ের সহায়ক ধারণাগুলো থেকে নির্বাচন করুন।</div>')+
       '<details class="ea-study-all"><summary>এই অধ্যায়ের সব '+bn(ch.ids.length)+' ধারণা ও লিখিত অনুশীলন</summary>'+ch.ids.filter(id=>!p.matched?.includes(id)).map(id=>conceptCard(id)).join('')+'</details>'+casePreview(ch)+
       '<div class="ea-study-pair">'+btn('mark',checked?'পড়া সম্পন্ন ✓ (বাতিল করুন)':'নিজে পড়ে বুঝেছি','aria-pressed="'+checked+'"')+btn('quiz:'+p.chapter,'অধ্যায় পরীক্ষা · '+bn(countFor(ch))+' MCQ')+'</div>':'')+
       '<p role="status" id="eaStudyReadStatus"></p>'+info('পৃষ্ঠার ধারণা-পথনির্দেশ একটি সহায়ক অধ্যয়ন ব্যবস্থা; এটি বইয়ের প্রতিটি বাক্যের যাচাইকৃত ব্যাখ্যা নয়।')+'</div>';
    }
    function updateChapterResults(){
      container.querySelectorAll('[data-study-chapter-result]').forEach(el=>{
        const r=state.results[el.dataset.studyChapterResult];el.textContent=r?'সর্বশেষ অধ্যায় MCQ: '+bn(r.correct)+' / '+bn(r.total)+(r.total!==countFor(b.toc[Number(el.dataset.studyChapterResult)])?' · নতুন প্রশ্ন যোগ হয়েছে, আবার পরীক্ষা দিন।':''):'অধ্যায়ের পরীক্ষা এখনও দেওয়া হয়নি।';
      });
    }
    function begin(i){
      const c=b.toc[i];if(!c)return;
      mode='quiz';
      // Shuffle questions and choices on every new attempt without changing the canonical key.
      const shuffled=a=>{const copy=a.slice();for(let k=copy.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[copy[k],copy[j]]=[copy[j],copy[k]];}return copy};
      quiz={i,pos:0,questions:shuffled(questionsFor(c)).map(q=>{const order=shuffled(q.o.map((_,j)=>j));return {q,opts:order.map(x=>q.o[x]),key:order.indexOf(q.a)}}),answers:[],done:false};
      render();selectTab('study');
    }
    function renderQuiz(){
      const c=b.toc[quiz.i],total=quiz.questions.length;
      if(quiz.done){
        const correct=quiz.answers.filter((a,i)=>a===quiz.questions[i].key).length;
        host.innerHTML='<div class="ea-study-paper"><h3>'+esc(c.title)+'</h3><div class="ea-study-score">MCQ ফলাফল: '+bn(correct)+' / '+bn(total)+'</div>'+
        info('উত্তরগুলো মিলিয়ে দেখুন; ভুল হলে ওই ধারণা আবার পড়ুন। লিখিত অনুশীলন নিজে মূল্যায়ন করুন।')+
        quiz.questions.map((v,j)=>{const x=v.q;return '<article class="ea-study-concept"><h4>'+bn(j+1)+'. '+esc(x.q)+'</h4><p class="'+(quiz.answers[j]===v.key?'ea-study-ok':'ea-study-bad')+'">আপনার উত্তর: '+esc(v.opts[quiz.answers[j]])+'</p><p>সঠিক উত্তর: '+esc(v.opts[v.key])+'</p><p>'+esc(x.explain)+'</p></article>'}).join('')+
        '<h3>'+bn(countFor(c))+'টি লিখিত প্রয়োগ-প্রশ্ন</h3>'+questionsFor(c).map((x,i)=>{return '<article class="ea-study-concept"><h4>'+bn(i+1)+'. '+esc(x.written)+'</h4><details><summary>মডেল উত্তর</summary><p>'+esc(x.model)+'</p></details></article>'}).join('')+
        '<div class="ea-study-pair">'+btn('quiz:'+quiz.i,'আবার পরীক্ষা')+btn('page:'+c.pdfPage,'মূল অধ্যায়ে ফিরুন')+'</div></div>';
        return;
      }
      const q=quiz.questions[quiz.pos],x=q.q;
      host.innerHTML='<div class="ea-study-paper"><div class="ea-study-kicker">অধ্যায় অনুশীলন · '+bn(quiz.pos+1)+' / '+bn(total)+(x.id==='chapter-case'?' · নতুন প্রয়োগমূলক প্রশ্ন':'')+'</div><h3>'+esc(c.title)+'</h3><p class="ea-study-question">'+esc(x.q)+'</p><fieldset class="ea-study-options"><legend>একটি উত্তর বেছে নিন</legend>'+q.opts.map((v,i)=>'<label><input type="radio" name="ea-study-choice" value="'+i+'"> <span>'+esc(v)+'</span></label>').join('')+'</fieldset><div class="ea-study-pair">'+btn('quiz-cancel','পড়ায় ফিরুন')+btn('answer',quiz.pos===total-1?'জমা দিন':'পরের প্রশ্ন')+'</div><p role="status" id="eaStudyStatus"></p></div>';
    }
    container.addEventListener('change',e=>{
      if(e.target.id==='eaStudyPageNum')changePage(e.target.value);
      else if(e.target.id==='eaStudyChapter'&&e.target.value!=='')changePage(b.toc[Number(e.target.value)].pdfPage);
    });
    container.addEventListener('click',e=>{
      const action=e.target.closest('[data-study-action]')?.dataset.studyAction;
      if(!action)return;
      if(action==='prev'||action==='next')changePage(page+(action==='prev'?-1:1));
      else if(action.startsWith('page:'))changePage(action.split(':')[1]);
      else if(action==='read')readPage(page);
      else if(action==='notes')notePage(page);
      else if(action==='mark'){
        if(!Number.isInteger(b.pagesInfo[page-1]?.chapter))return;
        if(state.read[page])delete state.read[page];else state.read[page]=true;
        const ok=persist();render();setStatus(ok?'পাঠের অগ্রগতি ডিভাইসে সংরক্ষিত।':'ডিভাইসে তথ্য সংরক্ষণ হয়নি।');
      }else if(action.startsWith('quiz:'))begin(Number(action.split(':')[1]));
      else if(action==='quiz-cancel'){mode='page';quiz=null;render();}
      else if(action==='answer'&&mode==='quiz'&&quiz&&!quiz.done){
        const pick=host.querySelector('input[name="ea-study-choice"]:checked');
        if(!pick){setStatus('একটি উত্তর বেছে নিন।');return}
        quiz.answers.push(Number(pick.value));quiz.pos++;
        if(quiz.pos>=quiz.questions.length){
          quiz.done=true;state.results[quiz.i]={correct:quiz.answers.filter((a,i)=>a===quiz.questions[i].key).length,total:quiz.questions.length};persist();
        }
        render();
      }
    });
    render();
  }
  window.EABookStudy={data:d,summary,guideMarkup,mount,questionsFor};
})();
