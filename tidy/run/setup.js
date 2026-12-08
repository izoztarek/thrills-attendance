/* Thrills - معالج الإعداد الأولي للمحل الجديد: اسم المحل والفروع، الشيفتات وقواعد التأخير، الموظفين (برقمهم السري ومرتباتهم). */
(function(){
'use strict';
const T=()=>window.__T;
const AR='٠١٢٣٤٥٦٧٨٩';
const num=v=>{const x=parseFloat(String(v==null?'':v).replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[٫,]/g,'.'));return isFinite(x)?x:0};
const STEPS=['المحل والفروع','الشيفتات والتأخير','الموظفين','خلصنا'];
const DAYS=['الأحد','الاتنين','التلات','الأربع','الخميس','الجمعة','السبت'];
let W=null;
const randPin=()=>String(Math.floor(1000+Math.random()*9000));

function needed(){const t=T();if(!t)return false;const S=t.S;return !!(S.isAdmin&&S.cfg&&!S.cfg.setupDone&&S.loaded&&S.loaded.staff===true&&(S.staff||[]).length===0)}
function button(){return '<section class="sec"><h3>معالج الإعداد</h3><small>خطوات سريعة لتجهيز محل جديد: الاسم والفروع والشيفتات والموظفين.</small><div class="actions"><button class="btn" data-wz="open">افتح معالج الإعداد</button></div></section>'}
function open(){
  const {S}=T(),c=S.cfg||{};
  W={step:0,shopName:c.shopName||'',branches:(c.branches||[]).map(b=>({id:b.id,name:b.name,old:true,lat:b.lat==null?null:b.lat,lng:b.lng==null?null:b.lng})),
    shifts:(c.shifts||[]).map(x=>Object.assign({},x,{old:true})),grace:c.grace!=null?c.grace:15,shiftHours:c.shiftHours||9,staff:[],busy:false};
  if(!W.branches.length)W.branches.push({id:T().uid('b'),name:'',old:false});
  if(!W.shifts.length)W.shifts.push({id:T().uid('sh'),name:'صباحي',start:'09:00',old:false});
  draw();
}
function dots(){return '<div class="chips" style="flex-wrap:wrap;overflow:visible;margin:0">'+STEPS.map((s,i)=>'<span class="pill'+(i===W.step?' ok':'')+'">'+(i+1)+'. '+s+'</span>').join('')+'</div>'}
function body(){
  const {esc}=T();
  if(W.step===0)return '<label class="f">اسم المحل<input id="wz-shop" class="inp" maxlength="60" value="'+esc(W.shopName)+'" placeholder="مثال: اسم محلك" autocomplete="off"></label>'+
    '<div class="f" style="gap:6px"><span>الفروع</span>'+W.branches.map((b,i)=>'<div class="row2" style="align-items:center"><input class="inp" data-wzb="'+i+'" maxlength="40" value="'+esc(b.name)+'" placeholder="اسم الفرع" aria-label="اسم الفرع">'+(b.old?'':'<button type="button" class="btn sm bad" data-wz="rm-b" data-i="'+i+'" aria-label="شيل الفرع">✕</button>')+'</div>').join('')+
    '<div><button type="button" class="btn sm" data-wz="add-b">+ فرع</button></div></div>';
  if(W.step===1)return '<div class="f" style="gap:6px"><span>الشيفتات</span>'+W.shifts.map((x,i)=>'<div class="row2" style="align-items:center"><input class="inp" data-wzs="n" data-i="'+i+'" maxlength="30" value="'+esc(x.name)+'" aria-label="اسم الشيفت"><input class="inp" type="time" data-wzs="t" data-i="'+i+'" value="'+esc(x.start)+'" aria-label="بداية الشيفت">'+(x.old?'':'<button type="button" class="btn sm bad" data-wz="rm-s" data-i="'+i+'" aria-label="شيل الشيفت">✕</button>')+'</div>').join('')+
    '<div><button type="button" class="btn sm" data-wz="add-s">+ شيفت</button></div></div>'+
    '<div class="row2"><label class="f">ساعات الشيفت<input id="wz-hrs" class="inp num" type="number" inputmode="decimal" min="1" max="16" value="'+esc(W.shiftHours)+'"></label>'+
    '<label class="f">سماح التأخير (دقيقة)<input id="wz-grace" class="inp num" type="number" inputmode="numeric" min="0" max="120" value="'+esc(W.grace)+'"></label></div>'+
    '<small class="muted">بعد فترة السماح بيتحسب التأخير. نظام الخصم نفسه بتظبطه بعدين من "المرتبات والقواعد".</small>';
  if(W.step===2){
    const brOpt=W.branches.filter(b=>b.name.trim()).map(b=>'<option value="'+esc(b.id)+'">'+esc(b.name.trim())+'</option>').join('');
    const shOpt=W.shifts.filter(x=>x.name.trim()).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name.trim())+'</option>').join('');
    return '<div class="list">'+(W.staff.map((s,i)=>'<div class="item"><div class="who"><div><b>'+esc(s.name)+'</b><small>رقم سري '+esc(s.pin)+(s.salary?' · مرتب '+esc(s.salary):'')+'</small></div></div><div class="st"><button class="btn sm bad" data-wz="rm-st" data-i="'+i+'" aria-label="شيل">✕</button></div></div>').join('')||'<div class="empty">لسه ما ضفتش موظفين. تقدر تكمّل وتضيفهم بعدين.</div>')+'</div>'+
      '<form class="qadd" data-wz-form="staff" autocomplete="off"><label class="f">الاسم<input id="wz-sn" class="inp" maxlength="40"></label>'+
      (W.branches.filter(b=>b.name.trim()).length>1?'<label class="f">الفرع<select id="wz-sb" class="inp">'+brOpt+'</select></label>':'')+
      '<label class="f">الشيفت<select id="wz-ss" class="inp">'+shOpt+'</select></label>'+
      '<label class="f">المرتب الشهري (ج)<input id="wz-sal" class="inp num" type="number" inputmode="decimal" min="0" step="any" placeholder="اختياري"></label>'+
      '<label class="f">يوم الإجازة<select id="wz-so" class="inp"><option value="-1">من غير</option>'+DAYS.map((d,i)=>'<option value="'+i+'">'+d+'</option>').join('')+'</select></label>'+
      '<label class="f">الرقم السري (4 أرقام)<input id="wz-sp" class="inp num" inputmode="numeric" maxlength="4" value="'+randPin()+'"></label>'+
      '<button type="submit" class="btn pri" data-wz="add-st">+ ضيف الموظف</button></form>';
  }
  return '<div class="best"><span class="star">✓</span><div><b>المحل جاهز</b><span>'+W.staff.length+' موظف · '+W.branches.filter(b=>b.name.trim()).length+' فرع · '+W.shifts.filter(x=>x.name.trim()).length+' شيفت</span></div></div>'+
    '<small>الخطوات الجاية: ضيف الخامات والوصفات من قسم "المخزون والتكلفة"، وسجّل المصروفات من "المالية".</small>'+(W.staff.length?'<small>اكتب الأرقام السرية للموظفين: '+W.staff.map(s=>T().esc(s.name)+' ('+T().esc(s.pin)+')').join('، ')+'</small>':'');
}
function draw(){
  const {openModal}=T();if(!W)return;
  openModal('<h2>إعداد المحل</h2>'+dots()+body()+'<div class="err" id="wz-err"></div><div class="actions">'+
    (W.step>0&&W.step<3?'<button class="btn" data-wz="back">رجوع</button>':'')+
    (W.step<2?'<button class="btn pri" data-wz="next">التالي</button>':W.step===2?'<button class="btn pri" data-wz="finish">'+(W.staff.length?'احفظ وخلّص':'احفظ بدون موظفين')+'</button>':'<button class="btn pri" data-act="close">تمام</button>')+
    (W.step<3?'<button class="btn" data-act="close">بعدين</button>':'')+'</div>','wide');
}
function capture(){
  const {$}=T();if(!W)return;
  if(W.step===0){const s=$('#wz-shop');if(s)W.shopName=s.value.trim();document.querySelectorAll('[data-wzb]').forEach(i=>{W.branches[Number(i.dataset.wzb)].name=i.value})}
  if(W.step===1){document.querySelectorAll('[data-wzs]').forEach(i=>{const x=W.shifts[Number(i.dataset.i)];if(!x)return;if(i.dataset.wzs==='n')x.name=i.value;else x.start=i.value});const h=$('#wz-hrs'),g=$('#wz-grace');if(h)W.shiftHours=h.value;if(g)W.grace=g.value}
}
function err(m){const e=document.getElementById('wz-err');if(e)e.textContent=m;return false}
function validate(){
  if(W.step===0){
    if(!W.shopName)return err('اكتب اسم المحل');
    if(!W.branches.some(b=>b.name.trim()))return err('اكتب اسم فرع واحد على الأقل');
  }
  if(W.step===1){
    if(!W.shifts.some(x=>x.name.trim()))return err('ضيف شيفت واحد على الأقل');
    if(W.shifts.some(x=>x.name.trim()&&!/^\d{2}:\d{2}$/.test(x.start)))return err('كل شيفت محتاج وقت بداية');
    const h=num(W.shiftHours),g=num(W.grace);if(!(h>=1&&h<=16))return err('ساعات الشيفت بين 1 و 16');if(!(g>=0&&g<=120))return err('السماح بين 0 و 120 دقيقة');
  }
  return true;
}
function addStaff(){
  const {$}=T();const name=$('#wz-sn').value.trim(),pin=$('#wz-sp').value.trim();
  if(!name)return err('اكتب اسم الموظف');if(!/^\d{4}$/.test(pin))return err('الرقم السري لازم يكون 4 أرقام');
  if(W.staff.some(s=>s.pin===pin))return err('الرقم السري ده مستخدم، غيّره');
  const brs=W.branches.filter(b=>b.name.trim());const sb=$('#wz-sb');
  W.staff.push({name,pin,branch:sb?sb.value:brs[0].id,shift:$('#wz-ss').value||null,salary:num($('#wz-sal').value),dayOff:Number($('#wz-so').value)});
  draw();setTimeout(()=>{const i=document.getElementById('wz-sn');if(i)i.focus()},50);
}
async function finish(){
  const t=T(),{S,wr,toast,uid,hashPin,closeModal}=t;if(!W||W.busy)return;W.busy=true;
  const btn=document.querySelector('[data-wz=finish]');if(btn)btn.disabled=true;
  const branches=W.branches.filter(b=>b.name.trim()).map(b=>({id:b.id,name:b.name.trim(),lat:b.lat==null?null:b.lat,lng:b.lng==null?null:b.lng}));
  const shifts=W.shifts.filter(x=>x.name.trim()).map(x=>{const o={id:x.id,name:x.name.trim(),start:x.start};if(x.days)o.days=x.days;return o});
  const b=S.db.batch();
  b.set(S.db.doc('config/main'),{shopName:W.shopName,branches,shifts,grace:num(W.grace),shiftHours:num(W.shiftHours),setupDone:true},{merge:true});
  for(const s of W.staff){const sid=uid('s');b.set(S.db.doc('staff/'+sid),{name:s.name,branch:s.branch,shift:s.shift,dayOff:s.dayOff,active:true,pinHash:await hashPin(sid,s.pin),createdAt:Date.now()});
    if(s.salary>0)b.set(S.db.doc('pay/'+sid),{salary:s.salary,updatedAt:Date.now()},{merge:true})}
  const ok=await wr(()=>b.commit());W.busy=false;
  if(ok){W.step=3;draw();toast('اتجهّز المحل')}else if(btn)btn.disabled=false;
}
document.addEventListener('click',async e=>{
  const el=e.target.closest('[data-wz]');if(!el||!window.__T)return;const a=el.dataset.wz;
  switch(a){
    case 'open':open();break;
    case 'next':capture();if(validate()===true){W.step++;draw()}break;
    case 'back':capture();W.step--;draw();break;
    case 'add-b':capture();W.branches.push({id:T().uid('b'),name:'',old:false});draw();break;
    case 'rm-b':capture();W.branches.splice(Number(el.dataset.i),1);draw();break;
    case 'add-s':capture();W.shifts.push({id:T().uid('sh'),name:'',start:'09:00',old:false});draw();break;
    case 'rm-s':capture();W.shifts.splice(Number(el.dataset.i),1);draw();break;
    case 'rm-st':W.staff.splice(Number(el.dataset.i),1);draw();break;
    case 'add-st':e.preventDefault();addStaff();break;
    case 'finish':await finish();break;
  }
});
document.addEventListener('submit',e=>{if(e.target.matches&&e.target.matches('[data-wz-form="staff"]')){e.preventDefault();addStaff()}});
window.ThrillsSetup={open,needed,button};
})();
