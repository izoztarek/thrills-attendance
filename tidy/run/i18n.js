/* Tidy - language switch (Arabic / English).
   The UI is written in Arabic. In English mode a small runtime translator swaps the static Arabic fragments
   (looked up in i18n-en.js) in text nodes and attributes. No business logic, data or APIs are touched.
   Names and other data typed by users stay as they were entered. */
(function(){
  var lang='ar';try{lang=localStorage.getItem('tidyrun.lang')==='en'?'en':'ar'}catch(e){}
  window.__lang=lang;
  window.TLOC=lang==='en'?'en-GB':'ar-EG-u-nu-latn';
  var de=document.documentElement;
  de.setAttribute('lang',lang);de.setAttribute('dir',lang==='en'?'ltr':'rtl');
  window.setLang=function(l){try{localStorage.setItem('tidyrun.lang',l==='en'?'en':'ar')}catch(e){}location.reload()};
  if(lang!=='en')return;
  var D=window.TIDY_EN||{},AR=/[؀-ۿ]/,LET='\\u0621-\\u064A';
  var keys=Object.keys(D).sort(function(a,b){return b.length-a.length});
  var re=new RegExp('(?<![' +LET+ '])(?:'+keys.map(function(k){return k.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&')}).join('|')+')(?![' +LET+ '])','g');
  var U1=new RegExp('(\\d)\\s*\u062F(?![' +LET+ '])','g'),U2=new RegExp('(\\d)\\s*\u0633(?![' +LET+ '])','g'),
      AP=new RegExp('(\\d:\\d\\d)\\s*([\u0635\u0645])(?![' +LET+ '])','g');
  function tr(s){
    if(!AR.test(s))return s;
    s=s.replace(AP,function(_,t,p){return t+(p==='\u0635'?' AM':' PM')}).replace(U1,'$1 m').replace(U2,'$1 h');
    return AR.test(s)?s.replace(re,function(m){return D[m]}):s}
  var ATTR=['placeholder','title','aria-label','alt'];
  function fixEl(el){
    for(var i=0;i<ATTR.length;i++){var v=el.getAttribute&&el.getAttribute(ATTR[i]);if(v&&AR.test(v)){var n=tr(v);if(n!==v)el.setAttribute(ATTR[i],n)}}
    if(el.tagName==='INPUT'&&(el.type==='button'||el.type==='submit')&&el.value&&AR.test(el.value)){var q=tr(el.value);if(q!==el.value)el.value=q}
  }
  function walk(root){
    if(root.nodeType===3){var p=root.parentNode;if(p&&(p.tagName==='SCRIPT'||p.tagName==='STYLE'||p.tagName==='TEXTAREA'))return;var v=root.nodeValue;if(AR.test(v)){var n=tr(v);if(n!==v)root.nodeValue=n}return}
    if(root.nodeType!==1)return;
    if(root.tagName==='SCRIPT'||root.tagName==='STYLE')return;
    fixEl(root);
    var w=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,null),n;
    while((n=w.nextNode())){
      if(n.nodeType===3){var pp=n.parentNode;if(pp&&(pp.tagName==='SCRIPT'||pp.tagName==='STYLE'||pp.tagName==='TEXTAREA'))continue;var t=n.nodeValue;if(AR.test(t)){var r=tr(t);if(r!==t)n.nodeValue=r}}
      else fixEl(n);
    }
  }
  var busy=false;
  var mo=new MutationObserver(function(list){
    if(busy)return;busy=true;
    try{list.forEach(function(m){
      if(m.type==='childList')m.addedNodes.forEach(walk);
      else if(m.type==='characterData')walk(m.target);
      else if(m.type==='attributes')fixEl(m.target);
    })}finally{busy=false}
  });
  function start(){
    var app=document.getElementById('app');if(app){app.setAttribute('lang','en');app.setAttribute('dir','ltr')}
    document.title=tr(document.title);
    walk(document.body);
    mo.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTR});
  }
  if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
  window.tidyTr=tr;
})();
