/* Thrills - المخزون والصلاحية.
   الباريستا (من التابلت) هو اللي بيسجّل استلام الخامات والهدر: يختار اسمه ورقمه السري، يدوس على الخامة، يكتب الكمية ويختار الصلاحية.
   المدير بيشوف الرصيد والصلاحية وكل الحركات (مين سجّل إيه وامتى) ويقدر يصحّح أو يمسح دفعة.
   الكميات بتتخزن بالوحدة الأساسية (جم / مل / حبة). inv_batches: دفعة لكل استلام. inv_moves: سجل ثابت. inv_cfg/main: الحد الأدنى وأيام التنبيه.
   قايمة الخامات للتابلت (من غير أسعار) بتتنسخ تلقائي من المدير في pub/_items. */
(function(){
'use strict';
const T=()=>window.__T;
const U={g:{k:'w',f:1,n:'جرام'},kg:{k:'w',f:1000,n:'كيلو'},ml:{k:'v',f:1,n:'مل'},l:{k:'v',f:1000,n:'لتر'},pc:{k:'p',f:1,n:'حبة'}};
const KU={w:['kg','g'],v:['l','ml'],p:['pc']};
const BASE={w:'جم',v:'مل',p:'حبة'};
const REASONS=['انتهت الصلاحية','وقعت / اتسكبت','جودة مش كويسة','غلط تحضير','أخرى'];
const EXPS=[['none','من غير صلاحية',null],['d3','+٣ أيام',3],['d7','+أسبوع',7],['d14','+أسبوعين',14],['d30','+شهر',30],['date','تاريخ تاني',-1]];
const DEF={alertDays:3};
const K={ings:[],batches:[],moves:null,cfg:{min:{},alert:{},pack:{}},unsubs:[],subUid:null,ok:{i:false,b:false},q:'',f:'all',kb:null,kUnsub:null,syncSig:''};
const KS={staffId:null,name:'',mode:'recv',q:'',item:null,unit:null,exp:'none',log:[]};

const AR='٠١٢٣٤٥٦٧٨٩';
const n=v=>{const x=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[٫,]/g,'.'));return isFinite(x)?x:0};
const nf=(x,d)=>Number(x).toLocaleString('ar-EG-u-nu-latn',{minimumFractionDigits:0,maximumFractionDigits:d==null?2:d});
const r3=x=>Math.round(x*1000)/1000;
const DAY=864e5;
const tsMs=v=>v&&v.toMillis?v.toMillis():(typeof v==='number'?v:0);
const todayK=()=>T().S.today;
const addK=(k,d)=>T().dkey(new Date(k+'T12:00:00').getTime()+d*DAY);
const dayStart=k=>new Date(k+'T00:00:00').getTime();
const daysTo=exp=>exp?Math.round((dayStart(exp)-dayStart(todayK()))/DAY):null;
function fmtQty(q,kind){
  q=r3(q);
  if(kind==='w'&&Math.abs(q)>=1000)return nf(q/1000,2)+' كجم';
  if(kind==='v'&&Math.abs(q)>=1000)return nf(q/1000,2)+' لتر';
  return nf(q,2)+' '+BASE[kind||'p'];
}
const alertDays=id=>{const a=K.cfg.alert&&K.cfg.alert[id];return a!=null&&a>=0?a:DEF.alertDays};

/* ---------- قايمة الخامات: للمدير من ingredients، وللتابلت من pub/_items ---------- */
/* عبوة الاستلام (زجاجة/كيس/علبة): من إعداد المدير، أو من حجم عبوة الشراء المسجّلة في الخامة */
function packFor(g){
  const kind=g.kind||'p';if(kind==='p')return null;
  const c=K.cfg.pack&&K.cfg.pack[g.id];
  if(c&&n(c.s)>0)return {n:c.n||'عبوة',s:n(c.s)};
  const u=U[g.buyUnit];const sz=u&&u.k===kind?n(g.buyQty)*u.f:0;
  return sz>0&&sz!==1000&&sz!==1?{n:'عبوة',s:sz}:null;
}
const itemsAdmin=()=>K.ings.map(g=>{const pk=packFor(g);return {id:g.id,name:g.name,kind:g.kind||'p',pn:pk?pk.n:'',ps:pk?pk.s:0,mn:n(K.cfg.min&&K.cfg.min[g.id])}});
function itemsPub(){const p=T().S.pub&&T().S.pub._items;return p&&Array.isArray(p.items)?p.items:[]}
const items=()=>K.ings.length?itemsAdmin():itemsPub();
const itemOf=id=>items().find(x=>x.id===id);

/* ---------- حسابات ---------- */
const openB=()=>(K.kb||K.batches).filter(b=>b.open!==false&&n(b.qtyLeft)>0);
const onHand=id=>openB().filter(b=>b.ingId===id).reduce((a,b)=>a+n(b.qtyLeft),0);
function nearest(id){return openB().filter(b=>b.ingId===id&&b.exp).sort((a,b)=>a.exp<b.exp?-1:1)[0]||null}
function state(id){
  const have=onHand(id),mn=n(K.cfg.min&&K.cfg.min[id]),nb=nearest(id),d=nb?daysTo(nb.exp):null;
  return {have,min:mn,low:mn>0&&have<mn,nb,d,expired:d!=null&&d<0,soon:d!=null&&d>=0&&d<=alertDays(id)};
}
function summary(){
  let low=0,soon=0,expired=0,counted=0;
  items().forEach(g=>{const s=state(g.id);if(s.have>0)counted++;if(s.low)low++});
  openB().forEach(b=>{if(!b.exp)return;const d=daysTo(b.exp);if(d<0)expired++;else if(d<=alertDays(b.ingId))soon++});
  return {items:items().length,counted,low,soon,expired};
}
/* للرئيسية: عدد اللي محتاج انتباه (الباتشات المنتهية وتحت الحد الأدنى) */
function attention(){const s=summary();return {low:s.low,soon:s.soon,expired:s.expired,total:s.low+s.soon+s.expired}}

