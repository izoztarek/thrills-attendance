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
const nf=(x,d)=>Number(x).toLocaleString(window.TLOC,{minimumFractionDigits:0,maximumFractionDigits:d==null?2:d});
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
  const fail=()=>{if(K.failShown)return;K.failShown=true;t.toast('مقدرتش أحمّل المخزون. جرّب تاني')};
  K.unsubs.push(S.db.collection('ingredients').onSnapshot(q=>{K.ings=t.mapDocs(q).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));K.ok.i=true;syncItems();refresh()},()=>{K.ok.i=true;fail();refresh()}));
  K.unsubs.push(S.db.collection('inv_batches').where('open','==',true).onSnapshot(q=>{K.batches=t.mapDocs(q);K.ok.b=true;refresh()},()=>{K.ok.b=true;fail();refresh()}));
  K.unsubs.push(S.db.doc('inv_cfg/main').onSnapshot(s=>{const d=s.exists?s.data():{};K.cfg={min:d.min||{},alert:d.alert||{},pack:d.pack||{},sup:d.sup||{}};syncItems();refresh()},()=>{}));
}
function clear(){
  K.unsubs.forEach(f=>{try{f()}catch(e){}});K.unsubs=[];K.subUid=null;K.ings=[];K.batches=[];K.moves=null;K.cfg={min:{},alert:{},pack:{},sup:{}};K.ok={i:false,b:false};K.syncSig='';
  kClose(true);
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
  if(['stock','expiry','moves','home','count','po'].indexOf(S.tab)<0)return;
  if(S.tab==='count'||S.tab==='po'){if($('#abody .cloading')&&K.ok.i&&K.ok.b)$('#abody').innerHTML=tab(S.tab);return}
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
  return name==='expiry'?tabExpiry():name==='moves'?tabMoves():name==='count'?tabCount():name==='po'?tabPO():tabStock();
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
  return '<div id="stk-top">'+top()+'</div>'+exPanel()+
    (bs.length?grp('منتهية',exp,'bad')+grp('قربت تنتهي',soon,'warn')+grp('لسه كويسة',later,''):'<div class="empty">مفيش دفعات بتاريخ صلاحية لسه. أول ما الباريستا يسجّل استلام بتاريخ انتهاء هتظهر هنا.</div>')+
    '<small class="muted">الحد الأدنى وأيام التنبيه بتتظبط من تفاصيل كل خامة في تبويب "المخزون".</small>';
}
const MT={recv:['استلام','ok'],waste:['هدر','bad'],adjust:['تصحيح','warn'],undo:['تراجع',''],used:['استُخدمت قبل الانتهاء','ok']};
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

