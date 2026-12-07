/* Thrills - المخزون والصلاحية (للمدير): رصيد كل خامة من دفعات (batches) بتاريخ صلاحية، استلام، هدر، وشاشة صلاحية.
   بيبني فوق collection الخامات الموجودة (ingredients). الكميات كلها بتتخزن بالوحدة الأساسية (جم / مل / حبة).
   inv_batches: دفعة لكل استلام {ingId,name,qty,qtyLeft,open,recv,exp,supplier,cost}. inv_moves: سجل ثابت (استلام/هدر). inv_cfg/main: الحد الأدنى وأيام التنبيه. */
(function(){
'use strict';
const T=()=>window.__T;
const U={g:{k:'w',f:1,n:'جرام'},kg:{k:'w',f:1000,n:'كيلو'},ml:{k:'v',f:1,n:'مل'},l:{k:'v',f:1000,n:'لتر'},pc:{k:'p',f:1,n:'حبة'}};
const KU={w:['g','kg'],v:['ml','l'],p:['pc']};
const BASE={w:'جم',v:'مل',p:'حبة'};
const REASONS=['انتهت الصلاحية','وقعت / اتسكبت','جودة مش كويسة','غلط تحضير','أخرى'];
const DEF={alertDays:3};
const K={ings:[],batches:[],cfg:{min:{},alert:{}},unsubs:[],subUid:null,ok:{i:false,b:false},q:'',f:'all',sure:null};

const AR='٠١٢٣٤٥٦٧٨٩';
const n=v=>{const x=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[٫,]/g,'.'));return isFinite(x)?x:0};
const nf=(x,d)=>Number(x).toLocaleString('ar-EG-u-nu-latn',{minimumFractionDigits:0,maximumFractionDigits:d==null?2:d});
const r3=x=>Math.round(x*1000)/1000;
const ingOf=id=>K.ings.find(x=>x.id===id);
const DAY=864e5;
const dayStart=k=>{const d=new Date(k+'T00:00:00');return d.getTime()};
const todayK=()=>T().S.today;
const daysTo=exp=>exp?Math.round((dayStart(exp)-dayStart(todayK()))/DAY):null;
function fmtQty(q,kind){
  q=r3(q);
  if(kind==='w'&&Math.abs(q)>=1000)return nf(q/1000,2)+' كجم';
  if(kind==='v'&&Math.abs(q)>=1000)return nf(q/1000,2)+' لتر';
  return nf(q,2)+' '+BASE[kind||'p'];
}
const alertDays=id=>{const a=K.cfg.alert&&K.cfg.alert[id];return a>=0&&a!=null?a:DEF.alertDays};

/* ---------- derived ---------- */
const open=()=>K.batches.filter(b=>b.open!==false&&n(b.qtyLeft)>0);
const onHand=id=>open().filter(b=>b.ingId===id).reduce((a,b)=>a+n(b.qtyLeft),0);
function nearest(id){
  const bs=open().filter(b=>b.ingId===id&&b.exp).sort((a,b)=>a.exp<b.exp?-1:1);
  return bs[0]||null;
}
function state(id){
  const g=ingOf(id);const have=onHand(id),mn=n(K.cfg.min&&K.cfg.min[id]);
  const nb=nearest(id),d=nb?daysTo(nb.exp):null;
  return {have,min:mn,low:mn>0&&have<mn,empty:have<=0,nb,d,expired:d!=null&&d<0,soon:d!=null&&d>=0&&d<=alertDays(id)};
}
function summary(){
  let low=0,soon=0,expired=0,counted=0;
  K.ings.forEach(g=>{const s=state(g.id);if(s.have>0)counted++;if(s.low)low++;});
  open().forEach(b=>{if(!b.exp)return;const d=daysTo(b.exp);if(d<0)expired++;else if(d<=alertDays(b.ingId))soon++});
  return {items:K.ings.length,counted,low,soon,expired};
}

