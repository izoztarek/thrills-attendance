/* Thrills - الرئيسية للمدير: صفحة واحدة تقولك إيه اللي محتاج قرارك دلوقتي (حضور، نسيان انصراف، غياب، مخزون وصلاحية)
   وإزاي تعمل أهم الحاجات بضغطة. بتجمع بيانات موجودة أصلاً من غير ما تغيّر فيها حاجة. */
(function(){
'use strict';
const T=()=>window.__T;
const nf=x=>Number(x).toLocaleString(window.TLOC);

function items(){
  const t=T(),{S,esc,fmtT,fmtDate}=t;
  const out=[];
  /* 1) نسيان انصراف */
  const fl=t.forgotList?t.forgotList():[];
  if(fl.length)out.push({lvl:'bad',title:fl.length+' موظف حضوره متسجّل من غير انصراف',
    note:fl.slice(0,4).map(r=>esc(r.name)+' ('+esc(fmtDate(r.date))+')').join('، '),
    acts:fl.slice(0,3).map(r=>'<button class="btn sm" data-act="rec-fix" data-id="'+esc(r.id)+'">اقفل '+esc(r.name.split(' ')[0])+'</button>').join('')});
  /* 2) غياب النهارده */
  const dr=t.dayRows(S.today,'all');
  const ab=dr.rows.filter(x=>x.status==='absent');
  if(ab.length)out.push({lvl:'warn',title:ab.length+' غايب النهارده',note:ab.slice(0,5).map(x=>esc(x.st.name)).join('، '),
    acts:'<button class="btn sm" data-act="tab" data-t="today">افتح اليوم</button>'});
  /* 3) المخزون والصلاحية */
  const st=window.ThrillsStock&&window.ThrillsStock.ensure()?window.ThrillsStock.attention():null;
  if(st&&st.expired)out.push({lvl:'bad',title:st.expired+' دفعة خامات انتهت صلاحيتها',note:'لازم تتشال وتتسجّل هدر',acts:'<button class="btn sm" data-act="tab" data-t="expiry">افتح الصلاحية</button>'});
  if(st&&st.soon)out.push({lvl:'warn',title:st.soon+' دفعة قربت تنتهي',note:esc(window.ThrillsStock.exList().filter(x=>x.d>=0).slice(0,4).map(x=>x.b.name).join('، '))||'استخدمها الأول',acts:'<button class="btn sm" data-act="tab" data-t="expiry">افتح الصلاحية</button>'});
  if(st&&st.low)out.push({lvl:'warn',title:st.low+' خامة تحت الحد الأدنى',note:'محتاجة طلبية',acts:'<button class="btn sm" data-act="tab" data-t="stock">افتح المخزون</button>'});
  /* 0) محل لسه ما اتجهّزش */
  if(window.ThrillsSetup&&window.ThrillsSetup.needed())out.unshift({lvl:'warn',title:'جهّز المحل في دقايق',note:'اسم المحل والفروع والشيفتات والموظفين',acts:'<button class="btn sm pri" data-wz="open">ابدأ الإعداد</button>'});
  /* 4) طلبات إجازة مستنية */
  const X=window.ThrillsX;if(X&&X.leaveSub)X.leaveSub();
  const pl=X&&X.pendingLeaves?X.pendingLeaves():0;
  if(pl)out.unshift({lvl:'warn',title:pl+' طلب إجازة مستني ردك',note:'موافقة أو رفض',acts:'<button class="btn sm" data-act="tab" data-t="ledger">افتح الطلبات</button>'});
  /* 5) طلبات جديدة من موقع Tidy */
  const LD=window.ThrillsLeads;if(LD){LD.sub();const nl=LD.fresh();if(nl)out.unshift({lvl:'warn',title:nl+' طلب جديد من موقع Tidy',note:'تواصل مع صاحب الطلب على واتساب',acts:'<button class="btn sm pri" data-ld="open">افتح الطلبات</button>'})}
  return {list:out,dr,hasStock:!!st};
}

function tab(){
  const t=T(),{S,esc,fmtDate}=t;
  const {list,dr}=items(),c=dr.c;
  const exp=dr.rows.filter(x=>x.status!=='off'&&x.status!=='future'&&!x.st.orphan).length,pr=c.in+c.done,pc=exp?Math.round(pr/exp*100):0;
  const h=new Date().getHours();
  const card=x=>'<article class="item"><div class="who" style="flex:1 1 220px"><div><b>'+x.title+'</b><small>'+x.note+'</small></div></div><div class="st"><span class="pill '+x.lvl+'">'+(x.lvl==='bad'?'مهم':'انتبه')+'</span>'+x.acts+'</div></article>';
  return '<div><small class="muted">'+esc(fmtDate(S.today))+'</small><h2 style="font-size:1.4rem;margin:2px 0 0">'+(h<12?'صباح الخير':'مساء الخير')+'</h2></div>'+
    (window.TIDY?window.TIDY.linkCard(S.staff||[]):'')+
    '<section class="kpis"><div class="kpi-main"><div class="ring" style="--p:'+pc+'"><b class="num">'+pc+'%</b></div><div><b>الحضور النهارده</b><small class="muted">'+pr+' من '+exp+' موظف متوقع</small></div></div>'+
    '<div class="tiles"><div class="stat ok"><b class="num">'+c.in+'</b><span>جوه دلوقتي</span></div><div class="stat"><b class="num">'+c.done+'</b><span>خلصوا</span></div>'+
    '<div class="stat warn"><b class="num">'+c.late+'</b><span>متأخرين</span></div><div class="stat bad"><b class="num">'+c.absent+'</b><span>غايبين</span></div></div></section>'+
    '<section class="sec"><h3>محتاج قرارك دلوقتي</h3>'+(list.length?'<div class="list">'+list.map(card).join('')+'</div>':'<div class="best"><span class="star">✓</span><div><b>كله تمام</b><span>مفيش حاجة محتاجة تتدخل فيها دلوقتي.</span></div></div>')+'</section>'+
    '<section class="sec"><h3>بسرعة</h3><div class="actions">'+
    '<button class="btn pri" data-act="rec-new">+ تسجيل حضور يدوي</button><button class="btn" data-xa="fin-open">+ بند مالي (سلفة/مكافأة/خصم)</button>'+
    '<button class="btn" data-act="tab" data-t="report">تقرير الحضور</button><button class="btn" data-act="tab" data-t="stock">المخزون</button></div></section>';
}
function refresh(){
  const t=T();if(!t)return;const {S,$}=t;
  if(S.view!=='admin'||S.tab!=='home'||!$('#abody')||document.querySelector('#modal .sheet'))return;
  $('#abody').innerHTML=tab();
}
window.ThrillsHome={tab,refresh};
})();
