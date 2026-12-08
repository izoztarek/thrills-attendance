(function(){
'use strict';
// رقم واتساب خدمة العملاء بصيغة دولية من غير + (مثال: 201001234567). فاضي = لسه مش مضاف.
var CONFIG={whatsapp:'201033612556',display:'01033612556'};
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function wa(msg){return CONFIG.whatsapp?'https://wa.me/'+CONFIG.whatsapp+'?text='+encodeURIComponent(msg):'#'}
function copy(text,btn){
  function done(){var o=btn.textContent;btn.textContent='اتنسخت';setTimeout(function(){btn.textContent=o},1600)}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,function(){fallback()})}else fallback();
  function fallback(){var t=document.createElement('textarea');t.value=text;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();try{document.execCommand('copy');done()}catch(e){}t.remove()}
}
function setWa(a,note,msg){
  a.href=wa(msg);
  if(!CONFIG.whatsapp){a.setAttribute('aria-disabled','true');a.addEventListener('click',function(e){e.preventDefault()});note.hidden=false}
  else{a.removeAttribute('aria-disabled');note.hidden=true}
}
function validPhone(v){return /^(\+?20|0)?1[0125]\d{8}$/.test(String(v||'').replace(/[\s-]/g,''))}
var wnum=$('#wnum');if(wnum&&CONFIG.whatsapp)wnum.textContent=CONFIG.display;

/* ===== صفحة الطلب ===== */
var of=$('#of');
if(of){
  var st={step:1,plan:'Pro',price:'599',pay:'إنستاباي'};
  var steps=$$('.st',of),dots=$$('#steps .stp');
  function show(n){
    st.step=n;
    steps.forEach(function(s){s.hidden=Number(s.dataset.step)!==n});
    dots.forEach(function(d,i){d.classList.toggle('on',i+1<=n);d.classList.toggle('done',i+1<n)});
    var first=steps[n-1].querySelector('input,button,h2');if(first&&first.focus&&n>1){var h=steps[n-1].querySelector('h2');h.setAttribute('tabindex','-1');h.focus()}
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
  function buildMsg(){
    var lines=['السلام عليكم، عايز أبدأ تجربة Tidy 14 يوم.','',
      'المحل: '+$('#shop').value.trim()+' ('+$('#type').value+')',
      'الفروع: '+($('#br').value||'1')+' | الموظفين تقريبًا: '+($('#em').value||'-'),
      'الاسم: '+$('#nm').value.trim(),'الواتساب: '+$('#ph').value.trim()];
    if($('#ml').value.trim())lines.push('الإيميل: '+$('#ml').value.trim());
    lines.push('','الباقة: '+st.plan+' ('+st.price+' ج.م / شهر بعد التجربة)','الدفع بعد التجربة: '+st.pay);
    var msg=lines.join('\n');
    $('#msg').textContent=msg;
    setWa($('#wa'),$('#wan'),msg);
    $('#cp').onclick=function(){copy(msg,$('#cp'))};
  }
  of.addEventListener('submit',function(e){e.preventDefault()});
}

/* ===== صفحة التواصل ===== */
var cf=$('#cf');
if(cf){
  function cmsg(){
    var n=$('#n').value.trim(),p=$('#p').value.trim(),m=$('#m').value.trim();
    return 'السلام عليكم، '+(m||'عندي سؤال عن Tidy.')+(n?'\nالاسم: '+n:'')+(p?'\nالواتساب: '+p:'');
  }
  function sync(){
    var m=$('#m').value.trim(),p=$('#p').value.trim(),e=$('#ce');
    if(p&&!validPhone(p)){e.textContent='رقم الواتساب مش صح.';e.hidden=false}else{e.hidden=true}
    setWaLive();
  }
  function setWaLive(){var a=$('#cwa');a.href=wa(cmsg());$('#cwan').hidden=!!CONFIG.whatsapp;if(!CONFIG.whatsapp)a.setAttribute('aria-disabled','true')}
  $('#cwa').addEventListener('click',function(e){if(!CONFIG.whatsapp)e.preventDefault()});
  $('#ccp').addEventListener('click',function(){copy(cmsg(),$('#ccp'))});
  cf.addEventListener('input',sync);cf.addEventListener('submit',function(e){e.preventDefault()});
  setWaLive();
}
})();