/* ---------- data ---------- */
function sub(){
  const t=T(),S=t.S;const u=S.fbUser&&S.fbUser.uid;if(!S.db||!u||K.subUid===u)return;
  K.unsubs.forEach(f=>{try{f()}catch(e){}});K.unsubs=[];K.subUid=u;K.ok={i:false,b:false};
  const fail=()=>{t.toast('مقدرتش أحمّل المخزون. جرّب تاني')};
  K.unsubs.push(S.db.collection('ingredients').onSnapshot(q=>{K.ings=t.mapDocs(q).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));K.ok.i=true;refresh()},()=>{K.ok.i=true;fail();refresh()}));
  K.unsubs.push(S.db.collection('inv_batches').where('open','==',true).onSnapshot(q=>{K.batches=t.mapDocs(q);K.ok.b=true;refresh()},()=>{K.ok.b=true;fail();refresh()}));
  K.unsubs.push(S.db.doc('inv_cfg/main').onSnapshot(s=>{const d=s.exists?s.data():{};K.cfg={min:d.min||{},alert:d.alert||{}};refresh()},()=>{}));
}
function clear(){
  K.unsubs.forEach(f=>{try{f()}catch(e){}});K.unsubs=[];K.subUid=null;K.ings=[];K.batches=[];K.cfg={min:{},alert:{}};K.ok={i:false,b:false};K.sure=null;
}
function refresh(){
  const t=T();if(!t)return;const {S,$}=t;
  if(S.view!=='admin'||!$('#abody')||['stock','expiry'].indexOf(S.tab)<0)return;
  if($('#abody .cloading')&&K.ok.i&&K.ok.b){$('#abody').innerHTML=tab(S.tab);return}
  fill();
}
function fill(){
  const {S,$}=T();
  if(S.tab==='stock'){const el=$('#stk-list');if(el)el.innerHTML=list();const tp=$('#stk-top');if(tp)tp.innerHTML=top()}
  else if(S.tab==='expiry'){const el=$('#abody');if(el&&!document.querySelector('#modal .sheet'))el.innerHTML=tabExpiry()}
}

