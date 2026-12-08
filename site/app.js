(function(){
'use strict';
// رقم واتساب خدمة العملاء بصيغة دولية من غير +. display = الشكل المعروض.
var CONFIG={whatsapp:'201033612556',display:'01033612556'};
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function wa(msg){return 'https://wa.me/'+CONFIG.whatsapp+'?text='+encodeURIComponent(msg)}
function validPhone(v){return /^(\+?20|0)?1[0125]\d{8}$/.test(String(v||'').replace(/[\s-]/g,''))}
function normPhone(v){var d=String(v||'').replace(/\D/g,'');if(d.indexOf('20')===0)d='0'+d.slice(2);if(d.length===10&&d[0]==='1')d='0'+d;return d}
var wnum=$('#wnum');if(wnum)wnum.textContent=CONFIG.display;

/* ===== حفظ الطلب في Firestore (قواعد create بس) + تنبيه ntfy للمدير ===== */
var db=null;
function getDb(){
  if(db)return db;
  try{
    if(!window.firebase||!window.FIREBASE_CONFIG)return null;
    if(!firebase.apps.length)firebase.initializeApp(window.FIREBASE_CONFIG);
    db=firebase.firestore();return db;
  }catch(e){return null}
}
function recently(){try{var t=Number(localStorage.getItem('tidy_lead_ts')||0);return Date.now()-t<45000}catch(e){return false}}
function mark(){try{localStorage.setItem('tidy_lead_ts',String(Date.now()))}catch(e){}}
function notify(title,msg){
  var d=getDb();if(!d)return;
  d.doc('config/main').get().then(function(s){
    var t=s.exists&&s.data().ntfyTopic;if(!t)return;
    fetch('https://ntfy.sh/',{method:'POST',body:JSON.stringify({topic:t,title:title,message:msg,priority:4,tags:['bell']})}).catch(function(){});
  }).catch(function(){});
}
function saveLead(data){
  var d=getDb();
  if(!d)return Promise.reject(new Error('nodb'));
  if(recently())return Promise.reject(new Error('rate'));
  var doc=Object.assign({status:'new',createdAt:firebase.firestore.FieldValue.serverTimestamp()},data);
  return d.collection('leads').add(doc).then(function(){mark();
    notify('Tidy - '+(data.kind==='trial'?'طلب تجربة جديد':'رسالة جديدة'),(data.shop?data.shop+' - ':'')+(data.name||'')+' '+(data.phone||''));
  });
}

/* ===== صفحة الطلب ===== */
var of=$('#of');
if(of){
  var st={step:1,plan:'Pro',price:'599',pay:'إنستاباي',sending:false};
  var steps=$$('.st',of),dots=$$('#steps .stp');
  function show(n){
    st.step=n;
    steps.forEach(function(s){s.hidden=Number(s.dataset.step)!==n});
    dots.forEach(function(d,i){d.classList.toggle('on',i+1<=n);d.classList.toggle('done',i+1<n)});
    if(n>1){var h=steps[n-1].querySelector('h2');if(h){h.setAttribute('tabindex','-1');h.focus()}}
    if(n===4)buildMsg();
  }
  $$('[data-plan]',of).forEach(function(b){b.addEventListener('click',function(){
    st.plan=b.dataset.plan;st.price=b.dataset.price;
    $$('[data-plan]',of).forEach(function(x){var on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});
    $('#sp').textContent=st.plan;$('#spr').textContent=st.price;
  })});
  $$('[data-pay]',of).forEach(function(b){b.addEventListener('click',function(){st.pay=b.dataset.pay})});
  function err(id,t){var e=$(id);e.textContent=t;e.hidden=!t}
  function next(){
    if(st.step===2){
      var shop=$('#shop').value.trim(),nm=$('#nm').value.trim(),ph=$('#ph').value.trim(),ml=$('#ml').value.trim();
      if(!shop||!nm){err('#e2','اكتب اسم المحل واسمك.');return}
      if(!validPhone(ph)){err('#e2','رقم الواتساب لازم يكون رقم موبايل مصري صحيح.');return}
      if(ml&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ml)){err('#e2','الإيميل مش مكتوب صح.');return}
      err('#e2','');
    }
    if(st.step===3){
      if(!$('#agree').checked){err('#e3','لازم توافق على الشروط وسياسة الخصوصية.');return}
      err('#e3','');
    }
    show(Math.min(4,st.step+1));
  }
  $$('[data-next]',of).forEach(function(b){b.addEventListener('click',next)});
  $$('[data-back]',of).forEach(function(b){b.addEventListener('click',function(){show(Math.max(1,st.step-1))})});
  function payload(){
    return {kind:'trial',shop:$('#shop').value.trim().slice(0,80),type:$('#type').value,
      branches:Number($('#br').value)||1,staff:Number($('#em').value)||0,
      name:$('#nm').value.trim().slice(0,80),phone:normPhone($('#ph').value),email:$('#ml').value.trim().slice(0,120),
      plan:st.plan,pay:st.pay};
  }
  function textOf(p){
    var l=['السلام عليكم، عايز أبدأ تجربة Tidy 14 يوم.','','المحل: '+p.shop+' ('+p.type+')','الفروع: '+p.branches+' | الموظفين تقريبًا: '+(p.staff||'-'),'الاسم: '+p.name,'الواتساب: '+p.phone];
    if(p.email)l.push('الإيميل: '+p.email);
    l.push('','الباقة: '+p.plan+' ('+st.price+' ج.م / شهر بعد التجربة)','الدفع بعد التجربة: '+p.pay);
    return l.join('\n');
  }
  function buildMsg(){$('#msg').textContent=textOf(payload());$('#e4').hidden=true}
  $('#send').addEventListener('click',function(){
    if(st.sending)return;
    if($('#hp').value){return}
    var p=payload(),btn=$('#send');
    st.sending=true;btn.disabled=true;btn.textContent='بيتبعت...';
    saveLead(p).then(function(){
      $('#s4a').hidden=true;$('#s4c').hidden=true;$('#s4b').hidden=false;
      $('#okp').textContent=p.phone;$('#wa').href=wa(textOf(p));
      $('#okh').focus();
    }).catch(function(e){
      btn.disabled=false;btn.textContent='ابعت الطلب';
      if(e&&e.message==='rate'){err('#e4','استنى شوية قبل ما تبعت طلب تاني.');return}
      $('#s4c').hidden=false;$('#wa2').href=wa(textOf(p));
    }).then(function(){st.sending=false});
  });
  of.addEventListener('submit',function(e){e.preventDefault()});
}

/* ===== صفحة التواصل ===== */
var cf=$('#cf');
if(cf){
  function cmsg(){
    var n=$('#n').value.trim(),p=$('#p').value.trim(),m=$('#m').value.trim();
    return 'السلام عليكم، '+(m||'عندي سؤال عن Tidy.')+(n?'\nالاسم: '+n:'')+(p?'\nالواتساب: '+p:'');
  }
  function setWaLive(){$('#cwa').href=wa(cmsg())}
  function sync(){
    var p=$('#p').value.trim(),e=$('#ce');
    if(p&&!validPhone(p)){e.textContent='رقم الواتساب مش صح.';e.hidden=false}else{e.hidden=true}
    setWaLive();
  }
  $('#csend').addEventListener('click',function(){
    var e=$('#ce'),n=$('#n').value.trim(),p=$('#p').value.trim(),m=$('#m').value.trim();
    if($('#chp').value)return;
    if(!n||!m){e.textContent='اكتب اسمك ورسالتك.';e.hidden=false;return}
    if(!validPhone(p)){e.textContent='رقم الواتساب لازم يكون رقم موبايل مصري صحيح.';e.hidden=false;return}
    e.hidden=true;var b=$('#csend');b.disabled=true;
    saveLead({kind:'message',name:n.slice(0,80),phone:normPhone(p),message:m.slice(0,500)}).then(function(){
      $('#cok').hidden=false;b.textContent='اتبعتت';
    }).catch(function(x){
      b.disabled=false;
      e.textContent=(x&&x.message==='rate')?'استنى شوية قبل ما تبعت رسالة تانية.':'تعذّر الإرسال من الموقع. استخدم واتساب بدل كده.';e.hidden=false;
    });
  });
  cf.addEventListener('input',sync);cf.addEventListener('submit',function(e){e.preventDefault()});
  setWaLive();
}
})();