/* ================= الجرد، تقرير الهدر، وأوامر الشراء (المدير) ================= */
const CT={on:false,vals:{},q:'',counts:null,wm:'',waste:null,wLoading:false};
const PO={list:null,d:null,busy:false};
const dispU=k=>k==='w'?{n:'كجم',f:1000}:k==='v'?{n:'لتر',f:1000}:{n:'حبة',f:1};
const ingOf=id=>K.ings.find(g=>g.id===id);
function perBase(id){const g=ingOf(id);if(!g)return 0;const u=U[g.buyUnit];const q=u?n(g.buyQty)*u.f:0;return q>0?n(g.buyPrice)/q:0}
const egp=x=>nf(Math.round(x*100)/100,2)+' ج';
function redrawTab(name){const {S,$}=T();if(S.view==='admin'&&S.tab===name&&$('#abody')&&!document.querySelector('#modal .sheet'))$('#abody').innerHTML=name==='count'?tabCount():tabPO()}
const curMonth=()=>todayK().slice(0,7);
const monthRange=m=>{const p=m.split('-').map(Number);return [m+'-01',m+'-'+String(new Date(p[0],p[1],0).getDate()).padStart(2,'0')]};
const shiftMonth=(m,d)=>{const p=m.split('-').map(Number);const x=new Date(p[0],p[1]-1+d,1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')};
const monthLabel=m=>{const p=m.split('-').map(Number);return new Date(p[0],p[1]-1,1).toLocaleDateString(window.TLOC,{month:'long',year:'numeric'})};

function loadCounts(){
  const t=T();if(CT.counts!==null)return;CT.counts=[];
  t.S.db.collection('inv_counts').orderBy('ts','desc').limit(12).get().then(q=>{CT.counts=t.mapDocs(q);redrawTab('count')}).catch(()=>{CT.counts=[]});
}
function loadWaste(){
  const t=T();if(!CT.wm)CT.wm=curMonth();const m=CT.wm;
  if(CT.waste&&CT.waste.month===m||CT.wLoading)return;CT.wLoading=true;const [a,b]=monthRange(m);
  t.S.db.collection('inv_moves').where('date','>=',a).where('date','<=',b).get().then(q=>{
    CT.waste={month:m,rows:t.mapDocs(q).filter(x=>x.type==='waste')};CT.wLoading=false;redrawTab('count');
  }).catch(()=>{CT.waste={month:m,rows:[]};CT.wLoading=false});
}
function wasteReport(){
  const {esc,monthStepper}=T();loadWaste();const m=CT.wm||curMonth();
  const head='<div class="ctrl stp-row">'+monthStepper(m,monthLabel(m),'data-sk="wm-prev"','data-sk="wm-next"','data-sk="wm-pick"')+'</div>';
  if(!CT.waste||CT.waste.month!==m)return '<section class="sec"><h3>تقرير الهدر</h3>'+head+'<div class="empty">بيحمّل…</div></section>';
  const rows=CT.waste.rows,byR={},byI={};let tot=0;
  rows.forEach(x=>{const v=n(x.qty)*perBase(x.ingId);tot+=v;const r=x.reason||'أخرى';(byR[r]=byR[r]||{v:0,c:0});byR[r].v+=v;byR[r].c++;const k=x.ingId;(byI[k]=byI[k]||{name:x.name||'?',v:0,q:0,kind:(itemOf(k)||{}).kind||'p'});byI[k].v+=v;byI[k].q+=n(x.qty)});
  const rs=Object.keys(byR).sort((a,b)=>byR[b].v-byR[a].v),is=Object.keys(byI).sort((a,b)=>byI[b].v-byI[a].v).slice(0,6);
  const row=(l,v)=>'<div class="sr"><span>'+l+'</span><b class="num">'+v+'</b></div>';
  return '<section class="sec"><h3>تقرير الهدر</h3>'+head+
    '<div class="tiles"><div class="stat '+(tot>0?'bad':'ok')+'"><b class="num">'+nf(Math.round(tot))+'</b><span>قيمة الهدر (ج)</span></div><div class="stat"><b class="num">'+rows.length+'</b><span>عدد مرات الهدر</span></div></div>'+
    (rows.length?'<h4 style="margin:10px 0 4px">حسب السبب</h4>'+rs.map(r=>row(esc(r)+' <small class="muted">('+byR[r].c+')</small>',egp(byR[r].v))).join('')+
      '<h4 style="margin:10px 0 4px">أكتر خامات اتهدرت</h4>'+is.map(k=>row(esc(byI[k].name)+' <small class="muted">'+fmtQty(byI[k].q,byI[k].kind)+'</small>',egp(byI[k].v))).join('')+
      '<small class="muted">القيمة = الكمية × سعر شراء الخامة المسجّل في "الخامات".</small>':'<div class="muted">مفيش هدر متسجّل في الشهر ده.</div>')+'</section>';
}
function tabCount(){
  const {esc,fmtDate}=T();loadCounts();
  if(CT.on)return countForm();
  const hist=(CT.counts||[]).map(c=>'<article class="item rc" data-sk="ct-view" data-id="'+esc(c.id)+'" role="button" tabindex="0"><div class="who"><div><b>'+esc(fmtDate(c.date))+'</b><small class="muted">'+nf(c.n||0,0)+' خامة اتعدّت'+(c.by?' · '+esc(c.by):'')+'</small></div></div>'+
    '<div class="st"><span class="pill '+(n(c.varVal)<0?'bad':n(c.varVal)>0?'warn':'ok')+'">'+(n(c.varVal)===0?'مظبوط':(n(c.varVal)<0?'عجز ':'زيادة ')+egp(Math.abs(n(c.varVal))))+'</span></div></article>').join('');
  return '<div class="fnote">الجرد: بتعدّ الكميات الفعلية على الرف، والنظام بيقارنها بالرصيد وبيصحّحه، وبيطلعلك قيمة العجز أو الزيادة.</div>'+
    '<div class="ctrl"><button class="btn pri" data-sk="ct-start">+ ابدأ جرد جديد</button></div>'+
    '<section class="sec"><h3>آخر الجردات</h3><div class="list">'+(hist||'<div class="empty">'+(CT.counts===null?'بيحمّل…':'لسه ما عملتش جرد.')+'</div>')+'</div></section>'+wasteReport();
}
function ctRow(g){
  const {esc}=T();const d=dispU(g.kind),v=CT.vals[g.id];
  return '<article class="item cnt"><div class="who"><span class="av">'+esc(Array.from(g.name)[0]||'؟')+'</span><div><b>'+esc(g.name)+'</b><small class="muted">على النظام: '+fmtQty(onHand(g.id),g.kind)+'</small></div></div>'+
    '<div class="st"><span class="pill" id="cd-'+esc(g.id)+'">'+ctDiffTxt(g,v).t+'</span><label class="cnt-in"><input class="inp num" type="number" inputmode="decimal" min="0" step="any" data-ct="'+esc(g.id)+'" placeholder="الفعلي" value="'+(v==null?'':esc(v))+'" aria-label="الكمية الفعلية من '+esc(g.name)+'"><small>'+d.n+'</small></label></div></article>';
}
function ctDiffTxt(g,v){
  if(v==null||v==='')return {t:'',c:''};
  const d=dispU(g.kind),diff=r3(n(v)*d.f-onHand(g.id));
  return diff===0?{t:'مظبوط',c:'ok'}:{t:(diff<0?'ناقص ':'زيادة ')+fmtQty(Math.abs(diff),g.kind),c:diff<0?'bad':'warn'};
}
function ctList(){
  const q=T().norm(CT.q);const rs=items().filter(g=>!q||T().norm(g.name).includes(q));
  return rs.map(ctRow).join('')||'<div class="empty">مفيش خامة بالاسم ده</div>';
}
function countForm(){
  const {esc}=T();const done=Object.keys(CT.vals).filter(k=>CT.vals[k]!=='').length;
  if(!items().length)return '<div class="empty">ضيف الخامات الأول من قسم "الخامات".</div><div class="ctrl"><button class="btn" data-sk="ct-cancel">رجوع</button></div>';
  return '<div class="fnote">اكتب الكمية الفعلية اللي عدّيتها لكل خامة. الخامة اللي تسيبها فاضية مش هتتغيّر.</div>'+
    '<label class="search" style="max-width:none"><input id="ct-q" class="inp" type="search" autocomplete="off" placeholder="دوّر على خامة" value="'+esc(CT.q)+'"></label>'+
    '<div class="list" id="ct-list">'+ctList()+'</div>'+
    '<div class="actions stickybar"><button class="btn pri" data-sk="ct-review">راجع واحفظ (<span id="ct-n">'+done+'</span>)</button><button class="btn" data-sk="ct-cancel">إلغاء</button></div>';
}
function ctCalc(){
  const lines=[];let varVal=0;
  Object.keys(CT.vals).forEach(id=>{const v=CT.vals[id];const g=itemOf(id);if(v===''||!g)return;
    const d=dispU(g.kind),sys=r3(onHand(id)),cnt=r3(n(v)*d.f),diff=r3(cnt-sys),val=r3(diff*perBase(id));lines.push({id,name:g.name,kind:g.kind||'p',sys,cnt,diff,val});varVal+=val});
  return {lines,varVal:r3(varVal)};
}
function ctReview(){
  const {openModal,esc,toast}=T();const c=ctCalc();
  if(!c.lines.length){toast('اكتب كمية فعلية لخامة واحدة على الأقل');return}
  const bad=c.lines.filter(l=>l.diff!==0);
  openModal('<h2>مراجعة الجرد</h2><div class="tiles"><div class="stat"><b class="num">'+c.lines.length+'</b><span>خامة اتعدّت</span></div><div class="stat '+(bad.length?'warn':'ok')+'"><b class="num">'+bad.length+'</b><span>فيها فرق</span></div>'+
    '<div class="stat '+(c.varVal<0?'bad':c.varVal>0?'warn':'ok')+'"><b class="num">'+nf(Math.round(c.varVal))+'</b><span>قيمة الفرق (ج)</span></div></div>'+
    '<div class="list">'+(bad.map(l=>'<div class="item"><div class="who"><div><b>'+esc(l.name)+'</b><small class="muted">نظام '+fmtQty(l.sys,l.kind)+' · فعلي '+fmtQty(l.cnt,l.kind)+'</small></div></div><div class="st"><span class="pill '+(l.diff<0?'bad':'warn')+'">'+(l.diff<0?'ناقص ':'زيادة ')+fmtQty(Math.abs(l.diff),l.kind)+'</span></div></div>').join('')||'<div class="empty">كل الخامات اللي عدّيتها مظبوطة</div>')+'</div>'+
    '<small class="muted">الاعتماد هيصحّح الرصيد في المخزون (الناقص بيتخصم من الأقدم صلاحية، والزيادة بتتسجّل كدفعة من غير صلاحية) والجرد بيتحفظ في السجل.</small>'+
    '<div class="actions"><button class="btn pri" data-sk="ct-save">اعتمد الجرد</button><button class="btn" data-act="close">رجوع</button></div>');
}
async function ctSave(){
  const t=T();const {S,wr,toast,closeModal,uid}=t;const c=ctCalc();if(!c.lines.length)return;
  const bt=document.querySelector('[data-sk="ct-save"]');if(bt)bt.disabled=true;
  const ts=firebase.firestore.FieldValue.serverTimestamp(),ops=[];
  c.lines.forEach(l=>{
    if(l.diff<0){
      plan(l.id,-l.diff).out.forEach(({b:bt2,take})=>{const left=r3(n(bt2.qtyLeft)-take);ops.push(b=>b.update(S.db.doc('inv_batches/'+bt2.id),{qtyLeft:left,open:left>0}))});
      ops.push(b=>b.set(S.db.doc('inv_moves/'+uid('m')),{type:'adjust',ingId:l.id,name:l.name,qty:l.diff,reason:'فرق جرد',date:todayK(),byId:'admin',byName:'المدير',ts}));
    }else if(l.diff>0){
      const bid=uid('b');
      ops.push(b=>b.set(S.db.doc('inv_batches/'+bid),{ingId:l.id,name:l.name,qty:l.diff,qtyLeft:l.diff,open:true,recv:todayK(),exp:null,byId:'admin',byName:'المدير',ts}));
      ops.push(b=>b.set(S.db.doc('inv_moves/'+uid('m')),{type:'adjust',ingId:l.id,name:l.name,qty:l.diff,batchId:bid,reason:'زيادة جرد',date:todayK(),byId:'admin',byName:'المدير',ts}));
    }
  });
  ops.push(b=>b.set(S.db.doc('inv_counts/'+uid('c')),{date:todayK(),by:'المدير',n:c.lines.length,varVal:c.varVal,lines:c.lines,ts}));
  for(let i=0;i<ops.length;i+=400){
    const b=S.db.batch();ops.slice(i,i+400).forEach(f=>f(b));
    if(!(await wr(()=>b.commit()))){if(bt)bt.disabled=false;return}
  }
  CT.on=false;CT.vals={};CT.q='';CT.counts=null;K.moves=null;closeModal();toast('اتعمل الجرد وصُحّح الرصيد');redrawTab('count');
}
function ctView(id){
  const {openModal,esc,fmtDate}=T();const c=(CT.counts||[]).find(x=>x.id===id);if(!c)return;
  openModal('<h2>جرد '+esc(fmtDate(c.date))+'</h2><div class="tiles"><div class="stat"><b class="num">'+nf(c.n||0,0)+'</b><span>خامة</span></div><div class="stat '+(n(c.varVal)<0?'bad':n(c.varVal)>0?'warn':'ok')+'"><b class="num">'+nf(Math.round(n(c.varVal)))+'</b><span>قيمة الفرق (ج)</span></div></div>'+
    '<div class="list">'+(c.lines||[]).map(l=>'<div class="item"><div class="who"><div><b>'+esc(l.name)+'</b><small class="muted">نظام '+fmtQty(l.sys,l.kind)+' · فعلي '+fmtQty(l.cnt,l.kind)+'</small></div></div><div class="st"><span class="pill '+(l.diff<0?'bad':l.diff>0?'warn':'ok')+'">'+(l.diff===0?'مظبوط':(l.diff<0?'ناقص ':'زيادة ')+fmtQty(Math.abs(l.diff),l.kind))+'</span></div></div>').join('')+'</div><div class="actions"><button class="btn" data-act="close">قفل</button></div>');
}

/* ---------- أوامر الشراء ---------- */
const POST={draft:['مسودة',''],sent:['اتبعت','warn'],received:['اتسلّم','ok']};
function loadPO(force){
  const t=T();if(PO.list!==null&&!force)return;PO.list=PO.list||[];
  t.S.db.collection('purchase_orders').orderBy('created','desc').limit(40).get().then(q=>{PO.list=t.mapDocs(q);redrawTab('po')}).catch(()=>{});
}
const poTotal=lines=>(lines||[]).reduce((a,l)=>a+n(l.qty)*perBase(l.ingId),0);
function tabPO(){
  const {esc,fmtDate,dkey}=T();loadPO();
  const rows=(PO.list||[]).map(p=>{const st=POST[p.status]||POST.draft,tot=poTotal(p.lines);
    return '<article class="item rc" data-sk="po-open" data-id="'+esc(p.id)+'" role="button" tabindex="0"><div class="who"><div><b>'+esc(p.supplier||'من غير مورّد')+'</b><small class="muted">'+esc(fmtDate(p.date||dkey(p.created||Date.now())))+' · '+(p.lines||[]).length+' صنف'+(tot>0?' · تقديري '+egp(tot):'')+'</small></div></div><div class="st"><span class="pill '+st[1]+'">'+st[0]+'</span></div></article>'}).join('');
  return '<div class="fnote">أوامر الشراء بتتجهّز من الخامات اللي نزلت تحت الحد الأدنى، بتتقسّم على الموردين، وتتبعت واتساب. لما البضاعة توصل علّمها "اتسلّم" وهيتسجّل مصروف.</div>'+
    '<div class="ctrl"><button class="btn pri" data-sk="po-auto">+ أمر من النواقص</button><button class="btn" data-sk="po-new">+ أمر يدوي</button></div>'+
    '<div class="list">'+(rows||'<div class="empty">'+(PO.list===null?'بيحمّل…':'مفيش أوامر شراء لسه.')+'</div>')+'</div>';
}
function supplierOf(id){const g=ingOf(id);return (g&&g.supplier)||''}
function suggestQty(id){
  const g=itemOf(id),mn=g?g.mn:0,have=onHand(id);let need=Math.max(0,mn*2-have);const pk=g&&g.ps>0?g.ps:0;
  if(pk>0)need=Math.ceil(need/pk)*pk;return r3(need);
}
async function poAuto(){
  const t=T();const {S,wr,toast,uid}=t;
  const low=items().filter(g=>g.mn>0&&onHand(g.id)<g.mn);
  if(!low.length){toast('مفيش خامات تحت الحد الأدنى. اضبط "الحد الأدنى" لكل خامة من تبويب المخزون');return}
  const groups={};low.forEach(g=>{const s=supplierOf(g.id);(groups[s]=groups[s]||[]).push({ingId:g.id,name:g.name,kind:g.kind||'p',qty:suggestQty(g.id)})});
  const b=S.db.batch(),sup=K.cfg.sup||{};
  Object.keys(groups).forEach(s=>b.set(S.db.doc('purchase_orders/'+uid('po')),{supplier:s,phone:(sup[s]&&sup[s].phone)||'',status:'draft',lines:groups[s],note:'',date:todayK(),created:Date.now()}));
  if(await wr(()=>b.commit())){PO.list=null;toast('اتجهّز '+Object.keys(groups).length+' أمر شراء');redrawTab('po')}
}
function poNew(){PO.d={id:null,supplier:'',phone:'',status:'draft',lines:[],note:'',date:todayK(),created:Date.now()};poModal()}
function poOpen(id){const p=(PO.list||[]).find(x=>x.id===id);if(!p)return;PO.d=JSON.parse(JSON.stringify(p));poModal()}
function poText(p){
  const S=T().S;const shop=(S.cfg&&S.cfg.shopName)||'المحل';
  const ls=(p.lines||[]).filter(l=>n(l.qty)>0).map(l=>'- '+l.name+': '+nf(n(l.qty)/dispU(l.kind).f,2)+' '+dispU(l.kind).n).join('\n');
  return 'طلب شراء من '+shop+'\nالتاريخ: '+p.date+(p.supplier?'\nالمورّد: '+p.supplier:'')+'\n\n'+ls+(p.note?'\n\nملاحظة: '+p.note:'')+'\n\nشكراً';
}
function poModal(){
  const {openModal,esc}=T();const p=PO.d;if(!p)return;const ro=p.status==='received';
  const sups=Array.from(new Set(K.ings.map(g=>g.supplier).filter(Boolean)));
  const lines=(p.lines||[]).map((l,i)=>{const d=dispU(l.kind);return '<div class="item po-l"><div class="who"><div><b>'+esc(l.name)+'</b><small class="muted">'+(perBase(l.ingId)>0?egp(n(l.qty)*perBase(l.ingId)):'')+'</small></div></div><div class="st"><label class="cnt-in"><input class="inp num" type="number" inputmode="decimal" min="0" step="any" data-pl="'+i+'" value="'+r3(n(l.qty)/d.f)+'"'+(ro?' disabled':'')+'><small>'+d.n+'</small></label>'+(ro?'':'<button class="btn sm bad" data-sk="po-del" data-i="'+i+'" aria-label="شيل">✕</button>')+'</div></div>'}).join('');
  const addOpts=items().map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('');
  openModal('<h2>'+(p.id?'أمر شراء':'أمر شراء جديد')+' <span class="pill '+(POST[p.status]||POST.draft)[1]+'">'+(POST[p.status]||POST.draft)[0]+'</span></h2>'+
    '<div class="row2"><label class="f">المورّد<input id="po-sup" class="inp" list="po-sups" maxlength="60" value="'+esc(p.supplier||'')+'"'+(ro?' disabled':'')+'><datalist id="po-sups">'+sups.map(s=>'<option value="'+esc(s)+'">').join('')+'</datalist></label>'+
    '<label class="f">واتساب المورّد<input id="po-ph" class="inp" type="tel" inputmode="tel" dir="ltr" maxlength="20" value="'+esc(p.phone||'')+'"'+(ro?' disabled':'')+'></label></div>'+
    '<div class="list">'+(lines||'<div class="empty">ضيف خامات للأمر</div>')+'</div>'+
    (ro?'':'<div class="row2"><label class="f">إضافة خامة<select id="po-add" class="inp"><option value="">اختار…</option>'+addOpts+'</select></label></div>')+
    '<label class="f">ملاحظة<input id="po-note" class="inp" maxlength="150" value="'+esc(p.note||'')+'"'+(ro?' disabled':'')+'></label>'+
    '<div class="sr big"><span>التكلفة التقديرية</span><b class="num" id="po-tot">'+egp(poTotal(p.lines))+'</b></div>'+
    (p.status==='sent'?'<label class="f">المبلغ الفعلي (ج) <small>اللي اتدفع لما البضاعة وصلت</small><input id="po-act" class="inp num" type="number" inputmode="decimal" min="0" step="any" value="'+Math.round(poTotal(p.lines)||0)+'"></label>':'')+
    (p.status==='received'?'<div class="fnote" style="background:var(--ok-bg);color:var(--ok)">اتسلّم'+(p.amount?' بمبلغ '+egp(n(p.amount)):'')+' واتسجّل في المصروفات.</div>':'')+
    '<div class="err" id="po-err"></div><div class="actions">'+
    (ro?'':'<button class="btn pri" data-sk="po-save">حفظ</button><button class="btn" data-sk="po-wa">واتساب</button><button class="btn" data-sk="po-copy">نسخ النص</button>')+
    (p.status==='draft'&&p.id?'<button class="btn" data-sk="po-sent">علّم إنه اتبعت</button>':'')+(p.status==='sent'?'<button class="btn ok" data-sk="po-recv">استلمت</button>':'')+
    '<button class="btn" data-act="close">قفل</button>'+(p.id&&!ro?'<button class="btn bad sm" data-sk="po-rm" style="margin-inline-start:auto">مسح</button>':'')+'</div>');
}
function poRead(){
  const {$}=T();const p=PO.d;if(!p)return;
  const s=$('#po-sup'),ph=$('#po-ph'),nt=$('#po-note');if(s)p.supplier=s.value.trim();if(ph)p.phone=ph.value.trim();if(nt)p.note=nt.value.trim();
  document.querySelectorAll('[data-pl]').forEach(i=>{const l=p.lines[Number(i.dataset.pl)];if(l)l.qty=r3(n(i.value)*dispU(l.kind).f)});
}
async function poSave(status,extra){
  const t=T();const {S,$,wr,toast,closeModal,uid}=t;poRead();const p=PO.d;if(!p)return false;
  const err=m=>{const e=$('#po-err');if(e)e.textContent=m;return false};
  p.lines=(p.lines||[]).filter(l=>n(l.qty)>0);
  if(!p.lines.length)return err('ضيف خامة واحدة على الأقل بكمية');
  const id=p.id||uid('po'),doc={supplier:p.supplier,phone:p.phone,status:status||p.status,lines:p.lines,note:p.note,date:p.date,created:p.created||Date.now()};
  if(extra)Object.assign(doc,extra);
  const b=S.db.batch();b.set(S.db.doc('purchase_orders/'+id),doc);
  if(p.supplier&&p.phone){const sup=Object.assign({},K.cfg.sup||{});if(!sup[p.supplier]||sup[p.supplier].phone!==p.phone){sup[p.supplier]={phone:p.phone};b.set(S.db.doc('inv_cfg/main'),{sup},{merge:true});K.cfg.sup=sup}}
  if(status==='received'&&extra&&n(extra.amount)>0)b.set(S.db.doc('expenses/'+uid('ex')),{date:todayK(),branch:((S.cfg&&S.cfg.branches)||[])[0]?S.cfg.branches[0].id:'',cat:'خامات ومشتريات',amount:r3(n(extra.amount)),supplier:p.supplier||'',note:'أمر شراء',from:'drawer',poId:id,by:(S.fbUser&&S.fbUser.email)||'',ts:firebase.firestore.FieldValue.serverTimestamp()});
  if(await wr(()=>b.commit())){p.id=id;PO.list=null;return true}
  return false;
}
function waLink(p){
  let ph=String(p.phone||'').replace(/[^\d+]/g,'').replace(/^\+/,'');if(/^0\d{10}$/.test(ph))ph='20'+ph.slice(1);
  return 'https://wa.me/'+ph+'?text='+encodeURIComponent(poText(p));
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
  K.kUnsub=S.db.collection('inv_batches').where('open','==',true).onSnapshot(q=>{K.kb=t.mapDocs(q);exRefresh();if(document.getElementById('kv')&&!KS.item)kDraw()},()=>{});
}
function kClose(full){if(full&&K.kUnsub){try{K.kUnsub()}catch(e){}K.kUnsub=null;K.kb=null}KS.staffId=null;KS.item=null;KS.log=[]}
function kOpen(staffId,mode){
  const t=T(),st=t.S.staff.find(x=>x.id===staffId);if(!st)return;
  Object.assign(KS,{staffId,name:st.name,mode:mode==='waste'?'waste':mode==='use'?'use':'recv',q:'',item:null,unit:null,exp:'none',log:[]});
  kSub();
  t.openModal('<div id="kv"></div>','wide');kDraw();
}
function kModeBar(){
  return '<div class="chips" style="margin:0;flex-wrap:wrap;overflow:visible"><button class="chip" data-sk="k-mode" data-m="recv" aria-pressed="'+(KS.mode==='recv')+'">استلام</button><button class="chip" data-sk="k-mode" data-m="waste" aria-pressed="'+(KS.mode==='waste')+'">هدر</button><button class="chip" data-sk="k-mode" data-m="use" aria-pressed="'+(KS.mode==='use')+'">استخدم النهاردة'+(exList().length?' ('+exList().length+')':'')+'</button></div>';
}
function kDraw(){
  const el=document.getElementById('kv');if(!el)return;
  const {esc}=T();
  if(!items().length){el.innerHTML='<h2>استلام خامات</h2><div class="empty">المدير لسه ماجهّزش قايمة الخامات. اطلب منه يفتح قسم "المخزون" مرة.</div><div class="actions"><button class="btn" data-act="close">إغلاق</button></div>';return}
  if(KS.mode==='use')return kUseView(el);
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
    case 'ct-start':CT.on=true;CT.vals={};CT.q='';redrawTab('count');break;
    case 'ct-cancel':CT.on=false;CT.vals={};redrawTab('count');break;
    case 'ct-review':ctReview();break;
    case 'ct-save':await ctSave();break;
    case 'ct-view':ctView(el.dataset.id);break;
    case 'wm-prev':CT.wm=shiftMonth(CT.wm||curMonth(),-1);redrawTab('count');break;
    case 'wm-next':{const m=shiftMonth(CT.wm||curMonth(),1);if(m<=curMonth()){CT.wm=m;redrawTab('count')}}break;
    case 'wm-pick':T().pickMonth(CT.wm||curMonth(),m=>{CT.wm=m;redrawTab('count')});break;
    case 'po-auto':await poAuto();break;
    case 'po-new':poNew();break;
    case 'po-open':poOpen(el.dataset.id);break;
    case 'po-del':poRead();PO.d.lines.splice(Number(el.dataset.i),1);poModal();break;
    case 'po-save':if(await poSave()){T().closeModal();T().toast('اتحفظ أمر الشراء');redrawTab('po')}break;
    case 'po-sent':if(await poSave('sent')){T().closeModal();T().toast('اتعلّم إنه اتبعت');redrawTab('po')}break;
    case 'po-wa':{poRead();const p=PO.d;if(p){p.lines=p.lines.filter(l=>n(l.qty)>0);if(await poSave()){window.open(waLink(p),'_blank','noopener');if(p.status==='draft')await poSave('sent');T().closeModal();redrawTab('po')}}}break;
    case 'po-copy':{poRead();const tx=poText(PO.d);try{await navigator.clipboard.writeText(tx);T().toast('اتنسخ النص')}catch(e){T().toast('النسخ مش متاح هنا')}}break;
    case 'po-recv':{const a=T().$('#po-act');const amt=a?n(a.value):0;if(await poSave('received',{amount:amt,recvAt:Date.now()})){T().closeModal();T().toast('اتسجّل الاستلام'+(amt>0?' والمصروف':''));redrawTab('po')}}break;
    case 'po-rm':if(PO.d&&PO.d.id){const {S:SS,wr,toast,closeModal}=T();if(await wr(()=>SS.db.doc('purchase_orders/'+PO.d.id).delete())){PO.list=null;closeModal();toast('اتمسح');redrawTab('po')}}break;
    /* التابلت */
    case 'k-open':whoOpenK();break;
    case 'k-use':await exUse(el.dataset.id,el.dataset.t);break;
    case 'k-exopen':K.preMode='use';whoOpenK();break;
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
  if(e.target.id==='ct-q'){CT.q=e.target.value;const el=document.getElementById('ct-list');if(el)el.innerHTML=ctList()}
  if(e.target.dataset&&e.target.dataset.ct){const id=e.target.dataset.ct,g=itemOf(id);CT.vals[id]=e.target.value;const p=document.getElementById('cd-'+id);if(p&&g){const d=ctDiffTxt(g,e.target.value);p.textContent=d.t;p.className='pill '+d.c}const c=document.getElementById('ct-n');if(c)c.textContent=Object.keys(CT.vals).filter(k=>CT.vals[k]!=='').length}
  if(e.target.dataset&&e.target.dataset.pl!=null&&e.target.dataset.pl!==''){poRead();const t=document.getElementById('po-tot');if(t&&PO.d)t.textContent=egp(poTotal(PO.d.lines))}
  if(e.target.id==='k-q'){KS.q=e.target.value;KS._focus=true;kDraw();KS._focus=false}
});
document.addEventListener('change',e=>{
  const x=e.target;if(x.id!=='sk-ing')return;const g=itemOf(x.value);const u=document.getElementById('sk-unit');
  if(g&&u)u.innerHTML=unitOpts(g.kind);haveHint();
});
/* بعد الـ modal ما يتقفل نوقف اشتراك التابلت */
new MutationObserver(()=>{const m=document.getElementById('modal');if(m&&m.hidden&&KS.staffId)kClose()}).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['hidden']});