/* ---------- views ---------- */
function top(){
  const s=summary();
  return '<div class="tiles"><div class="stat"><b class="num">'+s.counted+'</b><span>خامة في المخزون</span></div>'+
    '<div class="stat '+(s.low?'warn':'ok')+'"><b class="num">'+s.low+'</b><span>تحت الحد الأدنى</span></div>'+
    '<div class="stat '+(s.soon?'warn':'ok')+'"><b class="num">'+s.soon+'</b><span>قربت تنتهي</span></div>'+
    '<div class="stat '+(s.expired?'bad':'ok')+'"><b class="num">'+s.expired+'</b><span>منتهية</span></div></div>';
}
function expPill(s){
  if(!s.nb)return '';
  const {esc}=T();
  if(s.expired)return '<span class="pill bad">منتهية من '+nf(-s.d,0)+' يوم</span>';
  if(s.soon)return '<span class="pill warn">تنتهي '+(s.d===0?'النهارده':'بعد '+nf(s.d,0)+' يوم')+'</span>';
  return '<span class="pill">أقرب صلاحية '+esc(s.nb.exp)+'</span>';
}
function list(){
  const {esc}=T();const q=T().norm(K.q);
  const rows=K.ings.filter(g=>(!q||T().norm(g.name).includes(q))).map(g=>({g,s:state(g.id)}))
    .filter(x=>K.f==='all'?true:K.f==='low'?x.s.low:K.f==='exp'?(x.s.soon||x.s.expired):x.s.have>0);
  if(!rows.length)return '<div class="empty">'+(K.ings.length?'مفيش خامة بالشكل ده':'ضيف الخامات الأول من قسم "التكلفة والوصفات" وبعدها سجّل استلام.')+'</div>';
  return rows.map(({g,s})=>'<article class="item" data-sk="open" data-id="'+esc(g.id)+'" role="button" tabindex="0"><div class="who"><span class="av">'+esc(Array.from(g.name)[0]||'؟')+'</span><div><b>'+esc(g.name)+'</b>'+
    '<small>'+(s.min>0?'الحد الأدنى '+fmtQty(s.min,g.kind):'من غير حد أدنى')+'</small></div></div>'+
    '<div class="st"><b class="num">'+fmtQty(s.have,g.kind)+'</b>'+(s.low?'<span class="pill warn">ناقص</span>':'')+(s.have<=0&&!s.low?'<span class="pill">فاضي</span>':'')+expPill(s)+'</div></article>').join('');
}
function tab(name){
  sub();if(!(K.ok.i&&K.ok.b))return '<div class="empty cloading">جاري التحميل...</div>';
  return name==='expiry'?tabExpiry():tabStock();
}
function tabStock(){
  const {esc}=T();
  return '<h2 style="font-size:1.3rem">رصيد المخزون</h2><div id="stk-top">'+top()+'</div>'+
    '<div class="ctrl"><button class="btn pri" data-sk="recv">+ استلام بضاعة</button><button class="btn" data-sk="waste">تسجيل هدر</button></div>'+
    '<label class="search" style="max-width:none"><input id="stk-q" class="inp" type="search" autocomplete="off" placeholder="دوّر على خامة" value="'+esc(K.q)+'"></label>'+
    '<div class="chips">'+[['all','الكل'],['have','الموجود'],['low','ناقص'],['exp','صلاحية']].map(c=>'<button class="chip" data-sk="f" data-f="'+c[0]+'" aria-pressed="'+(K.f===c[0])+'">'+c[1]+'</button>').join('')+'</div>'+
    '<div class="list" id="stk-list">'+list()+'</div>';
}
function tabExpiry(){
  const {esc}=T();
  const bs=open().filter(b=>b.exp).map(b=>({b,d:daysTo(b.exp)})).sort((a,c)=>a.d-c.d);
  const grp=(title,arr,cls)=>arr.length?'<section class="sec"><h3>'+title+' ('+arr.length+')</h3><div class="list">'+arr.map(({b,d})=>{
    const g=ingOf(b.ingId)||{kind:'p'};
    return '<article class="item"><div class="who"><div><b>'+esc(b.name||g.name||'?')+'</b><small>'+fmtQty(n(b.qtyLeft),g.kind)+' · استلام '+esc(b.recv||'')+(b.supplier?' · '+esc(b.supplier):'')+'</small></div></div>'+
      '<div class="st"><span class="pill '+cls+'">'+(d<0?'منتهية من '+nf(-d,0)+' يوم':d===0?'تنتهي النهارده':'بعد '+nf(d,0)+' يوم')+'</span><small>'+esc(b.exp)+'</small>'+
      (d<0?'<button class="btn sm bad" data-sk="discard" data-id="'+esc(b.id)+'">اعتبرها هدر</button>':'')+'</div></article>'}).join('')+'</div></section>':'';
  const exp=bs.filter(x=>x.d<0),soon=bs.filter(x=>x.d>=0&&x.d<=alertDays(x.b.ingId)),later=bs.filter(x=>x.d>alertDays(x.b.ingId)).slice(0,30);
  return '<h2 style="font-size:1.3rem">الصلاحية</h2><div id="stk-top">'+top()+'</div>'+
    (bs.length?grp('منتهية',exp,'bad')+grp('قربت تنتهي',soon,'warn')+grp('لسه كويسة',later,''):'<div class="empty">مفيش دفعات بتاريخ صلاحية. سجّل استلام وحط تاريخ الانتهاء.</div>')+
    '<small class="muted">الحد الأدنى وأيام التنبيه بتتظبط من تفاصيل كل خامة في تبويب "المخزون".</small>';
}