/* ---------- بيانات المدير ---------- */
function sub(){
  const t=T(),S=t.S;const u=S.fbUser&&S.fbUser.uid;if(!S.db||!u||K.subUid===u)return;
  K.unsubs.forEach(f=>{try{f()}catch(e){}});K.unsubs=[];K.subUid=u;K.ok={i:false,b:false};
  const fail=()=>{t.toast('مقدرتش أحمّل المخزون. جرّب تاني')};
  K.unsubs.push(S.db.collection('ingredients').onSnapshot(q=>{K.ings=t.mapDocs(q).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));K.ok.i=true;syncItems();refresh()},()=>{K.ok.i=true;fail();refresh()}));
  K.unsubs.push(S.db.collection('inv_batches').where('open','==',true).onSnapshot(q=>{K.batches=t.mapDocs(q);K.ok.b=true;refresh()},()=>{K.ok.b=true;fail();refresh()}));
  K.unsubs.push(S.db.doc('inv_cfg/main').onSnapshot(s=>{const d=s.exists?s.data():{};K.cfg={min:d.min||{},alert:d.alert||{},pack:d.pack||{}};syncItems();refresh()},()=>{}));
}
function clear(){
  K.unsubs.forEach(f=>{try{f()}catch(e){}});K.unsubs=[];K.subUid=null;K.ings=[];K.batches=[];K.moves=null;K.cfg={min:{},alert:{},pack:{}};K.ok={i:false,b:false};K.syncSig='';
  kClose();
}
/* بيحدّث قايمة الخامات اللي بتظهر للتابلت (اسم + نوع بس) لو اتغيّرت */
function syncItems(){
  const t=T(),S=t.S;if(!S.isAdmin||!K.ings.length)return;
  const list=itemsAdmin(),sig=JSON.stringify(list);if(sig===K.syncSig)return;
  const cur=itemsPub();if(JSON.stringify(cur)===sig){K.syncSig=sig;return}
  K.syncSig=sig;
  S.db.doc('pub/_items').set({items:list,upd:Date.now()}).catch(()=>{K.syncSig=''});
}
function refresh(){
  const t=T();if(!t)return;const {S,$}=t;
  if(S.view!=='admin'||!$('#abody'))return;
  if(['stock','expiry','moves','home'].indexOf(S.tab)<0)return;
  if($('#abody .cloading')&&K.ok.i&&K.ok.b){$('#abody').innerHTML=tab(S.tab);return}
  fill();
}
function fill(){
  const {S,$}=T();
  if(S.tab==='stock'){const el=$('#stk-list');if(el)el.innerHTML=list();const tp=$('#stk-top');if(tp)tp.innerHTML=top()}
  else if(S.tab==='expiry'){const el=$('#abody');if(el&&!document.querySelector('#modal .sheet'))el.innerHTML=tabExpiry()}
  else if(S.tab==='home'&&window.ThrillsHome)window.ThrillsHome.refresh()
}
function ensure(){sub();return K.ok.i&&K.ok.b}

