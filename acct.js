/* Thrills - المصروفات وملخص الشهر (الأرباح).
   مفيش تقفيل يومي: المدير بيسجّل أي مصروف بسرعة (وصف + مبلغ)، والملخص بيجمّع المصروفات والمرتبات ومبيعات الشهر.
   collections: expenses, acfg (وclosings القديمة بتتقري بس كمصدر مبيعات لو مفيش رقم مبيعات مكتوب). */
(function(){
'use strict';
const T=()=>window.__T;
const AR='٠١٢٣٤٥٦٧٨٩';
const n=v=>{const x=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[٫,]/g,'.'));return isFinite(x)?x:0};
const r2=x=>Math.round(x*100+(x<0?-1e-9:1e-9))/100;
const nf=x=>Number(x).toLocaleString(window.TLOC,{minimumFractionDigits:0,maximumFractionDigits:2});
const money=x=>nf(x)+' ج';
const sgn=x=>(x>0?'+':x<0?'−':'')+nf(Math.abs(x));
const pad=x=>String(x).padStart(2,'0');
const range=m=>{const p=m.split('-').map(Number);return [m+'-01',m+'-'+pad(new Date(p[0],p[1],0).getDate())]};
const shiftM=(m,d)=>{const p=m.split('-').map(Number);const x=new Date(p[0],p[1]-1+d,1);return x.getFullYear()+'-'+pad(x.getMonth()+1)};
const fmtMonth=m=>{const p=m.split('-').map(Number);return new Date(p[0],p[1]-1,1).toLocaleDateString(window.TLOC,{month:'long',year:'numeric'})};
const dayTxt=k=>new Date(k+'T12:00:00').toLocaleDateString(window.TLOC,{weekday:'short',day:'numeric',month:'short'});
const DRAW='مسحوبات الشركاء';
const CATS=['خامات ومشتريات','مصنع','إيجار','كهرباء ومياه وغاز','صيانة','نظافة وأدوات','تسويق','مواصلات ونقل','أخرى'];
const FROM={drawer:'من الدرج',owner:'شريك دفع من جيبه',bank:'من البنك / انستاباي',credit:'آجل (لسه متدفعش)'};
const A={month:'',cl:[],ex:[],cfg:{},ok:{c:false,e:false,g:false},unsubs:[],uid:null,subMonth:'',cat:'all',sal:null,salBusy:false,xform:null,lastCat:'أخرى',lastFrom:'drawer'};

/* ---------- data ---------- */
function sub(){
  const t=T(),S=t.S;const u=S.fbUser&&S.fbUser.uid;if(!S.db||!u)return;
  if(!A.month)A.month=S.today.slice(0,7);
  if(A.uid===u&&A.subMonth===A.month)return;
  A.unsubs.forEach(f=>{try{f()}catch(e){}});A.unsubs=[];A.uid=u;A.subMonth=A.month;A.ok={c:false,e:false,g:false};A.cl=[];A.ex=[];
  const [a,b]=range(A.month),fail=()=>{A.uid=null};
  A.unsubs.push(S.db.collection('closings').where('date','>=',a).where('date','<=',b).onSnapshot(q=>{A.cl=t.mapDocs(q);A.ok.c=true;refresh()},()=>{A.ok.c=true;fail();refresh()}));
  A.unsubs.push(S.db.collection('expenses').where('date','>=',a).where('date','<=',b).onSnapshot(q=>{A.ex=t.mapDocs(q);A.ok.e=true;refresh()},()=>{A.ok.e=true;fail();refresh()}));
  A.unsubs.push(S.db.doc('acfg/main').onSnapshot(s=>{A.cfg=s.exists?s.data():{};A.ok.g=true;refresh()},()=>{A.ok.g=true;fail();refresh()}));
}
function clear(){
  A.unsubs.forEach(f=>{try{f()}catch(e){}});A.unsubs=[];A.uid=null;A.subMonth='';A.cl=[];A.ex=[];A.cfg={};A.ok={c:false,e:false,g:false};A.month='';A.sal=null;A.cat='all';A.xform=null;
}
const ready=()=>A.ok.c&&A.ok.e&&A.ok.g;
const TABS=['exps','pnl'];
function tabHTML(name){return {exps:tabExps,pnl:tabPnl}[name]()}
function refresh(){
  const t=T();if(!t)return;const {S,$}=t;
  if(S.view!=='admin'||TABS.indexOf(S.tab)<0||!$('#abody'))return;
  const a=document.activeElement;if(a&&a.closest&&a.closest('#abody')&&/INPUT|SELECT|TEXTAREA/.test(a.tagName))return;
  $('#abody').innerHTML=tabHTML(S.tab);
}
function tab(name){sub();return ready()?tabHTML(name):'<div class="empty">جاري التحميل...</div>'}
function monthBar(){
  return '<div class="ctrl"><button class="btn sm" data-aa="mprev">← الشهر اللي قبله</button><b class="mname">'+fmtMonth(A.month)+'</b><button class="btn sm" data-aa="mnext">الشهر اللي بعده →</button></div>';
}
const defDate=()=>{const S=T().S,[a,b]=range(A.month);return S.today<a||S.today>b?b:S.today};
const titleOf=x=>(x.note&&String(x.note).trim())||x.cat||'مصروف';