/* الخامات اللي تحت الحد الأدنى (للموظف عند الانصراف). null = مفيش حدود أدنى متظبطة */
async function lowItems(){
  const t=T(),S=t.S,its=itemsPub().filter(g=>g.mn>0);if(!its.length||!S.db)return null;
  const q=await S.db.collection('inv_batches').where('open','==',true).get();
  const bs=t.mapDocs(q).filter(b=>b.open!==false&&n(b.qtyLeft)>0);
  return its.map(g=>({name:g.name,have:bs.filter(b=>b.ingId===g.id).reduce((a,b)=>a+n(b.qtyLeft),0),mn:g.mn,kind:g.kind||'p'})).filter(x=>x.have<x.mn).map(x=>({name:x.name,txt:x.have<=0?'خلصت':'فاضل '+fmtQty(x.have,x.kind)}));
}

/* ================= الصلاحية: استخدم النهاردة + عدّاد التوفير ================= */
/* الدفعات اللي قربت تنتهي أو انتهت، الأقرب أول. للتابلت بنستخدم أيام التنبيه الافتراضية */
function exList(){
  return openB().filter(b=>b.exp).map(b=>({b,d:daysTo(b.exp)})).filter(x=>x.d<=alertDays(x.b.ingId)).sort((a,c)=>a.d-c.d);
}
const exWhen=d=>d<0?'منتهية من '+nf(-d,0)+' يوم':d===0?'تنتهي النهارده':d===1?'تنتهي بكره':'بعد '+nf(d,0)+' يوم';
function exBanner(){
  if(window.TIDY&&!window.TIDY.modOk('inv'))return '';
  return '<div id="exban">'+exBannerIn()+'</div>';
}
function exBannerIn(){
  const L=exList();if(!L.length)return '';
  const bad=L.some(x=>x.d<0),{esc}=T();
  const names=L.slice(0,3).map(x=>esc(x.b.name||'?')).join('، ')+(L.length>3?' و'+(L.length-3)+' كمان':'');
  return '<button class="exban '+(bad?'bad':'warn')+'" data-sk="k-exopen"><span class="exic" aria-hidden="true">⚠</span><span><b>'+(bad?'في خامات انتهت صلاحيتها':'استخدم النهاردة قبل ما تنتهي')+'</b><small>'+names+'</small></span><span class="exgo">افتح القايمة</span></button>';
}
function exRefresh(){const el=document.getElementById('exban');if(el)el.innerHTML=exBannerIn()}
function kUseView(el){
  const {esc}=T();const L=exList();
  el.innerHTML='<h2>استخدم النهاردة</h2><small class="muted">'+esc(KS.name)+' · الأقرب انتهاء الأول</small>'+kModeBar()+
   (L.length?'<div class="list kl">'+L.map(({b,d})=>{const g=itemOf(b.ingId)||{kind:'p'};
     return '<article class="item"><div class="who"><div><b>'+esc(b.name||g.name||'?')+'</b><small>'+fmtQty(n(b.qtyLeft),g.kind)+' · '+esc(b.exp)+'</small></div></div><div class="st"><span class="pill '+(d<0?'bad':'warn')+'">'+exWhen(d)+'</span>'+
     (d<0?'<button class="btn sm bad" data-sk="k-use" data-t="waste" data-id="'+esc(b.id)+'">شيلتها (هدر)</button>':'<button class="btn sm pri" data-sk="k-use" data-t="used" data-id="'+esc(b.id)+'">استخدمتها</button>')+'</div></article>'}).join('')+'</div>'
   :'<div class="empty">مفيش حاجة قربت تنتهي. كله تمام ✓</div>')+
   '<div class="kfoot"><button class="btn pri lg" data-act="close">تمام، خلصت</button></div>';
}
async function exUse(id,type){
  const t=T();const {S,wr,toast,uid}=t;const b=openB().find(x=>x.id===id);if(!b||!KS.staffId)return;
  const q=r3(n(b.qtyLeft));if(!(q>0))return;
  const ts=firebase.firestore.FieldValue.serverTimestamp(),bt=S.db.batch();
  bt.update(S.db.doc('inv_batches/'+id),{qtyLeft:0,open:false});
  const mv={type:type==='used'?'used':'waste',ingId:b.ingId,name:b.name,qty:q,batchId:id,date:todayK(),exp:b.exp||null,byId:KS.staffId,byName:KS.name,ts};
  if(type!=='used')mv.reason='انتهت الصلاحية';
  bt.set(S.db.doc('inv_moves/'+uid('m')),mv);
  if(await wr(()=>bt.commit())){toast(type==='used'?'تمام، اتسجّلت ✓':'اتسجّلت هدر');kDraw()}
}
/* للمدير: قيمة المعرّض للهدر + اللي اتوفّر + هدر الصلاحية الشهر ده */
const EX={m:null,rows:null,loading:false};
function exLoad(){
  const t=T();const mo=curMonth();if(EX.loading||(EX.m===mo&&EX.rows))return;
  EX.loading=true;EX.m=mo;
  t.S.db.collection('inv_moves').where('date','>=',mo+'-01').get().then(q=>{EX.rows=t.mapDocs(q).filter(m=>m.type==='used'||(m.type==='waste'&&m.reason==='انتهت الصلاحية'));EX.loading=false;redrawExpiry()}).catch(()=>{EX.rows=[];EX.loading=false;redrawExpiry()});
}
function redrawExpiry(){const {S,$}=T();if(S.view==='admin'&&S.tab==='expiry'&&$('#abody')&&!document.querySelector('#modal .sheet'))$('#abody').innerHTML=tabExpiry()}
function exMoney(){
  const rows=EX.rows||[];let saved=0,lost=0,ns=0;
  rows.forEach(m=>{const v=n(m.qty)*perBase(m.ingId);if(m.type==='used'){saved+=v;ns++}else lost+=v});
  let risk=0;exList().forEach(x=>{risk+=n(x.b.qtyLeft)*perBase(x.b.ingId)});
  return {saved,lost,ns,risk};
}
function exPanel(){
  exLoad();const m=exMoney(),L=exList();
  const tile=(c,v,l)=>'<div class="stat '+c+'"><b class="num">'+v+'</b><span>'+l+'</span></div>';
  return '<section class="sec"><h3>حصيلة الصلاحية · '+monthLabel(curMonth())+'</h3><div class="tiles">'+
    tile('ok',egp(m.saved),'وفّرنا (استُخدمت قبل ما تنتهي)')+tile(m.lost>0?'bad':'ok',egp(m.lost),'هدر انتهاء صلاحية')+tile(m.risk>0?'warn':'ok',egp(m.risk),'معرّض للهدر دلوقتي ('+L.length+' دفعة)')+'</div>'+
    '<small class="muted">"وفّرنا" بيتحسب لما الباريستا يدوس "استخدمتها" على دفعة قربت تنتهي من التابلت. القيم بسعر الشراء المسجّل في الخامة.</small></section>';
}
function whoOpenK(){window.ThrillsX&&window.ThrillsX.whoOpen('inv')}
window.ThrillsStock={tab,clear,sub,ensure,attention,summary,kioskOpen:(id,m)=>{const pm=K.preMode;K.preMode=null;kOpen(id,m||pm)},banner:exBanner,watch:kSub,exList,lowItems,hasItems:()=>itemsPub().length>0,_t:{plan,state,K,KS,onHand,itemsPub}};
})();