/* ---------- شاشات المدير ---------- */
function top(){
  const s=summary();
  return '<div class="tiles"><div class="stat"><b class="num">'+s.counted+'</b><span>خامة في المخزون</span></div>'+
    '<div class="stat '+(s.low?'warn':'ok')+'"><b class="num">'+s.low+'</b><span>تحت الحد الأدنى</span></div>'+
    '<div class="stat '+(s.soon?'warn':'ok')+'"><b class="num">'+s.soon+'</b><span>قربت تنتهي</span></div>'+
    '<div class="stat '+(s.expired?'bad':'ok')+'"><b class="num">'+s.expired+'</b><span>منتهية</span></div></div>';
}
function expPill(s){
  if(!s.nb)return '';const {esc}=T();
  if(s.expired)return '<span class="pill bad">منتهية من '+nf(-s.d,0)+' يوم</span>';
  if(s.soon)return '<span class="pill warn">تنتهي '+(s.d===0?'النهارده':'بعد '+nf(s.d,0)+' يوم')+'</span>';
  return '<span class="pill">أقرب صلاحية '+esc(s.nb.exp)+'</span>';
}
function list(){
  const {esc}=T();const q=T().norm(K.q);
  const rows=items().filter(g=>(!q||T().norm(g.name).includes(q))).map(g=>({g,s:state(g.id)}))
    .filter(x=>K.f==='all'?true:K.f==='low'?x.s.low:K.f==='exp'?(x.s.soon||x.s.expired):x.s.have>0);
  if(!rows.length)return '<div class="empty">'+(items().length?'مفيش خامة بالشكل ده':'ضيف الخامات الأول من "الخامات" في نفس القسم، والتابلت هيعرضها للباريستا لوحده.')+'</div>';
  return rows.map(({g,s})=>'<article class="item" data-sk="open" data-id="'+esc(g.id)+'" role="button" tabindex="0"><div class="who"><span class="av">'+esc(Array.from(g.name)[0]||'؟')+'</span><div><b>'+esc(g.name)+'</b>'+
    '<small>'+(s.min>0?'الحد الأدنى '+fmtQty(s.min,g.kind):'من غير حد أدنى')+'</small></div></div>'+
    '<div class="st"><b class="num">'+fmtQty(s.have,g.kind)+'</b>'+(s.low?'<span class="pill warn">ناقص</span>':'')+(s.have<=0&&!s.low?'<span class="pill">فاضي</span>':'')+expPill(s)+'</div></article>').join('');
}
function tab(name){
  sub();if(!(K.ok.i&&K.ok.b))return '<div class="empty cloading">جاري التحميل...</div>';
  return name==='expiry'?tabExpiry():name==='moves'?tabMoves():tabStock();
}
function tabStock(){
  const {esc}=T();
  return '<div id="stk-top">'+top()+'</div>'+
    '<div class="fnote">التسجيل بيعمله الباريستا من التابلت (زرار "استلام خامات"). هنا بتتابع الرصيد والحركات وتصحّح لو حصلت غلطة.</div>'+
    '<div class="ctrl"><button class="btn" data-sk="recv">+ استلام من عندي</button><button class="btn" data-sk="waste">تسجيل هدر</button></div>'+
    '<label class="search" style="max-width:none"><input id="stk-q" class="inp" type="search" autocomplete="off" placeholder="دوّر على خامة" value="'+esc(K.q)+'"></label>'+
    '<div class="chips">'+[['all','الكل'],['have','الموجود'],['low','ناقص'],['exp','صلاحية']].map(c=>'<button class="chip" data-sk="f" data-f="'+c[0]+'" aria-pressed="'+(K.f===c[0])+'">'+c[1]+'</button>').join('')+'</div>'+
    '<div class="list" id="stk-list">'+list()+'</div>';
}
function tabExpiry(){
  const {esc}=T();
  const bs=openB().filter(b=>b.exp).map(b=>({b,d:daysTo(b.exp)})).sort((a,c)=>a.d-c.d);
  const grp=(title,arr,cls)=>arr.length?'<section class="sec"><h3>'+title+' ('+arr.length+')</h3><div class="list">'+arr.map(({b,d})=>{
    const g=itemOf(b.ingId)||{kind:'p'};
    return '<article class="item"><div class="who"><div><b>'+esc(b.name||g.name||'?')+'</b><small>'+fmtQty(n(b.qtyLeft),g.kind)+' · استلام '+esc(b.recv||'')+(b.byName?' · '+esc(b.byName):'')+'</small></div></div>'+
      '<div class="st"><span class="pill '+cls+'">'+(d<0?'منتهية من '+nf(-d,0)+' يوم':d===0?'تنتهي النهارده':'بعد '+nf(d,0)+' يوم')+'</span><small>'+esc(b.exp)+'</small>'+
      (d<0?'<button class="btn sm bad" data-sk="discard" data-id="'+esc(b.id)+'">اعتبرها هدر</button>':'')+'</div></article>'}).join('')+'</div></section>':'';
  const exp=bs.filter(x=>x.d<0),soon=bs.filter(x=>x.d>=0&&x.d<=alertDays(x.b.ingId)),later=bs.filter(x=>x.d>alertDays(x.b.ingId)).slice(0,30);
  return '<div id="stk-top">'+top()+'</div>'+
    (bs.length?grp('منتهية',exp,'bad')+grp('قربت تنتهي',soon,'warn')+grp('لسه كويسة',later,''):'<div class="empty">مفيش دفعات بتاريخ صلاحية لسه. أول ما الباريستا يسجّل استلام بتاريخ انتهاء هتظهر هنا.</div>')+
    '<small class="muted">الحد الأدنى وأيام التنبيه بتتظبط من تفاصيل كل خامة في تبويب "المخزون".</small>';
}
const MT={recv:['استلام','ok'],waste:['هدر','bad'],adjust:['تصحيح','warn'],undo:['تراجع','']};
function loadMoves(){
  const t=T();if(K.moves!==null)return;K.moves=[];
  t.S.db.collection('inv_moves').orderBy('ts','desc').limit(80).get().then(q=>{K.moves=t.mapDocs(q);if(t.S.view==='admin'&&t.S.tab==='moves')t.$('#abody').innerHTML=tabMoves()}).catch(()=>{K.moves=[];t.toast('مقدرتش أحمّل الحركات')});
}
function tabMoves(){
  const {esc,fmtT,fmtDate,dkey}=T();loadMoves();
  const mv=K.moves||[];
  const row=m=>{const g=itemOf(m.ingId)||{kind:'p'};const ty=MT[m.type]||[m.type,''];const t=tsMs(m.ts);
    return '<article class="item"><div class="who" style="flex:1 1 220px"><div><b>'+esc(m.name||g.name||'?')+'</b><small>'+esc(m.byName||'—')+(t?' · '+esc(fmtDate(dkey(t)))+' '+esc(fmtT(t)):'')+(m.reason?' · '+esc(m.reason):'')+'</small></div></div>'+
      '<div class="st"><span class="pill '+ty[1]+'">'+ty[0]+'</span><b class="num">'+fmtQty(n(m.qty),g.kind)+'</b>'+(m.exp?'<small>ينتهي '+esc(m.exp)+'</small>':'')+'</div></article>'};
  return '<div class="fnote">آخر 80 حركة. كل حركة متسجّلة باسم اللي عملها ووقتها، ومحدش يقدر يعدّلها أو يمسحها.</div>'+
    '<div class="list">'+(mv.length?mv.map(row).join(''):'<div class="empty">'+(K.moves===null?'بيحمّل…':'مفيش حركات لسه.')+'</div>')+'</div>';
}