/* ---------- modals ---------- */
const ingOpts=(sel)=>K.ings.map(g=>'<option value="'+T().esc(g.id)+'"'+(g.id===sel?' selected':'')+'>'+T().esc(g.name)+'</option>').join('');
const unitOpts=kind=>KU[kind||'p'].map(u=>'<option value="'+u+'">'+U[u].n+'</option>').join('');
function recvModal(pre){
  const {openModal,esc}=T();
  if(!K.ings.length){T().toast('ضيف الخامات الأول من "التكلفة والوصفات"');return}
  const first=ingOf(pre)||K.ings[0];
  openModal('<h2>استلام بضاعة</h2>'+
    '<label class="f">الخامة<select id="sk-ing" class="inp">'+ingOpts(first.id)+'</select></label>'+
    '<div class="row2"><label class="f">الكمية<input id="sk-qty" class="inp num" type="number" inputmode="decimal" min="0" step="any" autocomplete="off"></label>'+
    '<label class="f">الوحدة<select id="sk-unit" class="inp">'+unitOpts(first.kind)+'</select></label></div>'+
    '<label class="f">تاريخ الانتهاء <small>(سيبه فاضي لو مالوش صلاحية)</small><input id="sk-exp" class="inp" type="date"></label>'+
    '<div class="row2"><label class="f">المورّد (اختياري)<input id="sk-sup" class="inp" autocomplete="off"></label>'+
    '<label class="f">إجمالي السعر (اختياري)<input id="sk-cost" class="inp num" type="number" inputmode="decimal" min="0" step="any"></label></div>'+
    '<div class="err" id="sk-err"></div><div class="actions"><button class="btn pri" data-sk="recvsave">حفظ الاستلام</button><button class="btn" data-act="close">إلغاء</button></div>');
}
function wasteModal(pre){
  const {openModal}=T();
  const have=K.ings.filter(g=>onHand(g.id)>0);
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
  const {$}=T();const el=$('#sk-have'),sel=$('#sk-ing');if(!el||!sel)return;const g=ingOf(sel.value);if(g)el.textContent='الموجود: '+fmtQty(onHand(g.id),g.kind);
}
function itemModal(id){
  const {openModal,esc}=T();const g=ingOf(id);if(!g)return;
  const s=state(id),bs=open().filter(b=>b.ingId===id).sort((a,b)=>(a.exp||'9999')<(b.exp||'9999')?-1:1);
  const mnU=g.kind==='w'?'kg':g.kind==='v'?'l':'pc',mnv=s.min>0?r3(s.min/U[mnU].f):'';
  openModal('<h2>'+esc(g.name)+'</h2><p style="margin:0">الموجود: <b class="num">'+fmtQty(s.have,g.kind)+'</b></p>'+
    (bs.length?'<div class="list">'+bs.map(b=>'<article class="item"><div class="who"><div><b class="num">'+fmtQty(n(b.qtyLeft),g.kind)+'</b><small>استلام '+esc(b.recv||'')+(b.supplier?' · '+esc(b.supplier):'')+'</small></div></div><div class="st">'+(b.exp?'<span class="pill '+(daysTo(b.exp)<0?'bad':daysTo(b.exp)<=alertDays(id)?'warn':'')+'">'+esc(b.exp)+'</span>':'<span class="pill">من غير صلاحية</span>')+'</div></article>').join('')+'</div>':'<div class="empty">مفيش دفعات.</div>')+
    '<div class="row2"><label class="f">الحد الأدنى ('+U[mnU].n+')<input id="sk-min" class="inp num" type="number" inputmode="decimal" min="0" step="any" value="'+(mnv===''?'':esc(mnv))+'"></label>'+
    '<label class="f">نبّهني قبل الانتهاء بـ (يوم)<input id="sk-al" class="inp num" type="number" inputmode="numeric" min="0" step="1" value="'+esc(alertDays(id))+'"></label></div>'+
    '<div class="err" id="sk-err"></div><div class="actions"><button class="btn pri" data-sk="cfgsave" data-id="'+esc(id)+'">حفظ</button><button class="btn" data-sk="recv" data-id="'+esc(id)+'">+ استلام</button><button class="btn" data-sk="waste" data-id="'+esc(id)+'">هدر</button><button class="btn" data-act="close">إغلاق</button></div>');
}

