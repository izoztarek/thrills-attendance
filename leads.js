/* Thrills - طلبات موقع Tidy (تجربة / رسائل): بتتخزن من الموقع في leads، والمدير بيشوفها ويغيّر حالتها من هنا */
(function(){
'use strict';
const T=()=>window.__T;
const L={list:[],uid:null,unsub:null,open:false};
const ST={new:['جديد','warn'],contacted:['اتكلمنا','ok'],active:['مفعّل','ok'],rejected:['مرفوض','bad']};
function sub(){
  const t=T();if(!t)return;const S=t.S;const u=S.fbUser&&S.fbUser.uid;if(!S.isAdmin||!u||!S.db||L.uid===u)return;
  if(L.unsub){try{L.unsub()}catch(e){}}L.uid=u;
  L.unsub=S.db.collection('leads').orderBy('createdAt','desc').limit(60).onSnapshot(q=>{
    L.list=t.mapDocs(q);
    if(L.open&&document.querySelector('#modal .sheet [data-ld-box]'))draw();
    else if(S.view==='admin'&&S.tab==='home'&&window.ThrillsHome&&!document.querySelector('#modal .sheet'))window.ThrillsHome.refresh();
  },()=>{});
}
const fresh=()=>L.list.filter(r=>(r.status||'new')==='new').length;
const wnum=p=>{let d=String(p||'').replace(/\D/g,'');if(d.startsWith('0'))d='2'+d;return d};
const when=r=>{const d=r.createdAt&&r.createdAt.toDate?r.createdAt.toDate():null;return d?d.toLocaleString('ar-EG',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):''};
function button(){sub();const n=fresh();return '<section class="sec"><h3>طلبات موقع Tidy</h3><small>الناس اللي سجلوا من الموقع أو بعتوا رسالة.</small><div class="actions"><button type="button" class="btn" data-ld="open">افتح الطلبات'+(n?' ('+n+' جديد)':'')+'</button></div></section>'}
function card(r){
  const {esc}=T();const s=ST[r.status||'new']||ST.new;const tr=r.kind==='trial';
  const w='https://wa.me/'+wnum(r.phone);
  const bt=(k,l)=>'<button type="button" class="btn sm'+((r.status||'new')===k?' pri':'')+'" data-ld="st" data-id="'+esc(r.id)+'" data-v="'+k+'">'+l+'</button>';
  return '<div class="item" style="flex-direction:column;align-items:stretch;gap:8px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>'+esc(r.name||'')+(r.shop?' - '+esc(r.shop):'')+'</b><span class="pill '+s[1]+'">'+s[0]+'</span></div>'+
    '<small>'+(tr?'طلب تجربة':'رسالة')+' · '+esc(when(r))+(tr?' · '+esc(r.type||'')+' · فروع: '+esc(r.branches||1)+' · موظفين: '+esc(r.staff||'-')+' · '+esc(r.plan||'')+' · '+esc(r.pay||''):'')+(r.email?' · '+esc(r.email):'')+'</small>'+
    (r.message?'<div class="line" style="padding:8px 12px;white-space:pre-wrap">'+esc(r.message)+'</div>':'')+
    '<div class="actions" style="flex-wrap:wrap"><a class="btn sm" href="tel:'+esc(r.phone)+'">'+esc(r.phone||'')+'</a><a class="btn sm" href="'+esc(w)+'" target="_blank" rel="noopener">واتساب</a>'+bt('contacted','اتكلمنا')+bt('active','مفعّل')+bt('rejected','مرفوض')+'<button type="button" class="btn sm bad" data-ld="del" data-id="'+esc(r.id)+'">مسح</button></div></div>';
}
function draw(){
  const {openModal}=T();L.open=true;
  openModal('<div data-ld-box><h2>طلبات موقع Tidy</h2>'+(L.list.length?'<div class="list">'+L.list.map(card).join('')+'</div>':'<div class="empty">مفيش طلبات لسه</div>')+'<div class="actions"><button class="btn" data-act="close">قفل</button></div></div>','wide');
}
document.addEventListener('click',async e=>{
  const b=e.target.closest&&e.target.closest('[data-ld]');if(!b)return;
  const t=T();if(!t)return;const k=b.dataset.ld;
  if(k==='open'){sub();draw();return}
  if(k==='st'){if(await t.wr(()=>t.S.db.doc('leads/'+b.dataset.id).update({status:b.dataset.v})))t.toast('اتحدّثت الحالة');return}
  if(k==='del'){if(!window.confirm('تمسح الطلب ده نهائيًا؟'))return;if(await t.wr(()=>t.S.db.doc('leads/'+b.dataset.id).delete()))t.toast('اتمسح')}
});
new MutationObserver(()=>{if(L.open&&!document.querySelector('#modal .sheet'))L.open=false}).observe(document.body,{childList:true,subtree:true});
window.ThrillsLeads={sub,fresh,button};
})();