/* ---------- نوافذ المدير ---------- */
const ingOpts=sel=>items().map(g=>'<option value="'+T().esc(g.id)+'"'+(g.id===sel?' selected':'')+'>'+T().esc(g.name)+'</option>').join('');
const unitOpts=kind=>KU[kind||'p'].map(u=>'<option value="'+u+'">'+U[u].n+'</option>').join('');
function recvModal(pre){
  const {openModal}=T();
  if(!items().length){T().toast('ضيف الخامات الأول من قسم "الخامات"');return}
  const first=itemOf(pre)||items()[0];
  openModal('<h2>استلام بضاعة</h2>'+
    '<label class="f">الخامة<select id="sk-ing" class="inp">'+ingOpts(first.id)+'</select></label>'+
    '<div class="row2"><label class="f">الكمية<input id="sk-qty" class="inp num" type="number" inputmode="decimal" min="0" step="any" autocomplete="off"></label>'+
    '<label class="f">الوحدة<select id="sk-unit" class="inp">'+unitOpts(first.kind)+'</select></label></div>'+
    '<label class="f">تاريخ الانتهاء <small>(سيبه فاضي لو مالوش صلاحية)</small><input id="sk-exp" class="inp" type="date"></label>'+
    '<div class="err" id="sk-err"></div><div class="actions"><button class="btn pri" data-sk="recvsave">حفظ الاستلام</button><button class="btn" data-act="close">إلغاء</button></div>');
}
function wasteModal(pre){
  const {openModal}=T();
  const have=items().filter(g=>onHand(g.id)>0);
  if(!have.length){T().toast('مفيش رصيد في المخزون لتسجيل هدر');return}
  const first=have.find(g=>g.id===pre)||have[0];
  openModal('<h2>تسجيل هدر</h2>'+
    '<label class="f">الخامة<select id="sk-ing" class="inp">'+have.map(g=>'<option value="'+T().esc(g.id)+'"'+(g.id===first.id?' selected':'')+'>'+T().esc(g.name)+'</option>').join('')+'</select></label>'+
    '<div class="row2"><label class="f">الكمية<input id="sk-qty" class="inp num" type="number" inputmode="decimal" min="0" step="any" autocomplete="off"></label>'+
    '<label class="f">الوحدة<select id="sk-unit" class="inp">'+unitOpts(first.kind)+'</select></label></div>'+
    '<label class="f">السبب<select id="sk-rs" class="inp">'+REASONS.map(r=>'<option>'+r+'</option>').join('')+'</select></label>'+
    '<small class="muted" id="sk-have"></small><div class="err" id="sk-err"></div>'+
    '<div class="actions"><button class="btn pri" data-sk="wastesave">سجّل الهدر</button><button class="btn" data-act="close">إلغاء</button></div>');
  haveHint();
}
function haveHint(){
  const {$}=T();const el=$('#sk-have'),sel=$('#sk-ing');if(!el||!sel)return;const g=itemOf(sel.value);if(g)el.textContent='الموجود: '+fmtQty(onHand(g.id),g.kind);
}
function itemModal(id){
  const {openModal,esc,fmtT,fmtDate,dkey}=T();const g=itemOf(id);if(!g)return;
  const s=state(id),bs=openB().filter(b=>b.ingId===id).sort((a,b)=>(a.exp||'9999')<(b.exp||'9999')?-1:1);
  const mnU=g.kind==='w'?'kg':g.kind==='v'?'l':'pc',mnv=s.min>0?r3(s.min/U[mnU].f):'',pk0=(K.cfg.pack&&K.cfg.pack[id])||(g.ps>0?{s:g.ps,n:g.pn}:null);
  openModal('<h2>'+esc(g.name)+'</h2><p style="margin:0">الموجود: <b class="num">'+fmtQty(s.have,g.kind)+'</b></p>'+
    (bs.length?'<div class="list">'+bs.map(b=>{const t=tsMs(b.ts);return '<article class="item"><div class="who"><div><b class="num">'+fmtQty(n(b.qtyLeft),g.kind)+'</b><small>'+esc(b.recv||'')+(b.byName?' · '+esc(b.byName):'')+(t?' '+esc(fmtT(t)):'')+'</small></div></div><div class="st">'+(b.exp?'<span class="pill '+(daysTo(b.exp)<0?'bad':daysTo(b.exp)<=alertDays(id)?'warn':'')+'">'+esc(b.exp)+'</span>':'<span class="pill">من غير صلاحية</span>')+
      '<button class="btn sm" data-sk="fix" data-id="'+esc(b.id)+'">صحّح</button></div></article>'}).join('')+'</div>':'<div class="empty">مفيش دفعات.</div>')+
    '<div class="row2"><label class="f">الحد الأدنى ('+U[mnU].n+')<input id="sk-min" class="inp num" type="number" inputmode="decimal" min="0" step="any" value="'+(mnv===''?'':esc(mnv))+'"></label>'+
    '<label class="f">نبّهني قبل الانتهاء بـ (يوم)<input id="sk-al" class="inp num" type="number" inputmode="numeric" min="0" step="1" value="'+esc(alertDays(id))+'"></label></div>'+
    (g.kind==='w'||g.kind==='v'?'<div class="f" style="gap:6px"><span>عبوة الاستلام <small class="muted">(اللي الباريستا بيعدّها: زجاجة / كيس / علبة)</small></span><div class="row2"><input id="sk-pn" class="inp" autocomplete="off" placeholder="الاسم (زجاجة)" value="'+esc((K.cfg.pack&&K.cfg.pack[id]&&K.cfg.pack[id].n)||(g.pn||''))+'">'+
      '<div class="row2"><input id="sk-ps" class="inp num" type="number" inputmode="decimal" min="0" step="any" placeholder="حجمها" value="'+(pk0?esc(r3(pk0.s/U[mnU].f)):'')+'"><select class="inp" disabled><option>'+U[mnU].n+'</option></select></div></div><small class="muted">سيبها فاضية لو مفيش عبوة معيّنة.</small></div>':'')+
    '<div class="err" id="sk-err"></div><div class="actions"><button class="btn pri" data-sk="cfgsave" data-id="'+esc(id)+'">حفظ</button><button class="btn" data-act="close">إغلاق</button></div>');
}
function fixModal(batchId){
  const {openModal,esc}=T();const b=openB().find(x=>x.id===batchId);if(!b)return;const g=itemOf(b.ingId)||{kind:'p'};
  const u=g.kind==='w'?'kg':g.kind==='v'?'l':'pc';
  openModal('<h2>تصحيح دفعة '+esc(b.name||'')+'</h2><p style="margin:0" class="muted">الكمية الحالية: '+fmtQty(n(b.qtyLeft),g.kind)+'. اكتب الكمية الصح، أو امسح الدفعة لو اتسجّلت بالغلط.</p>'+
    '<label class="f">الكمية الصح ('+U[u].n+')<input id="sk-fixq" class="inp num" type="number" inputmode="decimal" min="0" step="any" value="'+r3(n(b.qtyLeft)/U[u].f)+'"></label>'+
    '<div class="err" id="sk-err"></div><div class="actions"><button class="btn pri" data-sk="fixsave" data-id="'+esc(batchId)+'" data-u="'+u+'">حفظ التصحيح</button><button class="btn bad" data-sk="fixdel" data-id="'+esc(batchId)+'">مسح الدفعة</button><button class="btn" data-act="close">إلغاء</button></div>');
}

