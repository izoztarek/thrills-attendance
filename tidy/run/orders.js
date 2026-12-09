/* Thrills - طلب نواقص الأيس كريم: الفرع بيطلب، المصنع بيجهّز ويبعت، الفرع يأكد الاستلام.
   بيشتغل فوق app.js (بياخد منه window.__T). الصفحات: #order (الفرع) و #factory (المصنع). */
(function(){
'use strict';
const T=()=>window.__T;
const DEFAULT_FLAVORS=['فانيليا','شوكولاتة','فراولة','مانجو','كوكيز','بيستاشيو','كراميل','لوتس','نوتيلا','ليمون','كوكونت','أوريو'];
const ST={new:['جديد','warn'],prep:['بيتجهز','warn'],sent:['اتبعت','ok'],done:['اتسلّم',''],cancelled:['اتلغى','bad']};
const SIZE={big:'كبير',mini:'ميني'};
const O={cfg:null,orders:[],loaded:false,subbed:false,first:true,
  cart:{},extra:[],cat:null,who:null,last:Date.now(),q:'',by:'',note:'',urgent:false,busy:false,
  ftab:'open',draft:null,ac:null,flash:null,sure:null};


const ICE='آيس كريم';
const DEFAULT_CATS=()=>[{id:T().uid('c'),name:ICE,items:DEFAULT_FLAVORS.map(n=>({id:T().uid('f'),name:n,opts:['كبير','ميني']}))},{id:T().uid('c'),name:'خامات المحل',items:[{n:'مناديل'},{n:'أكياس زبالة',o:['مطبخ','صالة']},{n:'كاسات'},{n:'معالق'},{n:'أغطية'}].map(x=>({id:T().uid('f'),name:x.n,opts:x.o||[]}))}];
/* الأقسام: لو المدير لسه ماعملش أقسام، قايمة الأطعمة القديمة بتبقى قسم "آيس كريم" */
const BIGMINI=['كبير','ميني'];
/* كل صنف ليه "خيارات" اختيارية (كبير/ميني، مطبخ/صالة...) بيحددها المدير. من غير خيارات = كمية واحدة */
const normItem=(f,legacySz)=>({id:f.id,name:f.name,opts:Array.isArray(f.opts)?f.opts.filter(Boolean):(legacySz?BIGMINI:[])});
function cats(){
  const c=O.cfg;
  if(c&&Array.isArray(c.cats)&&c.cats.length)return c.cats.filter(x=>x&&x.name&&Array.isArray(x.items)&&x.items.length).map(x=>Object.assign({},x,{items:x.items.map(f=>normItem(f,x.sz))}));
  const fl=((c&&c.flavors)||[]).filter(f=>f&&f.name);
  return fl.length?[{id:'ice',name:ICE,items:fl.map(f=>normItem(f,true))}]:[];
}
function curCat(){return cats().find(c=>c.id===O.cat)||null}
const optsOf=f=>f.opts&&f.opts.length?f.opts:['one'];
const lblOf=s=>SIZE[s]||(s==='one'?'':s);
const pillOf=s=>{const x=ST[s]||['؟',''];return '<span class="pill '+x[1]+'">'+x[0]+'</span>'};
const itemTxt=i=>(i.c&&i.c!==ICE?'['+i.c+'] ':'')+i.n+(lblOf(i.s)?' — '+lblOf(i.s):'')+' ×'+i.q;
function aggOf(list){
  const agg={};
  list.forEach(o=>(o.items||[]).forEach(i=>{const c=i.c||ICE,k=c+'|'+i.f;const a=agg[k]||(agg[k]={n:i.n,c,p:{}});const l=lblOf(i.s)||'الكمية';a.p[l]=(a.p[l]||0)+i.q}));
  const tot=a=>Object.keys(a.p).reduce((x,k)=>x+a.p[k],0);
  return Object.keys(agg).map(k=>agg[k]).sort((a,b)=>(a.c===ICE?0:1)-(b.c===ICE?0:1)||a.c.localeCompare(b.c,'ar')||tot(b)-tot(a));
}
function aggRowHTML(a){
  const {esc}=T();
  return '<div class="fr"><b>'+(a.c!==ICE?'<small class="pill">'+esc(a.c)+'</small> ':'')+esc(a.n)+'</b><span>'+Object.keys(a.p).map(l=>esc(l)+' <b>'+a.p[l]+'</b>').join(' · ')+'</span></div>';
}
function agoTxt(ms){const m=Math.max(0,Math.round((Date.now()-ms)/60000));if(m<1)return 'دلوقتي';if(m<60)return 'من '+m+' د';const h=Math.floor(m/60);return 'من '+h+' س'+(m%60?' '+(m%60)+' د':'')}
function startOfToday(){const d=new Date();d.setHours(0,0,0,0);return d.getTime()}
function keyOf(f,s){return f+'|'+s}
function resetWho(){O.who=null;O.by='';O.cat=null;O.q='';O.cart={};O.extra=[];O.note='';O.urgent=false}
function cartItems(){
  const out=[];
  cats().forEach(c=>c.items.forEach(f=>optsOf(f).forEach(s=>{const q=O.cart[keyOf(f.id,s)]||0;if(q>0)out.push({f:f.id,n:f.name,s,q,c:c.name})})));
  O.extra.forEach(x=>out.push({f:'x:'+x.n,n:x.n,s:'one',q:x.q,c:'أخرى'}));
  return out;
}

/* ---------- sound / alerts ---------- */
function unlock(){try{if(!O.ac){const C=window.AudioContext||window.webkitAudioContext;if(C)O.ac=new C()}if(O.ac&&O.ac.state==='suspended')O.ac.resume()}catch(e){}}
function beep(){
  try{unlock();const c=O.ac;if(c)[0,.28,.56].forEach(d=>{const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=880;g.gain.value=.25;o.connect(g);g.connect(c.destination);o.start(c.currentTime+d);o.stop(c.currentTime+d+.16)})}catch(e){}
  try{if(navigator.vibrate)navigator.vibrate([200,100,200])}catch(e){}
}
function flashTitle(msg){
  if(O.flash)return;const base=document.title;let on=false;
  O.flash=setInterval(()=>{document.title=(on=!on)?msg:base},900);
  const stop=()=>{clearInterval(O.flash);O.flash=null;document.title=base;document.removeEventListener('pointerdown',stop,true);document.removeEventListener('visibilitychange',vis)};
  const vis=()=>{if(!document.hidden)stop()};
  document.addEventListener('pointerdown',stop,true);document.addEventListener('visibilitychange',vis);
}

/* ---------- data ---------- */
function mapOrders(q){return q.docs.map(d=>{const x=d.data();return Object.assign({id:d.id},x,{at:x.ts&&x.ts.toMillis?x.ts.toMillis():Date.now(),pending:d.metadata.hasPendingWrites})})}
function sub(){
  const {S}=T();if(O.subbed||!S.db)return;O.subbed=true;
  S.db.doc('config/orders').onSnapshot(s=>{O.cfg=s.exists?s.data():null;O.cfgOk=true;refresh()},()=>{O.cfgOk=true;refresh()});
  S.db.collection('orders').orderBy('ts','desc').limit(150).onSnapshot(q=>{
    if(!O.first){
      q.docChanges().forEach(ch=>{
        if(ch.doc.metadata.hasPendingWrites)return;const d=ch.doc.data();
        if(S.view==='factory'&&ch.type==='added'&&d.status==='new'){beep();flashTitle('🍦 طلب جديد!');T().toast('طلب جديد من '+(d.branchName||''))}
        if(S.view==='order'&&ch.type==='modified'&&d.branch===S.branch&&d.status==='sent'){beep();T().toast('طلبك اتبعت من المصنع 🚚')}
      });
    }
    O.first=false;O.orders=mapOrders(q);O.loaded=true;refresh();
  },()=>{O.loaded=true;refresh()});
}
function refresh(){
  const t=T();if(!t)return;const {S,$,adminBody}=t;
  if(S.view==='order'||S.view==='factory')render();
  else if(S.view==='admin'&&$('#abody')){if(S.tab==='orders')adminBody();else if(S.tab==='oset'&&!O.draft)adminBody()}
}
function push(msg,o){
  o=o||{};const tp=O.cfg&&O.cfg.factoryTopic;if(!tp)return;
  const click=location.origin+location.pathname+'#factory';
  try{fetch('https://ntfy.sh/',{method:'POST',body:JSON.stringify({topic:tp,title:o.title||'Tidy - المصنع',message:msg,priority:o.priority||4,tags:[o.tag||'ice_cream'],click})}).catch(()=>{})}catch(e){}
}

/* ---------- branch screen ---------- */
function view(){
  const {S}=T();sub();
  return S.view==='factory'?factoryHTML():orderHTML();
}
function render(){const {S,setApp}=T();setApp(view());if(S.view==='order'){fillFlavors();cartBar()}}
function homeBtn(){return '<button class="linkbtn" data-oa="home">الشاشة الرئيسية</button>'}
function orderHTML(){
  const {S,esc,head,brName}=T();
  const brs=S.cfg.branches||[];
  const h=head(false,'طلب نواقص للمصنع');
  if(!brs.some(b=>b.id===S.branch)){
    return h+'<main class="panel"><div class="sec"><h3>إنت في أنهي فرع؟</h3><div class="chips">'+brs.map(b=>'<button class="chip" data-act="chip" data-b="'+esc(b.id)+'" aria-pressed="false">'+esc(b.name)+'</button>').join('')+'</div></div></main><div class="foot"><span></span>'+homeBtn()+'</div>';
  }
  const cs=cats();
  const bar='<div class="bar"><span class="pill ok" style="font-size:.95rem">الفرع: '+esc(brName(S.branch))+'</span><button class="linkbtn" data-act="chip" data-b="all">تغيير الفرع</button></div>';
  const foot='<div class="foot"><span></span>'+homeBtn()+'</div>';
  if(!cs.length)return h+bar+'<main class="panel"><div class="empty">المدير لسه ما ضافش الأقسام والأصناف. من لوحة المدير ← الطلبات ← الأقسام.</div></main>'+foot;
  const who=O.who&&S.staff.find(s=>s.id===O.who);
  if(!who){
    O.who=null;O.by='';
    const list=S.staff.filter(s=>s.active!==false&&s.branch===S.branch).sort((x,y)=>x.name.localeCompare(y.name,'ar'));
    return h+bar+'<main class="panel"><section class="sec"><h3>مين بيطلب؟</h3><div class="muted" style="font-size:.9rem">اختار اسمك وبعدين اكتب رقمك السري.</div>'+
      (list.length?'<div class="grid" style="grid-template-columns:1fr 1fr">'+list.map(s=>'<button class="tile" data-oa="owho" data-id="'+esc(s.id)+'"><span class="av">'+esc(Array.from(s.name)[0]||'؟')+'</span><span class="tname">'+esc(s.name)+'</span></button>').join('')+'</div>':'<div class="empty">مفيش موظفين على الفرع ده.</div>')+'</section>'+
      '<section class="sec"><h3>طلبات الفرع (آخر يوم ونص)</h3><div id="o-mine">'+mineHTML()+'</div></section></main>'+foot;
  }
  O.by=who.name;
  const cur=O.cat==='__x'?'__x':(curCat()?O.cat:null);
  let mid;
  if(!cur){
    const cnt=c=>c.items.reduce((a,f)=>a+optsOf(f).reduce((b,s)=>b+(O.cart[keyOf(f.id,s)]||0),0),0);
    mid='<section class="sec"><h3>عايز تطلب من أنهي قسم؟</h3><div class="grid" style="grid-template-columns:1fr 1fr">'+
      cs.map(c=>'<button class="tile" data-oa="ocat" data-c="'+esc(c.id)+'"><span class="tname">'+esc(c.name)+'</span><small>'+c.items.length+' صنف'+(cnt(c)?' · اخترت '+cnt(c):'')+'</small></button>').join('')+
      '<button class="tile" data-oa="ocat" data-c="__x"><span class="tname">أخرى</span><small>'+(O.extra.length?'اخترت '+O.extra.length:'حاجة مش في القايمة')+'</small></button></div></section>';
  }else if(cur==='__x'){
    mid='<section class="sec"><div class="line"><button class="btn sm" data-oa="oback">← الأقسام</button><h3 style="margin:0">أخرى: حاجة مش في القايمة</h3></div><div class="line"><label class="f">اسم الحاجة<input id="x-n" class="inp" maxlength="60" autocomplete="off" placeholder="مثلاً: شنط ديلفري"></label><label class="f" style="max-width:96px">الكمية<input id="x-q" class="inp num" type="number" inputmode="numeric" min="1" max="99" value="1"></label><button class="btn" data-oa="xadd">أضف</button></div><div id="o-extra">'+extraHTML()+'</div></section>';
  }else{
    mid='<section class="sec"><div class="line"><button class="btn sm" data-oa="oback">← الأقسام</button><h3 style="margin:0">'+esc(curCat().name)+'</h3></div><input id="o-q" class="inp" type="search" autocomplete="off" placeholder="دوّر في القسم" value="'+esc(O.q)+'"><div class="muted" style="font-size:.88rem">دوس + على الكمية المطلوبة من كل صنف</div><div class="fls" id="o-fl"></div></section>';
  }
  const body='<div class="bar"><span class="pill">الطالب: '+esc(who.name)+'</span><button class="linkbtn" data-oa="owho-reset">مش أنا</button></div>'+mid+
    '<section class="sec"><label class="f" style="flex-direction:row;align-items:center;gap:10px"><input id="o-urg" type="checkbox"'+(O.urgent?' checked':'')+' style="width:22px;height:22px"> مستعجل (ناقص خالص ومحتاجينه النهارده)</label>'+
    '<label class="f">ملاحظة للمصنع (اختياري)<textarea id="o-note" class="inp" style="min-height:70px" maxlength="250" placeholder="مثلاً: محتاجينه قبل الساعة 6">'+esc(O.note)+'</textarea></label></section>'+
    '<div class="cartbar" id="cartbar"></div>';
  return h+bar+'<main class="panel">'+body+'<section class="sec"><h3>طلبات الفرع (آخر يوم ونص)</h3><div id="o-mine">'+mineHTML()+'</div></section></main>'+foot;
}
function extraHTML(){
  const {esc}=T();
  return O.extra.map((x,i)=>'<div class="fr"><b>'+esc(x.n)+'</b><span>× '+x.q+' <button class="btn sm bad" data-oa="xdel" data-i="'+i+'" aria-label="شيل">شيل</button></span></div>').join('');
}
function fillFlavors(){
  const {$,esc,norm}=T();const el=$('#o-fl');if(!el)return;
  const c=curCat();if(!c)return;
  const q=norm(O.q);
  const list=c.items.filter(f=>!q||norm(f.name).includes(q));
  el.innerHTML=list.length?list.map(f=>'<div class="fr"><b>'+esc(f.name)+'</b>'+optsOf(f).map(s=>{
    const n=O.cart[keyOf(f.id,s)]||0,lb=lblOf(s);
    return '<div class="qstp'+(n?' on':'')+'" id="st-'+esc(f.id)+'-'+s+'">'+(lb?'<small>'+lb+'</small>':'')+'<button data-oa="bump" data-f="'+esc(f.id)+'" data-s="'+s+'" data-d="-1" aria-label="نقص '+lb+' '+esc(f.name)+'">−</button><output>'+n+'</output><button data-oa="bump" data-f="'+esc(f.id)+'" data-s="'+s+'" data-d="1" aria-label="زوّد '+lb+' '+esc(f.name)+'">+</button></div>'}).join('')+'</div>').join(''):'<div class="empty">مفيش صنف بالاسم ده</div>';
  cartBar();
}
function cartBar(){
  const {$}=T();const b=$('#cartbar');if(!b)return;
  const it=cartItems(),n=it.reduce((a,x)=>a+x.q,0);
  b.innerHTML='<span>'+(it.length?('<b>'+it.length+'</b> صنف · <b>'+n+'</b> وحدة'):'لسه ما اخترتش حاجة')+'</span><button class="btn pri" data-oa="review"'+(it.length?'':' disabled')+'>راجع وابعت للمصنع</button>';
}
function bump(f,s,d){
  const {$}=T();const k=keyOf(f,s);const n=Math.max(0,Math.min(99,(O.cart[k]||0)+d));
  if(n)O.cart[k]=n;else delete O.cart[k];
  const st=document.getElementById('st-'+f+'-'+s);
  if(st){st.querySelector('output').textContent=n;st.classList.toggle('on',n>0)}
  cartBar();fillCats();
}
function fillCats(){
  const {$,esc}=T();const ch=$('#o-cats');if(!ch)return;const cs=cats(),c=curCat();if(!c)return;
  ch.innerHTML=cs.map(x=>{const n=x.items.reduce((a,f)=>a+optsOf(f).reduce((b,s)=>b+(O.cart[keyOf(f.id,s)]||0),0),0);return '<button class="chip" data-oa="ocat" data-c="'+esc(x.id)+'" aria-pressed="'+(x.id===c.id)+'">'+esc(x.name)+(n?' ('+n+')':'')+'</button>'}).join('');
}
function reviewModal(){
  const {S,esc,openModal,toast,brName}=T();
  const it=cartItems();if(!it.length){toast('اختار صنف واحد على الأقل');return}
  const by=O.by.trim();
  if(by.length<2){toast('اكتب اسمك الأول');const i=document.getElementById('o-by');if(i){i.focus();i.scrollIntoView({block:'center'})}return}
  openModal('<h2>تأكيد الطلب</h2><p class="muted" style="margin:0">من '+esc(brName(S.branch))+' · '+esc(by)+(O.urgent?' · <b style="color:var(--bad)">مستعجل</b>':'')+'</p>'+
    '<ul class="oi">'+it.map(i=>'<li>'+esc(itemTxt(i))+'</li>').join('')+'</ul>'+(O.note.trim()?'<div class="fnote">'+esc(O.note.trim())+'</div>':'')+
    '<div class="actions"><button class="btn pri" id="o-go" data-oa="send">ابعت للمصنع</button><button class="btn" data-act="close">رجوع</button></div>');
}
async function send(){
  const {S,$,closeModal,toast,wr,brName}=T();
  if(O.busy)return;const items=cartItems(),by=O.by.trim();if(!items.length||by.length<2)return;
  O.busy=true;const b=$('#o-go');if(b)b.disabled=true;
  const id='o'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const data={branch:S.branch,branchName:brName(S.branch),by,items,note:O.note.trim().slice(0,250),urgent:!!O.urgent,status:'new',ts:firebase.firestore.FieldValue.serverTimestamp()};
  const ok=await wr(()=>S.db.doc('orders/'+id).set(data));
  O.busy=false;
  if(!ok){if(b)b.disabled=false;return}
  try{localStorage.setItem('tidyrun.orderBy',by)}catch(e){}
  push('🍦 طلب '+(data.urgent?'مستعجل ':'')+'جديد من '+data.branchName+' ('+by+'):\n'+items.map(itemTxt).join('\n')+(data.note?'\nملاحظة: '+data.note:''),{priority:data.urgent?5:4,title:'Thrills - طلب جديد'});
  resetWho();
  closeModal();toast('الطلب اتبعت للمصنع ✅');render();
}
function mineHTML(){
  const {S,esc,fmtT}=T();
  const mine=O.orders.filter(o=>o.branch===S.branch&&o.at>Date.now()-36*3600e3);
  if(!mine.length)return '<div class="muted">لسه مفيش طلبات.</div>';
  return mine.map(o=>'<article class="oc'+(o.urgent?' urgent':'')+'"><div class="oh"><b>'+fmtT(o.at)+'</b>'+pillOf(o.status)+(o.urgent?'<span class="pill bad">مستعجل</span>':'')+'<small>'+esc(o.by)+'</small></div>'+
    '<ul class="oi">'+(o.items||[]).map(i=>'<li>'+esc(itemTxt(i))+'</li>').join('')+'</ul>'+
    (o.note?'<small>ملاحظتك: '+esc(o.note)+'</small>':'')+(o.fnote?'<div class="fnote">رسالة من المصنع: '+esc(o.fnote)+'</div>':'')+
    (o.status==='sent'?'<div class="actions"><button class="btn pri" data-oa="status" data-id="'+esc(o.id)+'" data-to="done">استلمت الطلب ✅</button></div>':'')+
    (o.status==='new'?'<div class="actions"><button class="btn sm bad" data-oa="status" data-id="'+esc(o.id)+'" data-to="cancelled">'+(O.sure===o.id+'cancelled'?'اضغط تاني للتأكيد':'إلغاء الطلب')+'</button></div>':'')+
    '</article>').join('');
}

/* ---------- factory screen ---------- */
function locked(){
  const h=O.cfg&&O.cfg.pinHash;if(!h)return false;
  try{return localStorage.getItem('tidyrun.fpin')!==h}catch(e){return true}
}
function factoryHTML(){
  const {S,esc,head,fmtT}=T();
  const h=head(false,'شاشة المصنع');
  if(!O.cfgOk)return h+'<div class="grid"><div class="skeleton"></div><div class="skeleton"></div></div>';
  if(locked())return h+'<main class="panel" style="max-width:360px;margin:0 auto;width:100%"><div class="sec"><h3>شاشة المصنع</h3><label class="f">الرقم السري<input id="f-pin" class="inp num" inputmode="numeric" maxlength="4" autocomplete="off"></label><div class="err" id="f-err"></div><button class="btn pri" data-oa="funlock">دخول</button></div></main><div class="foot"><span></span>'+homeBtn()+'</div>';
  const open=O.orders.filter(o=>o.status==='new'||o.status==='prep');
  const doneToday=O.orders.filter(o=>(o.status==='sent'||o.status==='done')&&o.at>=startOfToday());
  const waiting=O.orders.filter(o=>o.status==='sent');
  const aggRows=aggOf(open);
  const tab=O.ftab;
  const list=tab==='open'?open.slice().sort((a,b)=>(b.urgent?1:0)-(a.urgent?1:0)||a.at-b.at):
    tab==='sent'?waiting:O.orders.filter(o=>o.at>Date.now()-48*3600e3&&(o.status==='done'||o.status==='cancelled'));
  return h+'<main class="panel">'+
    '<div class="tiles"><div class="stat '+(open.some(o=>o.status==='new')?'bad':'')+'"><b>'+open.filter(o=>o.status==='new').length+'</b><span>جديد</span></div><div class="stat warn"><b>'+open.filter(o=>o.status==='prep').length+'</b><span>بيتجهز</span></div><div class="stat ok"><b>'+doneToday.length+'</b><span>اتبعت النهارده</span></div></div>'+
    (aggRows.length?'<section class="sec"><h3>إجمالي المطلوب تجهيزه دلوقتي</h3><div class="agg">'+aggRows.map(aggRowHTML).join('')+'</div></section>':'')+
    '<div class="chips">'+[['open','المفتوحة ('+open.length+')'],['sent','مستنية استلام ('+waiting.length+')'],['hist','آخر طلبات خلصت']].map(t=>'<button class="chip" data-oa="ftab" data-t="'+t[0]+'" aria-pressed="'+(tab===t[0])+'">'+t[1]+'</button>').join('')+'</div>'+
    (list.length?list.map(factoryCard).join(''):'<div class="empty">'+(tab==='open'?'مفيش طلبات مفتوحة. 🍦':'مفيش حاجة هنا.')+'</div>')+
    '</main><div class="foot"><span>'+(O.ac&&O.ac.state==='running'?'🔔 الصوت شغّال':'<button class="linkbtn" data-oa="snd">🔔 فعّل صوت التنبيه</button>')+'</span>'+homeBtn()+'</div>';
}
function factoryCard(o){
  const {esc,fmtT}=T();
  const sure=k=>O.sure===o.id+k;
  const b=[];
  if(o.status==='new')b.push('<button class="btn pri" data-oa="status" data-id="'+esc(o.id)+'" data-to="prep">ابدأ التجهيز</button>');
  if(o.status==='new'||o.status==='prep')b.push('<button class="btn'+(o.status==='prep'?' pri':'')+'" data-oa="status" data-id="'+esc(o.id)+'" data-to="sent">'+(sure('sent')?'اضغط تاني للتأكيد':'اتبعت للفرع 🚚')+'</button>');
  if(o.status==='new'||o.status==='prep'||o.status==='sent')b.push('<button class="btn sm" data-oa="msg" data-id="'+esc(o.id)+'">رسالة للفرع</button>');
  if(o.status==='new'||o.status==='prep')b.push('<button class="btn sm bad" data-oa="status" data-id="'+esc(o.id)+'" data-to="cancelled">'+(sure('cancelled')?'اضغط تاني للتأكيد':'إلغاء')+'</button>');
  return '<article class="oc'+(o.urgent?' urgent':'')+'"><div class="oh"><b style="font-size:1.15rem">'+esc(o.branchName||'')+'</b>'+pillOf(o.status)+(o.urgent?'<span class="pill bad">مستعجل</span>':'')+
    '<small>'+esc(o.by||'')+' · '+fmtT(o.at)+' ('+agoTxt(o.at)+')</small></div>'+
    '<ul class="oi">'+(o.items||[]).map(i=>'<li>'+esc(itemTxt(i))+'</li>').join('')+'</ul>'+
    (o.note?'<div class="fnote" style="background:var(--surface2);color:var(--ink)">ملاحظة الفرع: '+esc(o.note)+'</div>':'')+(o.fnote?'<small>رسالتك للفرع: '+esc(o.fnote)+'</small>':'')+
    (b.length?'<div class="actions">'+b.join('')+'</div>':'')+'</article>';
}
async function setStatus(id,to,btn){
  const {S,wr}=T();
  const o=O.orders.find(x=>x.id===id);if(!o)return;
  if((to==='cancelled'||(to==='sent'&&o.status==='new'))&&O.sure!==id+to){
    O.sure=id+to;render();clearTimeout(O.sureT);O.sureT=setTimeout(()=>{O.sure=null;render()},4000);return;
  }
  O.sure=null;
  const patch={status:to};patch[{prep:'prepAt',sent:'sentAt',done:'doneAt',cancelled:'cancelAt'}[to]]=Date.now();
  await wr(()=>S.db.doc('orders/'+id).update(patch));
  if(to==='cancelled'&&S.view==='order')push('❌ '+o.branchName+' لغى طلب '+fmtItems(o),{priority:3,tag:'x'});
  if(to==='done')push('✅ '+o.branchName+' استلم الطلب',{priority:2,tag:'white_check_mark'});
}
function fmtItems(o){return (o.items||[]).map(itemTxt).join('، ')}
function msgModal(id){
  const {esc,openModal,$,wr,S,closeModal,toast}=T();
  const o=O.orders.find(x=>x.id===id);if(!o)return;
  openModal('<h2>رسالة لـ '+esc(o.branchName)+'</h2><textarea id="m-t" class="inp" maxlength="190" style="min-height:90px" placeholder="مثلاً: الفراولة هتتأخر ساعة">'+esc(o.fnote||'')+'</textarea>'+
    '<div class="chips">'+['الطلب هيوصل خلال ساعة','الطعم ده خلص حالياً','هنبعت جزء من الطلب'].map(x=>'<button class="chip" data-oa="mq" data-v="'+esc(x)+'" aria-pressed="false">'+esc(x)+'</button>').join('')+'</div>'+
    '<div class="actions"><button class="btn pri" id="m-ok">حفظ</button><button class="btn" data-act="close">إلغاء</button></div>');
  $('#m-ok').onclick=async()=>{const v=$('#m-t').value.trim().slice(0,190);if(await wr(()=>S.db.doc('orders/'+id).update({fnote:v}))){closeModal();toast('الرسالة وصلت للفرع')}};
}

/* ---------- manager tabs ---------- */
function tabOrders(){
  const {S,esc,fmtT,fmtDur}=T();sub();
  const today=O.orders.filter(o=>o.at>=startOfToday());
  const sentOnes=today.filter(o=>o.sentAt);
  const avg=sentOnes.length?Math.round(sentOnes.reduce((a,o)=>a+(o.sentAt-o.at),0)/sentOnes.length/60000):null;
  const rows=aggOf(today.filter(o=>o.status!=='cancelled'));
  return '<div class="tiles"><div class="stat"><b>'+today.length+'</b><span>طلبات النهارده</span></div><div class="stat warn"><b>'+today.filter(o=>o.status==='new'||o.status==='prep').length+'</b><span>لسه مفتوحة</span></div>'+
    '<div class="stat ok"><b>'+(avg==null?'—':fmtDur(avg))+'</b><span>متوسط وقت لحد ما اتبعت</span></div></div>'+
    (rows.length?'<section class="sec"><h3>اللي اتطلب النهارده</h3>'+rows.map(aggRowHTML).join('')+'</section>':'')+
    '<h3>آخر الطلبات</h3>'+(O.orders.length?O.orders.slice(0,60).map(o=>'<article class="oc'+(o.urgent?' urgent':'')+'"><div class="oh"><b>'+esc(o.branchName||'')+'</b>'+pillOf(o.status)+(o.urgent?'<span class="pill bad">مستعجل</span>':'')+'<small>'+esc(o.by||'')+' · '+esc(new Date(o.at).toLocaleDateString(window.TLOC,{day:'numeric',month:'short'}))+' '+fmtT(o.at)+'</small></div>'+
      '<ul class="oi">'+(o.items||[]).map(i=>'<li>'+esc(itemTxt(i))+'</li>').join('')+'</ul>'+(o.fnote?'<small>رسالة المصنع: '+esc(o.fnote)+'</small>':'')+
      (o.sentAt?'<small>اتبعت بعد '+fmtDur((o.sentAt-o.at)/60000)+(o.doneAt?' · اتسلّم بعد '+fmtDur((o.doneAt-o.at)/60000):'')+'</small>':'')+'</article>').join(''):'<div class="empty">لسه مفيش طلبات.</div>');
}
function newDraft(){
  const cs=cats().map(c=>({id:c.id==='ice'?T().uid('c'):c.id,name:c.name,items:c.items.map(f=>({id:f.id,name:f.name,opts:(f.opts||[]).join('، ')}))}));
  return {cats:cs,pin:'',clearPin:false};
}
function tabOset(){
  const {S,esc,uid}=T();sub();
  if(!O.cfgOk)return '<div class="empty">جاري التحميل...</div>';
  if(!O.draft)O.draft=newDraft();
  const d=O.draft;
  const base=location.origin+location.pathname;
  const topic=O.cfg&&O.cfg.factoryTopic;
  return '<h2 style="font-size:1.3rem">الأقسام والمصنع</h2>'+
    '<section class="sec"><h3>أقسام الطلبات</h3><div class="muted" style="font-size:.9rem">كل قسم فيه الأصناف اللي الفرع بيطلبها (آيس كريم، خامات المحل...). لكل صنف تقدر تكتب "الخيارات" اللي بتظهر للي بيطلب، مثلاً الآيس كريم: كبير، ميني. أكياس الزبالة: مطبخ، صالة. سيبها فاضية لو الصنف كميته واحدة. والفرع دايمًا يقدر يكتب "أخرى" لأي حاجة مش في القايمة.</div>'+
    d.cats.map((c,ci)=>'<div class="sec ocat"><div class="line"><label class="f">اسم القسم<input class="inp" data-oc="'+ci+'" value="'+esc(c.name)+'" placeholder="مثلاً: آيس كريم"></label><button class="btn sm bad" data-oa="cdel" data-ci="'+ci+'">حذف القسم</button></div>'+
      c.items.map((f,i)=>'<div class="line"><label class="f">اسم الصنف<input class="inp" data-oi="'+ci+'" data-ii="'+i+'" value="'+esc(f.name)+'" placeholder="مثلاً: أكياس زبالة"></label><label class="f">الخيارات (اختياري)<input class="inp" data-oo="'+ci+'" data-ii="'+i+'" value="'+esc(f.opts||'')+'" placeholder="مثلاً: مطبخ، صالة"></label><button class="btn sm" data-oa="fdup" data-ci="'+ci+'" data-i="'+i+'" title="صنف جديد بنفس الخيارات">نسخ</button><button class="btn sm bad" data-oa="fdel" data-ci="'+ci+'" data-i="'+i+'" aria-label="حذف">حذف</button></div>').join('')+
      '<div class="actions"><button class="btn" data-oa="fadd" data-ci="'+ci+'">+ صنف</button></div></div>').join('')+
    '<div class="actions"><button class="btn pri" data-oa="cadd">+ قسم جديد</button>'+(d.cats.length?'':'<button class="btn" data-oa="fdef">حمّل أقسام مقترحة</button>')+'</div></section>'+
    '<section class="sec"><h3>قفل شاشة المصنع (اختياري)</h3><label class="f">رقم سري من 4 أرقام<input id="f-newpin" class="inp num" inputmode="numeric" maxlength="4" autocomplete="off" value="'+esc(d.pin)+'" placeholder="'+(O.cfg&&O.cfg.pinHash?'فيه رقم محفوظ. اكتب جديد لو عايز تغيّره':'سيبه فاضي لو مش عايز قفل')+'"></label>'+
    (O.cfg&&O.cfg.pinHash?'<label class="f" style="flex-direction:row;align-items:center;gap:10px"><input type="checkbox" id="f-clr" style="width:20px;height:20px"'+(d.clearPin?' checked':'')+'> شيل القفل</label>':'')+'</section>'+
    '<div class="err" id="o-err"></div><div class="actions"><button class="btn pri" data-oa="osave" id="o-save">حفظ</button></div>'+
    '<section class="sec"><h3>روابط الشاشات</h3>'+
    '<div class="muted" style="font-size:.9rem">افتح كل رابط مرة واحدة على الجهاز المعني، وهو هيفتكر الشاشة. (تقدر ترجع للشاشة الرئيسية من الزر اللي تحت الصفحة)</div>'+
    '<label class="f">شاشة طلب الفرع (جهاز المحل)<input class="inp" readonly value="'+esc(base+'#order')+'" onfocus="this.select()"></label>'+
    '<label class="f">شاشة المصنع<input class="inp" readonly value="'+esc(base+'#factory')+'" onfocus="this.select()"></label></section>'+
    '<section class="sec"><h3>تنبيهات المصنع على الموبايل</h3>'+(topic?
      '<p style="margin:0">نزّل تطبيق <b>ntfy</b> على موبايل المصنع واشترك في الـ Topic ده:</p><div class="line"><label class="f"><input class="inp num" readonly dir="ltr" value="'+esc(topic)+'" onfocus="this.select()"></label><button class="btn sm" data-oa="ftest">تجربة</button></div>':
      '<p style="margin:0" class="muted">هيتعمل تلقائي أول ما تدوس "حفظ".</p>')+'</section>';
}
async function saveSet(){
  const {$,S,wr,toast,hashPin,newTopic,uid}=T();
  const err=m=>{const e=$('#o-err');if(e)e.textContent=m};
  const d=O.draft;
  const parseOpts=v=>{const o=[];String(v||'').split(/[,،\n]/).map(x=>x.trim().slice(0,20)).filter(Boolean).forEach(x=>{if(!o.includes(x))o.push(x)});return o.slice(0,6)};
  const cs=d.cats.map(c=>({id:c.id||uid('c'),name:String(c.name||'').trim(),items:c.items.map(f=>({id:f.id||uid('f'),name:String(f.name||'').trim(),opts:parseOpts(f.opts)})).filter(f=>f.name)})).filter(c=>c.name||c.items.length);
  const cn=new Set();
  for(const c of cs){
    if(!c.name){err('كل قسم محتاج اسم');return}
    const k=c.name.toLowerCase();if(cn.has(k)){err('القسم "'+c.name+'" متكرر');return}cn.add(k);
    const seen=new Set();for(const f of c.items){const kk=f.name.toLowerCase();if(seen.has(kk)){err('الصنف "'+f.name+'" متكرر في "'+c.name+'"');return}seen.add(kk)}
  }
  if(!cs.some(c=>c.items.length)){err('ضيف صنف واحد على الأقل');return}
  const fl=((cs.find(c=>c.items.length)||{items:[]}).items).map(f=>({id:f.id,name:f.name}));/* نسخة قديمة للتوافق */
  const pin=($('#f-newpin')||{}).value?$('#f-newpin').value.trim():'';
  if(pin&&!/^\d{4}$/.test(pin)){err('الرقم السري لازم يكون 4 أرقام');return}
  let pinHash=(O.cfg&&O.cfg.pinHash)||null;
  if(pin)pinHash=await hashPin('factory',pin);
  if($('#f-clr')&&$('#f-clr').checked&&!pin)pinHash=null;
  const data={cats:cs.filter(c=>c.items.length),flavors:fl,factoryTopic:(O.cfg&&O.cfg.factoryTopic)||newTopic().replace('tidy-','tidy-fac-'),pinHash,updatedAt:Date.now()};
  const b=$('#o-save');if(b)b.disabled=true;
  if(await wr(()=>S.db.doc('config/orders').set(data))){err('');O.cfg=Object.assign({},O.cfg,data);O.draft=null;toast('اتحفظ ✅');T().adminBody()}else if(b)b.disabled=false;
}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-oa]');if(!el)return;
  unlock();const a=el.dataset.oa,{S,render:appRender,$,toast}=T();
  switch(a){
    case 'bump':bump(el.dataset.f,el.dataset.s,Number(el.dataset.d));break;
    case 'review':reviewModal();break;
    case 'send':await send();break;
    case 'status':await setStatus(el.dataset.id,el.dataset.to);break;
    case 'ftab':O.ftab=el.dataset.t;render();break;
    case 'msg':msgModal(el.dataset.id);break;
    case 'mq':{const t=$('#m-t');if(t)t.value=el.dataset.v}break;
    case 'snd':beep();render();break;
    case 'open-order':S.view='order';appRender();break;
    case 'home':
      resetWho();try{localStorage.removeItem('tidyrun.mode')}catch(x){}
      S.view='kiosk';S.meMode=false;if(location.hash)history.replaceState(null,'',location.pathname+location.search);appRender();break;
    case 'funlock':{
      const v=($('#f-pin')||{}).value||'';const h=O.cfg&&O.cfg.pinHash;
      if(!/^\d{4}$/.test(v)){$('#f-err').textContent='اكتب 4 أرقام';break}
      if(await T().hashPin('factory',v)===h){try{localStorage.setItem('tidyrun.fpin',h)}catch(x){}render()}else $('#f-err').textContent='الرقم غلط';
    }break;
    case 'fadd':O.draft.cats[Number(el.dataset.ci)].items.push({id:T().uid('f'),name:'',opts:''});T().adminBody();break;
    case 'fdup':{const ci=Number(el.dataset.ci),i=Number(el.dataset.i),it=O.draft.cats[ci].items;
      it.splice(i+1,0,{id:T().uid('f'),name:'',opts:it[i].opts||''});T().adminBody();
      setTimeout(()=>{const n=document.querySelector('[data-oi="'+ci+'"][data-ii="'+(i+1)+'"]');if(n){n.focus();n.scrollIntoView({block:'center'})}},50)}break;
    case 'fdel':O.draft.cats[Number(el.dataset.ci)].items.splice(Number(el.dataset.i),1);T().adminBody();break;
    case 'cadd':O.draft.cats.push({id:T().uid('c'),name:'',items:[{id:T().uid('f'),name:'',opts:''}]});T().adminBody();break;
    case 'cdel':{const c=O.draft.cats[Number(el.dataset.ci)];if(c.items.length&&O.sure!=='cdel'+el.dataset.ci){O.sure='cdel'+el.dataset.ci;el.textContent='دوس تاني لحذف القسم بأصنافه';break}O.sure=null;O.draft.cats.splice(Number(el.dataset.ci),1);T().adminBody()}break;
    case 'fdef':O.draft.cats=DEFAULT_CATS();T().adminBody();break;
    case 'ocat':O.cat=el.dataset.c;O.q='';render();break;
    case 'oback':O.cat=null;O.q='';render();break;
    case 'owho':{const st=S.staff.find(x=>x.id===el.dataset.id);if(!st)break;
      T().openPin({key:st.id,name:st.name,title:'طلب نواقص',verify:p=>T().hashPin(st.id,p).then(h=>h===st.pinHash),onOk:()=>{O.who=st.id;O.by=st.name;O.cat=null;O.last=Date.now();render()}})}break;
    case 'owho-reset':resetWho();render();break;
    case 'xadd':{
      const n=($('#x-n')||{}).value.trim(),q=Math.max(1,Math.min(99,Math.round(Number(($('#x-q')||{}).value)||1)));
      if(n.length<2){toast('اكتب اسم الحاجة');break}
      if(O.extra.length>=15){toast('كفاية 15 حاجة في الطلب الواحد');break}
      const ex=O.extra.find(x=>x.n===n);if(ex)ex.q=Math.min(99,ex.q+q);else O.extra.push({n,q});
      $('#x-n').value='';$('#x-q').value='1';$('#o-extra').innerHTML=extraHTML();cartBar();
    }break;
    case 'xdel':O.extra.splice(Number(el.dataset.i),1);$('#o-extra').innerHTML=extraHTML();cartBar();break;
    case 'osave':await saveSet();break;
    case 'ftest':push('🔔 تجربة: تنبيهات المصنع شغالة',{priority:3,tag:'bell'});toast('اتبعتت تجربة');break;
  }
});
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.id==='o-by'){O.by=t.value;return}
  if(t.id==='o-note'){O.note=t.value;return}
  if(t.id==='o-q'){O.q=t.value;fillFlavors();return}
  if(t.dataset&&t.dataset.oc!=null&&O.draft){O.draft.cats[Number(t.dataset.oc)].name=t.value;return}
  if(t.dataset&&t.dataset.oo!=null&&O.draft){O.draft.cats[Number(t.dataset.oo)].items[Number(t.dataset.ii)].opts=t.value;return}
  if(t.dataset&&t.dataset.oi!=null&&O.draft){O.draft.cats[Number(t.dataset.oi)].items[Number(t.dataset.ii)].name=t.value;return}
  if(t.id==='f-newpin'&&O.draft){O.draft.pin=t.value}
});
document.addEventListener('change',e=>{if(e.target.id==='o-urg')O.urgent=e.target.checked});
document.addEventListener('pointerdown',()=>{const {S}=T();if(S&&S.view==='factory')unlock()},true);
document.addEventListener('pointerdown',()=>{O.last=Date.now()},true);
setInterval(()=>{const {S}=T()||{};if(S&&S.view==='order'&&O.who&&Date.now()-O.last>4*60000){resetWho();render()}},20000);
setInterval(()=>{const {S,$}=T()||{};if(S&&S.view==='factory'&&!document.hidden&&!(document.activeElement&&document.activeElement.id==='f-pin'))render()},60000);

window.ThrillsOrders={render,tabOrders,tabOset,resetDraft(){O.draft=null}};
})();