/* ---------- actions ---------- */
async function recvSave(){
  const t=T();const {S,wr,toast,closeModal,$,uid}=t;
  const id=$('#sk-ing').value,g=ingOf(id),u=U[$('#sk-unit').value],qty=n($('#sk-qty').value);
  const err=m=>{$('#sk-err').textContent=m};
  if(!g)return err('اختار الخامة');if(!(qty>0))return err('اكتب الكمية');
  const exp=$('#sk-exp').value||null;
  if(exp&&exp<todayK())return err('تاريخ الانتهاء فات. راجع التاريخ');
  const base=r3(qty*u.f),bid=uid('b'),cost=n($('#sk-cost').value),now=Date.now();
  const b=S.db.batch();
  b.set(S.db.doc('inv_batches/'+bid),{ingId:id,name:g.name,qty:base,qtyLeft:base,open:true,recv:todayK(),exp,supplier:$('#sk-sup').value.trim(),cost:cost>0?cost:null,ts:now});
  b.set(S.db.doc('inv_moves/'+uid('m')),{type:'recv',ingId:id,name:g.name,qty:base,batchId:bid,date:todayK(),exp,cost:cost>0?cost:null,by:(S.fbUser&&S.fbUser.uid)||'',ts:now});
  $('.sheet [data-sk="recvsave"]').disabled=true;
  if(await wr(()=>b.commit())){closeModal();toast('اتسجّل استلام '+g.name)}else{const bt=$('.sheet [data-sk="recvsave"]');if(bt)bt.disabled=false}
}
/* بيصرف من الأقدم صلاحية الأول (FEFO) */
function plan(id,qty){
  const bs=open().filter(b=>b.ingId===id).sort((a,b)=>((a.exp||'9999')<(b.exp||'9999')?-1:(a.exp||'9999')>(b.exp||'9999')?1:(a.recv<b.recv?-1:1)));
  let left=qty,cost=0;const out=[];
  for(const b of bs){if(left<=0)break;const take=Math.min(left,n(b.qtyLeft));if(take<=0)continue;out.push({b,take});left=r3(left-take);if(n(b.cost)>0&&n(b.qty)>0)cost+=take*n(b.cost)/n(b.qty)}
  return {out,short:left>0?left:0,cost};
}
async function writeOff(id,qty,reason,btn){
  const t=T();const {S,wr,uid}=t;const g=ingOf(id);const p=plan(id,qty);
  if(p.short>0)return {ok:false,short:p.short};
  const b=S.db.batch(),now=Date.now();
  p.out.forEach(({b:bt,take})=>{const left=r3(n(bt.qtyLeft)-take);b.update(S.db.doc('inv_batches/'+bt.id),{qtyLeft:left,open:left>0})});
  b.set(S.db.doc('inv_moves/'+uid('m')),{type:'waste',ingId:id,name:g?g.name:'',qty:r3(qty),reason,cost:p.cost>0?Math.round(p.cost*100)/100:null,date:todayK(),by:(S.fbUser&&S.fbUser.uid)||'',ts:now});
  return {ok:await wr(()=>b.commit())};
}
async function wasteSave(){
  const {toast,closeModal,$}=T();
  const id=$('#sk-ing').value,g=ingOf(id),u=U[$('#sk-unit').value],qty=r3(n($('#sk-qty').value)*u.f);
  const err=m=>{$('#sk-err').textContent=m};
  if(!g)return err('اختار الخامة');if(!(qty>0))return err('اكتب الكمية');
  if(qty>onHand(id))return err('الكمية أكتر من الموجود ('+fmtQty(onHand(id),g.kind)+')');
  const bt=$('.sheet [data-sk="wastesave"]');bt.disabled=true;
  const r=await writeOff(id,qty,$('#sk-rs').value);
  if(r.ok){closeModal();toast('اتسجّل هدر '+g.name)}else bt.disabled=false;
}
async function discard(batchId){
  const {toast}=T();const b=K.batches.find(x=>x.id===batchId);if(!b)return;
  const r=await writeOff(b.ingId,n(b.qtyLeft),REASONS[0]);
  if(r.ok)toast('اتحوّلت لهدر');
}
async function cfgSave(id){
  const {S,wr,toast,closeModal,$}=T();const g=ingOf(id);if(!g)return;
  const mnU=g.kind==='w'?'kg':g.kind==='v'?'l':'pc';
  const mn=r3(n($('#sk-min').value)*U[mnU].f),al=Math.max(0,Math.round(n($('#sk-al').value)));
  const min=Object.assign({},K.cfg.min),alert=Object.assign({},K.cfg.alert);
  if(mn>0)min[id]=mn;else delete min[id];alert[id]=al;
  if(await wr(()=>S.db.doc('inv_cfg/main').set({min,alert,updatedAt:Date.now()}))){K.cfg={min,alert};closeModal();toast('اتحفظ');fill()}
}

/* ---------- events ---------- */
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
    case 'f':K.f=el.dataset.f;if(S.tab==='stock')$('#abody').innerHTML=tabStock();break;
  }
});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-sk="open"]')){e.preventDefault();e.target.click()}});
document.addEventListener('input',e=>{if(e.target.id==='stk-q'){K.q=e.target.value;const el=document.getElementById('stk-list');if(el)el.innerHTML=list()}});
document.addEventListener('change',e=>{
  const x=e.target;if(x.id!=='sk-ing')return;const g=ingOf(x.value);const u=document.getElementById('sk-unit');
  if(g&&u)u.innerHTML=unitOpts(g.kind);haveHint();
});

window.ThrillsStock={tab,clear,_t:{plan,state,summary,K,onHand}};
})();