/* ---------- كتابة (مشتركة بين المدير والتابلت) ---------- */
const who=()=>{const t=T(),S=t.S;if(KS.staffId&&S.view!=='admin')return {byId:KS.staffId,byName:KS.name};return {byId:'admin',byName:'المدير'}};
const batchesNow=()=>K.kb||K.batches;
async function doRecv(g,qty,exp,w){
  const t=T();const {S,wr,uid}=t;
  const bid=uid('b'),ts=firebase.firestore.FieldValue.serverTimestamp(),b=S.db.batch();
  b.set(S.db.doc('inv_batches/'+bid),{ingId:g.id,name:g.name,qty:r3(qty),qtyLeft:r3(qty),open:true,recv:todayK(),exp:exp||null,byId:w.byId,byName:w.byName,ts});
  b.set(S.db.doc('inv_moves/'+uid('m')),Object.assign({type:'recv',ingId:g.id,name:g.name,qty:r3(qty),batchId:bid,date:todayK(),exp:exp||null,byId:w.byId,byName:w.byName,ts}));
  const ok=await wr(()=>b.commit());return ok?bid:null;
}
/* بيصرف من الأقدم صلاحية الأول (FEFO) */
function plan(id,qty){
  const bs=openB().filter(b=>b.ingId===id).sort((a,b)=>((a.exp||'9999')<(b.exp||'9999')?-1:(a.exp||'9999')>(b.exp||'9999')?1:(a.recv<b.recv?-1:1)));
  let left=qty;const out=[];
  for(const b of bs){if(left<=0)break;const take=Math.min(left,n(b.qtyLeft));if(take<=0)continue;out.push({b,take});left=r3(left-take)}
  return {out,short:left>0?left:0};
}
async function writeOff(g,qty,reason,w){
  const t=T();const {S,wr,uid}=t;const p=plan(g.id,qty);
  if(p.short>0)return {ok:false,short:p.short};
  const b=S.db.batch(),ts=firebase.firestore.FieldValue.serverTimestamp();
  p.out.forEach(({b:bt,take})=>{const left=r3(n(bt.qtyLeft)-take);b.update(S.db.doc('inv_batches/'+bt.id),{qtyLeft:left,open:left>0})});
  b.set(S.db.doc('inv_moves/'+uid('m')),{type:'waste',ingId:g.id,name:g.name,qty:r3(qty),reason,date:todayK(),byId:w.byId,byName:w.byName,ts});
  return {ok:await wr(()=>b.commit())};
}

