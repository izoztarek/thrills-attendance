/* Tidy multi-tenant shim: بيربط نسخة التطبيق بمحل واحد (tenant). كل مسارات Firestore بتتحط تحت tenants/{tid}/ */
(function(){
'use strict';
var DAY=864e5,TRIAL=14,GRACE=3;
var tid=null;
try{tid=new URLSearchParams(location.search).get('t')}catch(e){}
try{if(tid)localStorage.setItem('tidy.tid',tid);else tid=localStorage.getItem('tidy.tid')}catch(e){}
if(!tid||!/^[A-Za-z0-9]{10,40}$/.test(tid)){location.replace('../app/');window.TIDY=null;return}
var PLANS={Starter:{att:1,pay:1,exp:1,inv:0,po:0,acc:0,cmp:0},Pro:{att:1,pay:1,exp:1,inv:1,po:1,acc:0,cmp:0},Business:{att:1,pay:1,exp:1,inv:1,po:1,acc:1,cmp:1}};
var TABMOD={today:'att',report:'att',staff:'att',ledger:'att',alerts:'att',orders:'po',oset:'po',stock:'inv',count:'inv',expiry:'inv',moves:'inv',ings:'inv',recs:'inv',calc:'inv',po:'po',payroll:'pay',payset:'pay',exps:'exp',pnl:'exp',acc:'acc'};
/* manifest ديناميكي: start_url فيه معرّف المحل، عشان التابلت اللي اتثبّت على الشاشة الرئيسية يفتح على نفس المحل */
try{var ml=document.querySelector('link[rel=manifest]');if(ml){var base=location.origin+location.pathname.replace(/[^\/]*$/,'');
  var mf={name:'Tidy',short_name:'Tidy',description:'تطبيق المحل على Tidy',lang:'ar',dir:'rtl',start_url:location.pathname+'?t='+encodeURIComponent(tid),scope:base,display:'standalone',background_color:'#FCF6EC',theme_color:'#FCF6EC',
    icons:[{src:base+'icon-192.png',sizes:'192x192',type:'image/png'},{src:base+'icon-512.png',sizes:'512x512',type:'image/png'},{src:base+'icon-maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]};
  ml.href=URL.createObjectURL(new Blob([JSON.stringify(mf)],{type:'application/manifest+json'}))}}catch(e){}
var stl=document.createElement('style');stl.textContent='@media (max-width:820px){.tidy-acct{display:none!important}}:root{--tb:calc(12px + env(safe-area-inset-bottom,0px))}@media (max-width:899px){:root{--tb:calc(84px + env(safe-area-inset-bottom,0px))}}';document.head.appendChild(stl);
var TD=window.TIDY={tid:tid,tenant:null,unsub:null,onChange:null};
function ms(v){return v&&v.toMillis?v.toMillis():(typeof v==='number'?v:0)}
function tEnd(t){return t.trialEnds?ms(t.trialEnds):ms(t.trialStart)+TRIAL*DAY}
function stage(t){
  var n=Date.now();
  if(!t)return {k:'none'};
  if(t.status==='suspended')return {k:'suspended'};
  if(t.status==='cancelled')return {k:'cancelled'};
  var end,k0;
  if(t.status==='trial'){end=tEnd(t);k0='trial'}else{end=ms(t.nextBilling);k0='active';if(!end)return {k:'active',left:null}}
  if(n<end)return {k:k0,left:Math.ceil((end-n)/DAY)};
  if(n<end+GRACE*DAY)return {k:'grace',left:GRACE-Math.floor((n-end)/DAY)};
  return {k:'locked'};
}
TD.stage=function(){return stage(TD.tenant)};
TD.pub=null;
TD.modOk=function(m){if(!m||m==='att')return true;var p=TD.tenant?(PLANS[TD.tenant.plan]||PLANS.Starter):(TD.pub&&TD.pub.mods);return !!(p&&p[m])};
TD.allow=function(tab){return TD.modOk(TABMOD[tab])};
TD.locked=function(tab){var m=TABMOD[tab];if(!m||!TD.tenant)return false;return !TD.modOk(m)};
var MODINFO={att:['الحضور والانصراف','Starter'],pay:['المرتبات والسلف والإجازات','Starter'],exp:['المصروفات','Starter'],inv:['المخزون والريسبي والصلاحية','Pro'],po:['أوامر الشراء وطلبات الفروع','Pro'],acc:['تقرير المحاسب','Business'],cmp:['مقارنة الفروع','Business']};
var PRICE={Starter:299,Pro:599,Business:1199};
TD.kioskUrl=function(){return location.origin+location.pathname.replace(/index\.html$/,'')+'?t='+encodeURIComponent(tid)};
TD.linkCard=function(staff){var u=TD.kioskUrl().replace(/&/g,'&amp;').replace(/"/g,'&quot;'),n=staff.length;
  return '<section class="sec"><h3>رابط الحضور لمحلك</h3><small class="muted">افتحه على تابلت المحل أو أي جهاز. الموظفين بيبصموا منه بالاسم والرقم السري.</small>'+
   '<label class="f" style="margin-top:8px"><input id="tidy-link" class="inp" readonly dir="ltr" value="'+u+'"></label>'+
   '<div class="actions"><button class="btn pri" data-tidy="copy">نسخ الرابط</button><a class="btn" href="'+u+'" target="_blank" rel="noopener">فتح شاشة الحضور</a><a class="btn" data-tidy="wa" href="https://wa.me/?text='+encodeURIComponent('رابط الحضور: '+TD.kioskUrl())+'" target="_blank" rel="noopener">إرسال واتساب</a>'+(n?'':'<button class="btn" data-act="tab" data-t="staff">+ ضيف أول موظف</button>')+'</div></section>';};
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-tidy=copy]');if(!b)return;var i=document.getElementById('tidy-link');if(!i)return;i.select();try{navigator.clipboard.writeText(i.value)}catch(x){try{document.execCommand('copy')}catch(y){}}b.textContent='اتنسخ ✓';setTimeout(function(){b.textContent='نسخ الرابط'},1500)});
TD.upsell=function(tab){var m=TABMOD[tab],i=MODINFO[m]||['هذه الميزة','Pro'];
  return '<section class="sec" style="max-width:520px;margin:6vh auto;text-align:center"><div style="font-size:42px">🔒</div><h2 style="margin:8px 0">'+i[0]+'</h2><p class="muted">الميزة دي مش في باقتك الحالية ('+(TD.tenant&&TD.tenant.plan||'')+'). فعّلها بالترقية لباقة '+i[1]+' ('+PRICE[i[1]]+' ج/شهر)، وبياناتك وإعداداتك زي ما هي.</p><div class="actions" style="justify-content:center"><a class="btn pri" href="../app/?tab=bill&plan='+i[1]+'">رقّي لباقة '+i[1]+'</a></div></section>';};
TD.modOf=function(tab){return TABMOD[tab]||''};
/* Firestore path prefix */
var orig=firebase.firestore;
function wrap(){
  var real=orig.apply(firebase,arguments),P='tenants/'+tid+'/',px=Object.create(real);px.__real=real;
  px.doc=function(p){return real.doc(P+(p.indexOf('admins/')===0?'members/'+p.slice(7):p))};
  px.collection=function(p){return real.collection(P+p)};
  return px;
}
Object.getOwnPropertyNames(orig).forEach(function(k){if(['length','name','prototype','caller','arguments'].indexOf(k)<0){try{wrap[k]=orig[k]}catch(e){}}});
firebase.firestore=wrap;
/* مراقبة بيانات المحل (للمالك بس) + شريط الاشتراك */
function bar(){
  var el=document.getElementById('tidybar'),s=stage(TD.tenant),t=TD.tenant;
  var ov=document.getElementById('tidylock');
  var lockedStage=(s.k==='locked'||s.k==='suspended'||s.k==='cancelled');
  if(lockedStage&&TD.isOwner){
    if(!ov){ov=document.createElement('div');ov.id='tidylock';ov.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(251,243,228,.97);display:grid;place-items:center;padding:24px;text-align:center;font-family:Readex Pro,system-ui,sans-serif;color:#1B1416';document.body.appendChild(ov)}
    var msg=s.k==='suspended'?'الحساب موقوف. كلّمنا على واتساب.':s.k==='cancelled'?'الاشتراك ملغي.':'انتهت فترتك. جدّد الاشتراك عشان التطبيق يرجع يشتغل.';
    ov.innerHTML='<div style="max-width:380px"><h2 style="margin:0 0 8px">التطبيق مقفول مؤقتًا</h2><p style="margin:0 0 16px">'+msg+'</p><a href="../app/?tab=bill" style="display:inline-block;padding:12px 22px;border:2.5px solid #1B1416;border-radius:14px;background:#FFC93C;color:#1B1416;font-weight:700;text-decoration:none;box-shadow:3px 3px 0 #1B1416">الاشتراك والدفع</a></div>';
  }else if(ov)ov.remove();
  if(!TD.isOwner||!t){if(el)el.remove();document.documentElement.style.removeProperty('--tbpad');return}
  var txt='',warn=false;
  if(s.k==='trial')txt='تجربة · باقي '+s.left+' يوم';
  else if(s.k==='grace'){txt='انتهى اشتراكك · باقي '+s.left+' يوم سماح';warn=true}
  else if(s.k==='active'&&s.left!=null&&s.left<=5){txt='الاشتراك بينتهي بعد '+s.left+' يوم';warn=true}
  if(!txt){if(el)el.remove();document.documentElement.style.removeProperty('--tbpad');return}
  if(!el){el=document.createElement('a');el.id='tidybar';el.href='../app/?tab=bill';document.body.appendChild(el)}
  document.documentElement.style.setProperty('--tbpad','64px');
  el.style.cssText='position:fixed;z-index:900;bottom:var(--tb,12px);inset-inline-end:16px;padding:8px 14px;border:2.5px solid #1B1416;border-radius:999px;font:600 13px Readex Pro,system-ui,sans-serif;color:#1B1416;text-decoration:none;box-shadow:3px 3px 0 #1B1416;background:'+(warn?'#F9B8B0':'#FFE08A');
  el.textContent=txt;
}
TD.init=function(realDb,fire){
  TD.onChange=fire;
  realDb.doc('tenants/'+tid+'/config/tidy').onSnapshot(function(d){TD.pub=d.exists?d.data():null;if(fire)fire()},function(){});
};
TD.start=function(realDb){
  if(TD.unsub)return;TD.isOwner=true;
  TD.unsub=realDb.doc('tenants/'+tid).onSnapshot(function(d){
    TD.tenant=d.exists?d.data():null;bar();
    var t=TD.tenant;if(t){var mods=PLANS[t.plan]||PLANS.Starter,cur=TD.pub;
      if(!cur||cur.plan!==t.plan||JSON.stringify(cur.mods)!==JSON.stringify(mods)){try{realDb.doc('tenants/'+tid+'/config/tidy').set({plan:t.plan,mods:mods,at:Date.now()}).catch(function(){})}catch(e){}}}
    if(TD.onChange)TD.onChange();
  },function(){});
};
TD.stop=function(){if(TD.unsub){TD.unsub();TD.unsub=null}TD.isOwner=false;TD.tenant=null;bar()};
})();