/* ---------- المصروفات ---------- */
function tabExps(){
  const t=T(),{esc}=t;
  const all=A.ex.slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.ts&&b.ts.toMillis?b.ts.toMillis():0)-(a.ts&&a.ts.toMillis?a.ts.toMillis():0));
  const cats=Array.from(new Set(all.map(x=>x.cat))).sort();
  const list=all.filter(x=>A.cat==='all'||x.cat===A.cat);
  const total=r2(list.filter(x=>x.cat!==DRAW).reduce((a,x)=>a+n(x.amount),0));
  const names=Array.from(new Set(all.map(x=>String(x.note||'').trim()).filter(Boolean))).slice(0,60);
  const quick='<form class="qadd" data-aa-form="xquick" autocomplete="off"><label class="f">إيه المصروف؟<input class="inp" id="xq-note" maxlength="150" list="xq-names" placeholder="مثال: تنظيف زجاج" enterkeyhint="next"><datalist id="xq-names">'+names.map(s=>'<option value="'+esc(s)+'">').join('')+'</datalist></label>'+
    '<label class="f">المبلغ (ج)<input class="inp num" id="xq-amt" type="number" inputmode="decimal" min="0" step="any" placeholder="200" enterkeyhint="done"></label>'+
    '<label class="f">النوع<select class="inp" id="xq-cat">'+CATS.concat([DRAW]).map(c=>'<option'+(A.lastCat===c?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label>'+
    '<button type="submit" class="btn pri" data-aa="xquick">+ سجّل</button><div class="err" id="xq-err"></div></form>';
  return monthBar()+quick+
    '<div class="tiles"><div class="stat"><b class="num">'+nf(total)+'</b><span>إجمالي '+(A.cat==='all'?'المصروفات':esc(A.cat))+'</span></div><div class="stat"><b class="num">'+list.length+'</b><span>عدد البنود</span></div></div>'+
    '<div class="chips">'+['all'].concat(cats).map(c=>'<button class="chip" data-aa="xcat" data-c="'+esc(c)+'" aria-pressed="'+(A.cat===c)+'">'+(c==='all'?'الكل':esc(c))+'</button>').join('')+'</div>'+
    '<div class="list">'+(list.map(x=>'<article class="item rc" data-aa="xedit" data-id="'+esc(x.id)+'" role="button" tabindex="0"><div class="who"><div><b>'+esc(titleOf(x))+'</b><small class="muted">'+esc(dayTxt(x.date))+(x.note?' · '+esc(x.cat):'')+(x.supplier?' · '+esc(x.supplier):'')+'</small></div></div>'+
      '<div class="st"><b class="num">'+money(n(x.amount))+'</b>'+(x.from&&x.from!=='drawer'?'<span class="pill">'+esc(FROM[x.from]||x.from)+'</span>':'')+'</div></article>').join('')||'<div class="empty">مفيش مصروفات. اكتب أول مصروف فوق.</div>')+'</div>';
}
function xForm(id){
  const t=T(),{S,esc,openModal}=t;const x=id?A.ex.find(e=>e.id===id):null;
  const d=x||{date:defDate(),cat:A.lastCat,amount:'',supplier:'',from:A.lastFrom,payer:'',note:''};
  A.xform={id:id||null};
  const cats=CATS.concat([DRAW]);if(d.cat&&cats.indexOf(d.cat)<0)cats.push(d.cat);
  openModal('<div class="pf acf"><h2>'+(x?'تعديل مصروف':'مصروف جديد')+'</h2>'+
    '<label class="f">إيه المصروف؟<input class="inp" id="xf-note" maxlength="150" value="'+esc(d.note||'')+'" placeholder="مثال: تنظيف زجاج"></label>'+
    '<label class="f">المبلغ (ج)<input class="inp num" id="xf-amt" type="number" inputmode="decimal" min="0" step="any" value="'+esc(d.amount)+'"></label>'+
    '<label class="f">التاريخ<input class="inp" id="xf-date" type="date" value="'+esc(d.date)+'"></label>'+
    '<label class="f">النوع<select class="inp" id="xf-cat">'+cats.map(c=>'<option'+(d.cat===c?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select><small>"'+DRAW+'" مش بتتحسب مصروف في الأرباح.</small></label>'+
    '<details class="adv"><summary>تفاصيل تانية (اختياري)</summary>'+
    '<label class="f">المورّد / اللي اشتريت منه<input class="inp" id="xf-sup" maxlength="60" value="'+esc(d.supplier||'')+'"></label>'+
    '<label class="f">اتدفع إزاي<select class="inp" id="xf-from">'+['drawer','owner','bank','credit'].map(k=>'<option value="'+k+'"'+(d.from===k?' selected':'')+'>'+FROM[k]+'</option>').join('')+'</select></label>'+
    '<label class="f">مين دفع (لو شريك)<input class="inp" id="xf-payer" maxlength="40" value="'+esc(d.payer||'')+'"></label></details>'+
    '<div class="err" id="xf-err"></div>'+
    '<div class="actions"><button class="btn pri" data-aa="xsave">حفظ</button>'+(x?'<button class="btn bad" data-aa="xdel" data-id="'+esc(id)+'">حذف</button>':'')+'<button class="btn" data-act="close">إلغاء</button></div></div>');
}
function expDoc(old,v){
  const S=T().S;
  return {date:v.date,branch:old?old.branch:((S.cfg.branches||[])[0]||{}).id||'',cat:v.cat,amount:v.amount,supplier:v.supplier||'',note:v.note||'',from:v.from,payer:v.payer||'',by:(S.fbUser&&S.fbUser.email)||'',ts:firebase.firestore.FieldValue.serverTimestamp()};
}
async function saveX(){
  const t=T(),{S,$,wr,toast,closeModal}=t;const err=m=>{$('#xf-err').textContent=m};
  const date=$('#xf-date').value,amount=r2(n($('#xf-amt').value));
  if(!date)return err('اختار التاريخ');if(!(amount>0))return err('اكتب المبلغ');
  const old=A.xform.id?A.ex.find(e=>e.id===A.xform.id):null;
  const doc=expDoc(old,{date,amount,cat:$('#xf-cat').value,note:$('#xf-note').value.trim(),supplier:$('#xf-sup').value.trim(),from:$('#xf-from').value,payer:$('#xf-payer').value.trim()});
  if(await wr(()=>S.db.doc('expenses/'+(A.xform.id||t.uid('ex'))).set(doc))){A.lastCat=doc.cat;A.lastFrom=doc.from;A.xform=null;closeModal();toast('اتحفظ')}
}
async function saveQuick(){
  const t=T(),{S,$,wr,toast}=t;const err=m=>{const e=$('#xq-err');if(e)e.textContent=m};
  const note=$('#xq-note').value.trim(),amount=r2(n($('#xq-amt').value)),cat=$('#xq-cat').value;
  if(!(amount>0))return err('اكتب المبلغ');if(!note&&cat==='أخرى')return err('اكتب إيه المصروف');
  const doc=expDoc(null,{date:defDate(),amount,cat,note,from:A.lastFrom});
  if(await wr(()=>S.db.doc('expenses/'+t.uid('ex')).set(doc))){
    A.lastCat=cat;toast('اتسجّل '+money(amount));
    if(S.view==='admin'&&$('#abody')&&S.tab==='exps'){$('#abody').innerHTML=tab('exps');const q=$('#xq-note');if(q)q.focus()}
  }
}

/* ---------- ملخص الشهر ---------- */
function partners(){
  const S=T().S;return Math.max(1,Math.round(n(A.cfg.partners))||((Array.isArray(S.cfg&&S.cfg.owners)&&S.cfg.owners.length)||3));
}
function salesOf(){
  const m=A.cfg.sales&&A.cfg.sales[A.month];
  if(m!==undefined&&m!==null&&m!=='')return {v:r2(n(m)),src:'manual'};
  const old=r2(A.cl.reduce((a,c)=>a+n(c.pos&&c.pos.total),0));
  return old>0?{v:old,src:'closings'}:{v:null,src:''};
}
function pnl(){
  const byCat={};let draws=0,exTotal=0;
  A.ex.forEach(x=>{const a=n(x.amount);if(x.cat===DRAW)draws+=a;else{byCat[x.cat]=(byCat[x.cat]||0)+a;exTotal+=a}});
  const sal=A.sal&&A.sal.month===A.month&&A.sal.res?r2(A.sal.res.cents/100):null;
  const s=salesOf(),cost=sal==null?null:r2(exTotal+sal);
  const profit=(s.v==null||cost==null)?null:r2(s.v-cost);
  return {sales:s.v,salesSrc:s.src,byCat,draws:r2(draws),exTotal:r2(exTotal),sal,cost,profit};
}
function loadSal(){
  const P=window.ThrillsPay;if(!P||!P.salaryCost)return;
  if(A.sal&&A.sal.month===A.month&&Date.now()-A.sal.ts<20000)return;
  if(A.salBusy)return;A.salBusy=true;const m=A.month;
  P.salaryCost(m).then(res=>{A.sal={month:m,res,ts:Date.now()}}).catch(()=>{A.sal={month:m,res:null,ts:Date.now()}}).then(()=>{A.salBusy=false;refresh()});
}
function tabPnl(){
  const t=T(),{esc}=t;loadSal();
  const p=pnl(),k=partners(),cats=Object.keys(p.byCat).sort((a,b)=>p.byCat[b]-p.byCat[a]);
  const row=(l,v,cls)=>'<div class="sr'+(cls?' '+cls:'')+'"><span>'+l+'</span><b class="num">'+v+'</b></div>';
  const share=p.profit==null?null:r2(p.profit/k);
  const pc=v=>p.sales?' <small class="muted">'+Math.round(v/p.sales*100)+'٪</small>':'';
  const salesVal=A.cfg.sales&&A.cfg.sales[A.month]!=null?A.cfg.sales[A.month]:'';
  return monthBar()+
    '<section class="sum"><h3>المبيعات</h3><label class="f">مبيعات الشهر (ج)<input class="inp num" type="number" inputmode="decimal" min="0" step="any" data-acfg="sales" value="'+esc(salesVal)+'" placeholder="'+(p.salesSrc==='closings'?esc(String(p.sales)):'اكتب إجمالي مبيعات الشهر')+'"><small>'+(p.salesSrc==='closings'?'الرقم ده جاي من التقفيلات القديمة. اكتب رقم عشان يحل مكانها.':'من تقرير الكاشير أو جيديا. بيتسجّل مرة واحدة في الشهر.')+'</small></label></section>'+
    '<section class="sum"><h3>المصروفات</h3>'+(cats.map(c=>row(esc(c),money(p.byCat[c])+pc(p.byCat[c]))).join('')||'<div class="muted">مفيش مصروفات متسجّلة</div>')+
    row('إجمالي المصروفات',money(p.exTotal),'big')+row('مرتبات الموظفين'+(A.sal&&A.sal.res&&A.sal.res.locked?'':' <small class="muted">(تقديري لحد ما الشهر يتقفل)</small>'),p.sal==null?'...':money(p.sal)+pc(p.sal))+
    row('إجمالي التكلفة',p.cost==null?'...':money(p.cost),'big')+'</section>'+
    '<section class="sum"><h3>صافي الربح</h3>'+(p.profit==null?'<div class="muted">'+(p.sales==null?'اكتب مبيعات الشهر فوق عشان يتحسب الربح.':'بيتحسب...')+'</div>':
      row('المبيعات − المصروفات − المرتبات',money(p.profit),'big')+(p.sales?row('هامش الربح',Math.round(p.profit/p.sales*100)+'٪'):'')+row('نصيب كل شريك (÷ '+k+')',money(share))+
      (p.draws?row('اتسحب فعلاً (شركا)',money(p.draws))+row('الباقي للتوزيع لكل شريك',money(r2(share-p.draws/k))):''))+
    '<label class="f" style="max-width:200px">عدد الشركاء<input class="inp num" type="number" min="1" max="20" data-acfg="partners" value="'+k+'"></label></section>'+
    '<small class="muted">تكلفة الخامات هنا = المشتريات المسجّلة في المصروفات.</small>'+
    '<div class="actions"><button class="btn" data-aa="csv">تصدير Excel</button></div>';
}
function saveCsv(name,data){
  const csv='﻿'+data.map(r=>r.map(c=>'"'+String(c==null?'':c).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  try{const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)}
  catch(e){T().toast('مقدرتش أنزّل الملف')}
}
function csv(){
  const p=pnl(),k=partners(),out=[['البند','القيمة'],['مبيعات الشهر',p.sales==null?'':p.sales]];
  Object.keys(p.byCat).forEach(c=>out.push(['مصروف: '+c,p.byCat[c]]));
  out.push(['إجمالي المصروفات',p.exTotal],['مرتبات',p.sal==null?'':p.sal],['إجمالي التكلفة',p.cost==null?'':p.cost],['صافي الربح',p.profit==null?'':p.profit],['عدد الشركاء',k],['نصيب الشريك',p.profit==null?'':r2(p.profit/k)],['مسحوبات الشركاء',p.draws]);
  out.push([],['المصروفات'],['التاريخ','البند','النوع','المبلغ','المورّد','اتدفع']);
  A.ex.slice().sort((a,b)=>a.date<b.date?-1:1).forEach(x=>out.push([x.date,x.note||'',x.cat,x.amount,x.supplier||'',FROM[x.from]||x.from]));
  saveCsv('thrills-accounts-'+A.month+'.csv',out);
}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-aa]');if(!el)return;const t=T();if(!t)return;const {S,$,toast}=t;const a=el.dataset.aa;
  const rerender=()=>{if(S.view==='admin'&&$('#abody')&&TABS.indexOf(S.tab)>=0)$('#abody').innerHTML=tab(S.tab)};
  const setMonth=m=>{A.month=m;A.sal=null;rerender()};
  switch(a){
    case 'mprev':setMonth(shiftM(A.month,-1));break;
    case 'mnext':setMonth(shiftM(A.month,1));break;
    case 'xquick':e.preventDefault();await saveQuick();break;
    case 'xedit':xForm(el.dataset.id);break;
    case 'xsave':await saveX();break;
    case 'xdel':{const {wr,closeModal}=t;if(await wr(()=>S.db.doc('expenses/'+el.dataset.id).delete())){closeModal();toast('اتحذف')}}break;
    case 'xcat':A.cat=el.dataset.c;rerender();break;
    case 'csv':csv();break;
  }
});
document.addEventListener('submit',e=>{if(e.target.matches&&e.target.matches('[data-aa-form="xquick"]')){e.preventDefault();saveQuick()}});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-aa="xedit"]')){e.preventDefault();e.target.click()}});
document.addEventListener('change',async e=>{
  const x=e.target;if(!x||!x.dataset||!x.dataset.acfg)return;
  const t=T(),{S,wr,toast}=t;const k=x.dataset.acfg;let doc;
  if(k==='partners')doc={partners:Math.max(1,Math.min(20,Math.round(n(x.value))||1))};
  else if(k==='sales'){const raw=String(x.value).trim();doc={sales:{[A.month]:raw===''?firebase.firestore.FieldValue.delete():r2(n(raw))}}}
  else doc={[k]:x.value};
  x.blur();
  if(await wr(()=>S.db.doc('acfg/main').set(doc,{merge:true})))toast('اتحفظ');
});

window.ThrillsAcct={tab,clear,_t:{r2,pnl,salesOf}};
})();