/* ---------- إجراءات المدير ---------- */
async function recvSave(){
  const {toast,closeModal,$}=T();
  const id=$('#sk-ing').value,g=itemOf(id),u=U[$('#sk-unit').value],qty=n($('#sk-qty').value);
  const err=m=>{$('#sk-err').textContent=m};
  if(!g)return err('اختار الخامة');if(!(qty>0))return err('اكتب الكمية');
  const exp=$('#sk-exp').value||null;if(exp&&exp<todayK())return err('تاريخ الانتهاء فات. راجع التاريخ');
  $('.sheet [data-sk="recvsave"]').disabled=true;
  const r=await doRecv(g,qty*u.f,exp,who());
  if(r){closeModal();toast('اتسجّل استلام '+g.name)}else{const bt=$('.sheet [data-sk="recvsave"]');if(bt)bt.disabled=false}
}
async function wasteSave(){
  const {toast,closeModal,$}=T();
  const id=$('#sk-ing').value,g=itemOf(id),u=U[$('#sk-unit').value],qty=r3(n($('#sk-qty').value)*u.f);
  const err=m=>{$('#sk-err').textContent=m};
  if(!g)return err('اختار الخامة');if(!(qty>0))return err('اكتب الكمية');
  if(qty>onHand(id))return err('الكمية أكتر من الموجود ('+fmtQty(onHand(id),g.kind)+')');
  const bt=$('.sheet [data-sk="wastesave"]');bt.disabled=true;
  const r=await writeOff(g,qty,$('#sk-rs').value,who());
  if(r.ok){closeModal();toast('اتسجّل هدر '+g.name)}else bt.disabled=false;
}
async function discard(batchId){
  const {toast}=T();const b=K.batches.find(x=>x.id===batchId);if(!b)return;const g=itemOf(b.ingId)||{id:b.ingId,name:b.name,kind:'p'};
  const r=await writeOff(g,n(b.qtyLeft),REASONS[0],who());if(r.ok)toast('اتحوّلت لهدر');
}
async function fixSave(id,u){
  const t=T();const {S,wr,toast,closeModal,$,uid}=t;const b=K.batches.find(x=>x.id===id);if(!b)return;
  const nq=r3(n($('#sk-fixq').value)*U[u].f);
  if(!(nq>=0))return;const old=n(b.qtyLeft);if(nq===old){closeModal();return}
  const ts=firebase.firestore.FieldValue.serverTimestamp(),bt=S.db.batch(),g=itemOf(b.ingId)||{id:b.ingId,name:b.name};
  bt.update(S.db.doc('inv_batches/'+id),{qtyLeft:nq,open:nq>0});
  bt.set(S.db.doc('inv_moves/'+uid('m')),{type:'adjust',ingId:g.id,name:g.name,qty:r3(nq-old),batchId:id,reason:'تصحيح من المدير',date:todayK(),byId:'admin',byName:'المدير',ts});
  if(await wr(()=>bt.commit())){K.moves=null;closeModal();toast('اتصحّحت')}
}
async function fixDel(id){
  const t=T();const {S,wr,toast,closeModal,$,uid}=t;const b=K.batches.find(x=>x.id===id);if(!b)return;
  const bt0=$('[data-sk="fixdel"]');
  if(bt0&&bt0.dataset.sure!=='1'){bt0.dataset.sure='1';bt0.textContent='دوس تاني للتأكيد';return}
  const ts=firebase.firestore.FieldValue.serverTimestamp(),bt=S.db.batch();
  bt.delete(S.db.doc('inv_batches/'+id));
  bt.set(S.db.doc('inv_moves/'+uid('m')),{type:'adjust',ingId:b.ingId,name:b.name,qty:-r3(n(b.qtyLeft)),batchId:id,reason:'مسح دفعة (اتسجّلت بالغلط)',date:todayK(),byId:'admin',byName:'المدير',ts});
  if(await wr(()=>bt.commit())){K.moves=null;closeModal();toast('اتمسحت')}
}
async function cfgSave(id){
  const {S,wr,toast,closeModal,$}=T();const g=itemOf(id);if(!g)return;
  const mnU=g.kind==='w'?'kg':g.kind==='v'?'l':'pc';
  const mn=r3(n($('#sk-min').value)*U[mnU].f),al=Math.max(0,Math.round(n($('#sk-al').value)));
  const min=Object.assign({},K.cfg.min),alert=Object.assign({},K.cfg.alert),pack=Object.assign({},K.cfg.pack);
  if(mn>0)min[id]=mn;else delete min[id];alert[id]=al;
  const ps=$('#sk-ps');if(ps){const sz=r3(n(ps.value)*U[mnU].f),pn=($('#sk-pn').value||'').trim().slice(0,20)||'عبوة';if(sz>0)pack[id]={n:pn,s:sz};else delete pack[id]}
  if(await wr(()=>S.db.doc('inv_cfg/main').set({min,alert,pack,updatedAt:Date.now()}))){K.cfg={min,alert,pack};syncItems();closeModal();toast('اتحفظ');fill()}
}

/* ================= شاشة الباريستا (التابلت) ================= */
function kSub(){
  const t=T(),S=t.S;if(K.kUnsub||!S.db||K.subUid)return;
  K.kb=K.kb||[];
  K.kUnsub=S.db.collection('inv_batches').where('open','==',true).onSnapshot(q=>{K.kb=t.mapDocs(q);if(document.getElementById('kv')&&!KS.item)kDraw()},()=>{});
}
function kClose(){if(K.kUnsub){try{K.kUnsub()}catch(e){}K.kUnsub=null}K.kb=null;KS.staffId=null;KS.item=null;KS.log=[]}
function kOpen(staffId,mode){
  const t=T(),st=t.S.staff.find(x=>x.id===staffId);if(!st)return;
  Object.assign(KS,{staffId,name:st.name,mode:mode==='waste'?'waste':'recv',q:'',item:null,unit:null,exp:'none',log:[]});
  kSub();
  t.openModal('<div id="kv"></div>','wide');kDraw();
}
function kModeBar(){
  return '<div class="chips" style="margin:0;flex-wrap:wrap;overflow:visible"><button class="chip" data-sk="k-mode" data-m="recv" aria-pressed="'+(KS.mode==='recv')+'">استلام</button><button class="chip" data-sk="k-mode" data-m="waste" aria-pressed="'+(KS.mode==='waste')+'">هدر</button></div>';
}
function kDraw(){
  const el=document.getElementById('kv');if(!el)return;
  const {esc}=T();
  if(!items().length){el.innerHTML='<h2>استلام خامات</h2><div class="empty">المدير لسه ماجهّزش قايمة الخامات. اطلب منه يفتح قسم "المخزون" مرة.</div><div class="actions"><button class="btn" data-act="close">إغلاق</button></div>';return}
  if(KS.item)return kItemView(el);
  const q=T().norm(KS.q);
  let rows=items().filter(g=>!q||T().norm(g.name).includes(q));
  if(KS.mode==='waste')rows=rows.filter(g=>onHand(g.id)>0);
  const log=KS.log.length?'<section class="sec"><h3>اتسجّل دلوقتي</h3><div class="list">'+KS.log.map((l,i)=>'<article class="item"><div class="who"><div><b>'+esc(l.name)+'</b><small>'+esc(l.txt)+'</small></div></div><div class="st">'+
    (l.bid&&Date.now()-l.at<200000&&!l.undone?'<button class="btn sm" data-sk="k-undo" data-i="'+i+'">تراجع</button>':(l.undone?'<span class="pill">اتلغى</span>':'<span class="pill ok">تم</span>'))+'</div></article>').join('')+'</div></section>':'';
  el.innerHTML='<h2>'+(KS.mode==='recv'?'استلام خامات':'تسجيل هدر')+'</h2><small class="muted">'+esc(KS.name)+'</small>'+kModeBar()+
    '<label class="search" style="max-width:none"><input id="k-q" class="inp" type="search" autocomplete="off" placeholder="دوّر على الخامة" value="'+esc(KS.q)+'"></label>'+
    '<div class="list kl">'+(rows.length?rows.map(g=>'<button class="item" data-sk="k-item" data-id="'+esc(g.id)+'" style="width:100%;min-height:56px;text-align:start"><div class="who"><span class="av">'+esc(Array.from(g.name)[0]||'؟')+'</span><div><b>'+esc(g.name)+'</b>'+(KS.mode==='waste'?'<small>الموجود '+fmtQty(onHand(g.id),g.kind)+'</small>':'')+'</div></div></button>').join(''):'<div class="empty">'+(KS.mode==='waste'?'مفيش خامة في المخزون تتسجّل هدر':'مفيش خامة بالاسم ده')+'</div>')+'</div>'+log+
    '<div class="kfoot"><button class="btn pri lg" data-act="close">تمام، خلصت</button></div>';
  const qi=document.getElementById('k-q');if(qi&&KS._focus){qi.focus();qi.setSelectionRange(qi.value.length,qi.value.length)}
}
function kUnits(g){
  const us=KU[g.kind||'p'].map(u=>({k:u,t:U[u].n,f:U[u].f}));
  if(g.ps>0)us.unshift({k:'pack',t:(g.pn||'عبوة')+' ('+fmtQty(g.ps,g.kind)+')',f:g.ps});
  return us;
}
function kItemView(el){
  const {esc}=T();const g=itemOf(KS.item);if(!g){KS.item=null;return kDraw()}
  const us=kUnits(g);if(!KS.unit||!us.some(u=>u.k===KS.unit))KS.unit=us[0].k;
  const recv=KS.mode==='recv';
  el.innerHTML='<h2>'+esc(g.name)+'</h2><small class="muted">'+(recv?'استلام':'هدر')+' · '+esc(KS.name)+(recv?'':' · الموجود '+fmtQty(onHand(g.id),g.kind))+'</small>'+
    '<label class="f">الكمية<input id="k-qty" class="inp num" type="number" inputmode="decimal" min="0" step="any" autocomplete="off" style="font-size:1.6rem;min-height:60px"></label>'+
    (us.length>1?'<div class="chips" id="k-units" style="margin:0;flex-wrap:wrap;overflow:visible">'+us.map(u=>'<button class="chip" data-sk="k-unit" data-u="'+u.k+'" aria-pressed="'+(KS.unit===u.k)+'" style="min-height:48px">'+esc(u.t)+'</button>').join('')+'</div>':'<div class="muted">الوحدة: '+esc(us[0].t)+'</div>')+
    (recv?'<div class="f" style="gap:6px"><span>تاريخ الانتهاء</span><div class="chips" id="k-exps" style="margin:0;flex-wrap:wrap;overflow:visible">'+EXPS.map(e=>'<button class="chip" data-sk="k-exp" data-e="'+e[0]+'" aria-pressed="'+(KS.exp===e[0])+'" style="min-height:48px">'+e[1]+'</button>').join('')+'</div>'+
      '<div id="k-datewrap"'+(KS.exp==='date'?'':' hidden')+'><input id="k-date" class="inp" type="date" min="'+todayK()+'" style="min-height:52px"></div>'+
      '<small class="muted" id="k-expnote">'+kExpNote()+'</small></div>':
      '<div class="f" style="gap:6px"><span>السبب</span><div class="chips" id="k-rss" style="margin:0;flex-wrap:wrap;overflow:visible">'+REASONS.map((r,i)=>'<button class="chip" data-sk="k-rs" data-r="'+i+'" aria-pressed="'+((KS.rs==null?0:KS.rs)===i)+'" style="min-height:48px">'+r+'</button>').join('')+'</div></div>')+
    '<div class="err" id="k-err"></div><div class="actions"><button class="btn pri" data-sk="k-save" style="min-height:56px;flex:1">'+(recv?'سجّل الاستلام':'سجّل الهدر')+'</button><button class="btn" data-sk="k-back" style="min-height:56px">رجوع</button></div>';
  const q=document.getElementById('k-qty');if(q&&!/iPad|iPhone|iPod/.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))q.focus();
}
/* تحديث الأزرار في مكانها من غير ما نعيد رسم الشاشة (بيمنع الوميض والتعليق وضياع الكمية) */
function pressOnly(box,btn){document.querySelectorAll(box+' .chip').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))}
function kExpNote(){
  const e=EXPS.find(x=>x[0]===KS.exp);if(!e)return '';
  if(e[2]>0)return 'هتنتهي يوم '+addK(todayK(),e[2]);
  if(KS.exp==='none')return 'مالهاش تاريخ انتهاء';return '';
}
function kExpValue(){
  const e=EXPS.find(x=>x[0]===KS.exp);if(!e||KS.exp==='none')return null;
  if(KS.exp==='date'){const d=document.getElementById('k-date');return d&&d.value?d.value:'?'}
  return addK(todayK(),e[2]);
}
async function kSave(){
  const t=T();const {toast,$}=t;const g=itemOf(KS.item);if(!g)return;
  const err=m=>{$('#k-err').textContent=m};
  const uu=kUnits(g).find(x=>x.k===KS.unit)||{f:1},qty=n($('#k-qty').value);if(!(qty>0))return err('اكتب الكمية');
  const base=r3(qty*uu.f);const w={byId:KS.staffId,byName:KS.name};
  const bt=$('[data-sk="k-save"]');bt.disabled=true;
  if(KS.mode==='recv'){
    const exp=kExpValue();if(exp==='?'){bt.disabled=false;return err('اختار تاريخ الانتهاء')}
    if(exp&&exp<todayK()){bt.disabled=false;return err('تاريخ الانتهاء فات')}
    const bid=await doRecv(g,base,exp,w);
    if(!bid){bt.disabled=false;return err('ماتسجّلش. جرّب تاني')}
    KS.log.unshift({name:g.name,txt:'استلام '+fmtQty(base,g.kind)+(exp?' · ينتهي '+exp:''),bid,at:Date.now(),ingId:g.id,qty:base});
  }else{
    if(base>onHand(g.id)){bt.disabled=false;return err('الكمية أكتر من الموجود ('+fmtQty(onHand(g.id),g.kind)+')')}
    const rs=REASONS[KS.rs==null?0:KS.rs];const r=await writeOff(g,base,rs,w);
    if(!r.ok){bt.disabled=false;return err('ماتسجّلش. جرّب تاني')}
    KS.log.unshift({name:g.name,txt:'هدر '+fmtQty(base,g.kind)+' · '+rs,at:Date.now()});
  }
  toast('اتسجّل ✓');KS.item=null;KS.exp='none';KS.q='';KS.rs=null;kDraw();
}
async function kUndo(i){
  const t=T();const {S,wr,toast,uid}=t;const l=KS.log[i];if(!l||!l.bid||l.undone)return;
  const g=itemOf(l.ingId);const ts=firebase.firestore.FieldValue.serverTimestamp(),b=S.db.batch();
  b.delete(S.db.doc('inv_batches/'+l.bid));
  b.set(S.db.doc('inv_moves/'+uid('m')),{type:'undo',ingId:l.ingId,name:l.name,qty:r3(l.qty),batchId:l.bid,date:todayK(),byId:KS.staffId,byName:KS.name,ts});
  if(await wr(()=>b.commit())){l.undone=true;toast('اتلغى');kDraw()}
}

/* ---------- أحداث ---------- */
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-sk]');if(!el)return;const t=T();if(!t)return;const {S,$}=t;
  switch(el.dataset.sk){
    case 'recv':recvModal(el.dataset.id);break;
    case 'waste':wasteModal(el.dataset.id);break;
    case 'recvsave':await recvSave();break;
    case 'wastesave':await wasteSave();break;
    case 'open':itemModal(el.dataset.id);break;
    case 'cfgsave':await cfgSave(el.dataset.id);break;
    case 'discard':await discard(el.dataset.id);break;
    case 'fix':fixModal(el.dataset.id);break;
    case 'fixsave':await fixSave(el.dataset.id,el.dataset.u);break;
    case 'fixdel':await fixDel(el.dataset.id);break;
    case 'f':K.f=el.dataset.f;if(S.tab==='stock')$('#abody').innerHTML=tabStock();break;
    /* التابلت */
    case 'k-open':whoOpenK();break;
    case 'k-mode':KS.mode=el.dataset.m;KS.item=null;KS.q='';kDraw();break;
    case 'k-item':KS.item=el.dataset.id;KS.unit=null;KS.exp='none';KS.rs=null;kDraw();break;
    case 'k-unit':KS.unit=el.dataset.u;pressOnly('#k-units',el);break;
    case 'k-exp':{KS.exp=el.dataset.e;pressOnly('#k-exps',el);const w=$('#k-datewrap');if(w)w.hidden=KS.exp!=='date';const nn=$('#k-expnote');if(nn)nn.textContent=kExpNote()}break;
    case 'k-rs':KS.rs=Number(el.dataset.r);pressOnly('#k-rss',el);break;
    case 'k-back':KS.item=null;kDraw();break;
    case 'k-save':await kSave();break;
    case 'k-undo':await kUndo(Number(el.dataset.i));break;
  }
});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-sk="open"]')){e.preventDefault();e.target.click()}});
document.addEventListener('input',e=>{
  if(e.target.id==='stk-q'){K.q=e.target.value;const el=document.getElementById('stk-list');if(el)el.innerHTML=list()}
  if(e.target.id==='k-q'){KS.q=e.target.value;KS._focus=true;kDraw();KS._focus=false}
});
document.addEventListener('change',e=>{
  const x=e.target;if(x.id!=='sk-ing')return;const g=itemOf(x.value);const u=document.getElementById('sk-unit');
  if(g&&u)u.innerHTML=unitOpts(g.kind);haveHint();
});
/* بعد الـ modal ما يتقفل نوقف اشتراك التابلت */
new MutationObserver(()=>{const m=document.getElementById('modal');if(m&&m.hidden&&K.kUnsub)kClose()}).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['hidden']});

/* الخامات اللي تحت الحد الأدنى (للموظف عند الانصراف). null = مفيش حدود أدنى متظبطة */
async function lowItems(){
  const t=T(),S=t.S,its=itemsPub().filter(g=>g.mn>0);if(!its.length||!S.db)return null;
  const q=await S.db.collection('inv_batches').where('open','==',true).get();
  const bs=t.mapDocs(q).filter(b=>b.open!==false&&n(b.qtyLeft)>0);
  return its.map(g=>({name:g.name,have:bs.filter(b=>b.ingId===g.id).reduce((a,b)=>a+n(b.qtyLeft),0),mn:g.mn,kind:g.kind||'p'})).filter(x=>x.have<x.mn).map(x=>({name:x.name,txt:x.have<=0?'خلصت':'فاضل '+fmtQty(x.have,x.kind)}));
}
function whoOpenK(){window.ThrillsX&&window.ThrillsX.whoOpen('inv')}
window.ThrillsStock={tab,clear,sub,ensure,attention,summary,kioskOpen:kOpen,lowItems,hasItems:()=>itemsPub().length>0,_t:{plan,state,K,KS,onHand,itemsPub}};
})();
