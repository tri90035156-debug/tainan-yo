/* 臺南遊：每個遊戲共用的程式（2026-10-19 從各遊戲搬出來）。
   遊戲檔要先定義：ICON、icon()、STOPS、buildMap()、decorate()、LV、MAPS、GAMES（start 和各關的小遊戲）、KEY；
   可以另外定義：ERA0（地圖一開始是 now 還是 past，預設 now）、LEARN（延伸閱讀的網址）、NOTE（完成頁的給大人和資料來源小字）。
   這支程式要放在遊戲自己的 <script> 後面載入。 */
// 介面 v2（2026-12-23 試作，2026-12-24 變成預設）：手機、平板、電腦都是新版；網址加 ?v=1 才是原本的舊版。樣式都是 .v2 開頭
var V2=!/[?&]v=1(&|$)/.test(location.search),v2D=0;
if(V2)document.documentElement.classList.add('v2');
var ERA0=typeof ERA0==='string'?ERA0:'now';
var LEARN=typeof LEARN==='string'?LEARN:'';
var NOTE=typeof NOTE==='string'?NOTE:'';
// 發現錯誤：完成頁小字的最後一行（2026-11-13）。信箱要和首頁最下面「寫信給我們」的一樣，工具/全站檢查.py 會比對
var MAIL='tri90035156@gmail.com';
function reportLink(){var h=document.querySelector('h1'),n=h?h.textContent.trim():document.title;
  return 'Found a mistake? <a class="rep" href="mailto:'+MAIL+'?subject='+encodeURIComponent('Tainan Yo: mistake in '+n)+'">Tell us</a>'}
// 分享給朋友（完成頁，架構審查 3-2，2026-11-13）：分享出去的一律是正式網站的網址（合輯、本機也一樣）。
// SITE 要和首頁 index.html 的 SITE 一樣，工具/全站檢查.py 會比對。
// 遊戲的網址：正式站每頁有 <link rel="canonical">（上線版/製作上線版.py 加的）就用它；沒有就看檔名（分享版、外語版的 oldtree.html、en/nanke.html）；
// 都看不出來（本機的 資料夾/kids-cute.html）就分享首頁。
var SITE='https://tainanyo.tw';
function shareUrl(){var c=document.querySelector('link[rel="canonical"]'),h=c&&c.getAttribute('href')||'';if(h.indexOf(SITE+'/')===0)return h;
  var m=location.pathname.match(/\/((?:en|ja|ko)\/)?([a-z][a-z0-9-]*)\.html$/);if(m&&m[2]!=='kids-cute'&&m[2]!=='index')return SITE+'/'+(m[1]||'')+m[2]+'.html';
  return SITE+'/'}
// 手機用系統的分享（LINE、訊息⋯）；不支援就複製網址，按鈕的字變「已經複製網址」2 秒
function shareGame(btn){var h=document.querySelector('h1'),title=(h?h.textContent.trim():document.title)+' | Tainan Yo',url=shareUrl(),t0=btn.textContent;
  function done(){btn.textContent='Link copied';clearTimeout(btn._t);btn._t=setTimeout(function(){btn.textContent=t0},2000)}
  function old(){var ok=false;try{var ta=document.createElement('textarea');ta.value=url;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.appendChild(ta);ta.select();ok=document.execCommand('copy');ta.remove()}catch(e){}
    if(ok)done();else window.prompt('Copy this link:',url)}
  function copy(){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(url).then(done,old);else old()}
  if(navigator.share)navigator.share({title:title,url:url}).catch(function(e){if(!e||e.name!=='AbortError')copy()});else copy()}
// 注音（ZY，工具/做注音.py 做的）和詞卡（WORDS：點粗體字看小圖），遊戲沒有就不出現（2026-10-26）
var ZY=typeof ZY==='object'?ZY:null,WORDS=typeof WORDS==='object'?WORDS:null;

/* ---------- 狀態 ---------- */
var store={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
// 每次打開都從頭開始，不記錄玩到哪裡（使用者 2026-10-17 要求）；順便清掉以前存的進度
var st={far:0,done:{0:1},name:''};store.set=function(){};try{localStorage.removeItem(KEY)}catch(e){}
function save(){store.set(KEY,JSON.stringify(st))}
function nStamps(){var n=0;LV.forEach(function(l,i){if(l.stamp&&st.done[i])n++});return n}
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 地圖操作 ---------- */
var map=document.getElementById('map');map.innerHTML=buildMap();decorate();
var pinEl=document.getElementById('pin');
var vb=[0,0,800,600],camRaf=0;
function cam(t){
  cancelAnimationFrame(camRaf);var from=vb.slice(),t0=performance.now(),D=reduce?1:900;
  (function step(now){var q=Math.max(0,Math.min(1,(now-t0)/D)),e=q<.5?2*q*q:1-Math.pow(-2*q+2,2)/2;vb=from.map(function(v,k){return v+(t[k]-v)*e});map.setAttribute('viewBox',vb.join(' '));if(q<1)camRaf=requestAnimationFrame(step)})(t0);
}
function setEra(e){
  map.classList.toggle('now',e==='now');
  document.querySelectorAll('.era button').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.era===e)});
}
document.querySelectorAll('.era button').forEach(function(b){b.addEventListener('click',function(){setEra(b.dataset.era)})});
map.querySelectorAll('.stop').forEach(function(g){g.addEventListener('click',function(){var lv=+g.dataset.lv;if(lv<=st.far&&lv!==cur)go(lv)})});  // 點到現在這一關的點不重來（2026-12-23：先答題的關，圓裡是地圖，點到自己的點整關被重設）

/* ---------- 上方舞台：地圖或小遊戲畫面 ---------- */
var sceneEl=document.getElementById('scene'),peek=document.getElementById('peek'),eraBox=document.querySelector('.era'),sceneTimer=0;
var stage=document.getElementById('stage'),loops=[];
function stopLoops(){loops.forEach(function(f){f()});loops=[]}
// 寬螢幕（左右兩欄）時舞台填滿左欄；手機直拿時舞台縮到剛好放得下遊戲圖
var wide=window.matchMedia?matchMedia('(min-width:700px) and (min-aspect-ratio:5/4)'):{matches:false};
// 手機上捲動時，網址列會縮起來、畫面變高；圓的大小只在轉方向（寬度變了）時才重算，免得文字和按鈕跟著跳（2026-10-25）
var baseW=innerWidth,baseH=innerHeight;
function fitStage(){
  // 圓的大小：手機上幾乎滿版寬、最多六成高（2026-10-25 放大）；寬螢幕填滿左欄
  var svg=sceneEl.hidden?null:sceneEl.querySelector('svg'),disc=stage.querySelector('.disc'),W=stage.clientWidth,D;
  if(wide.matches){stage.style.height='';D=Math.min(W,stage.clientHeight)-36}
  else{if(innerWidth!==baseW){baseW=innerWidth;baseH=innerHeight}D=Math.min(W-10,Math.round(baseH*.6));if(V2&&v2D)D=Math.min(D,v2D);stage.style.height=(D+(V2?14:32))+'px'}
  D=Math.max(180,D);disc.style.width=disc.style.height=D+'px';stage.style.setProperty('--d',D+'px');
  if(!svg)return;
  // 長方形的遊戲圖剛好放進圓裡（四個角都不被切掉）
  var vb=svg.viewBox.baseVal,a=vb.height/vb.width,sw=D*Math.min(.93,Math.cos(Math.atan(a))*1.06),sh=sw*a,k=sw/vb.width,top=(D-sh)/2,g=null,gy=-1;
  svg.style.width=sw+'px';svg.style.height=sh+'px';
  // 遊戲圖最下面那條地面或水面，往下延伸到圓的底部（viewBox 可以不從 0 0 開始，用來把圖放大）
  [].forEach.call(svg.children,function(r){if(r.tagName!=='rect')return;var x=+r.getAttribute('x')||0,w=+r.getAttribute('width')||0,y=+r.getAttribute('y')||0,h=+r.getAttribute('height')||0;if(x<=vb.x&&x+w>=vb.x+vb.width&&y>vb.y&&y+h>=vb.y+vb.height-1&&y>gy){g=r;gy=y}});
  var sky=svg.style.background||'#DFF3F8';
  sceneEl.style.background=g?'linear-gradient('+sky+' '+(top+(gy-vb.y)*k)+'px,'+g.getAttribute('fill')+' 0)':sky;
}
new MutationObserver(function(){if(!sceneEl.hidden)fitStage()}).observe(sceneEl,{childList:true});
addEventListener('resize',fitStage);
function showMap(){sceneEl.hidden=true;eraBox.hidden=false;peek.className='back';peek.textContent='Back to game';peek.hidden=!sceneEl.firstChild;fitStage()}
function showGame(){if(!sceneEl.firstChild)return;sceneEl.hidden=false;eraBox.hidden=true;peek.className='';peek.textContent='Where is this?';peek.hidden=false;fitStage()}
function setScene(html,delay){
  clearTimeout(sceneTimer);sceneEl.innerHTML=html;var svg=sceneEl.querySelector('svg');
  if(svg){svg.setAttribute('preserveAspectRatio','xMidYMax meet');sceneEl.style.background=svg.style.background||'#DFF3F8'}
  if(delay&&!reduce){showMap();peek.hidden=true;sceneTimer=setTimeout(showGame,delay)}else showGame();
  return sceneEl;
}
function clearScene(){clearTimeout(sceneTimer);stopLoops();sceneEl.innerHTML='';showMap()}
// 手指按完按鈕、畫面馬上換掉時，瀏覽器補送的那一下 click 會落在剛出現的「Where is this?」上，把遊戲切回地圖（開了減少動態效果按「出發」會中）；按完按鈕 700 毫秒內不算（2026-11-29）
var tapT=0;
peek.addEventListener('click',function(){if(Date.now()-tapT<700)return;if(sceneEl.hidden)showGame();else showMap()});

/* ---------- 卡片 ---------- */
var card=document.getElementById('card'),cur=0;
card.addEventListener('click',function(e){if(e.target.closest('.big')&&sceneEl.hidden)showGame()});
function chips(pop){
  var h='';LV.forEach(function(l,i){if(l.stamp)h+='<i class="'+(st.done[i]?'on':'')+(pop===i?' pop':'')+'">'+(st.done[i]?icon(l.stamp[0]):'')+'</i>'});
  document.getElementById('chips').innerHTML=h;
}
function el(html){var d=document.createElement('div');d.innerHTML=html;return d}
function say(box,text,again){box.hidden=false;box.className='say'+(again?' again':'');box.innerHTML=text}
// 減少動態效果時只把短的動畫等待歸零；3 秒以上的是「玩家沒動作才出現的提示」，照原本時間（2026-11-30：8 秒提示一進關就跑出來、在畫面外）
function later(fn,ms){var t=setTimeout(fn,reduce&&ms<3000?0:ms);loops.push(function(){clearTimeout(t)})}
// 捲到看得到 node：手機上圓黏在畫面上方、上一關／下一關黏在下面，要捲到兩個中間，不能躲在圓的後面（2026-10-25：選項的上半被圓蓋住，按不到）
// topNode：放不下時，至少要露出它的上緣（題目用：「想一想」小標可以躲到圓後面，題目那一句和三個選項要看得到，2026-11-29）
function into(node,topNode){setTimeout(function(){var bh=reduce?'auto':'smooth';
  if(getComputedStyle(stage).position!=='sticky'){node.scrollIntoView({block:'nearest',behavior:bh});return}
  // 圓黏住以後的下緣＝圓的高度；捲完還沒黏住的話，圓會跟著往上，不會蓋到
  var r=node.getBoundingClientRect(),ft=document.querySelector('.foot'),H=stage.offsetHeight+12,bot=(ft?ft.getBoundingClientRect().top:innerHeight)-(topNode?3:10),
    nat=document.getElementById('top').getBoundingClientRect().bottom,d=Math.max(0,r.bottom-bot);
  var rt=(topNode||node).getBoundingClientRect().top;if(nat-d<=0&&rt-d<H)d=rt-H;
  if(Math.abs(d)>1)window.scrollBy({top:d,behavior:bh})},50)}
// 按鈕：手指放開就算（手機上 click 有時候會被吃掉，要按很用力才有反應）；滑動捲頁不算
function tap(b,fn){var id=null,sx=0,sy=0,t=0;
  b.addEventListener('pointerdown',function(e){if(e.pointerType==='mouse')return;id=e.pointerId;sx=e.clientX;sy=e.clientY});
  b.addEventListener('pointerup',function(e){if(e.pointerId!==id)return;id=null;if(!b.disabled&&Math.hypot(e.clientX-sx,e.clientY-sy)<16){t=tapT=Date.now();fn()}});
  b.addEventListener('pointercancel',function(){id=null});
  b.addEventListener('click',function(){if(Date.now()-t<700||Date.now()-tapT<500||b.disabled)return;fn()})}  // tapT：剛按過別顆（例如詞卡的 ×）以後瀏覽器補送的 click 會落在下面這顆上，不算（2026-12-23：關詞卡時按到下面的「怎麼玩」）
function onKey(node,fn){node.addEventListener('click',fn);node.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();fn()}})}
// 按鈕手指一放開就送出 click（遊戲自己綁的 click 照常會收到），之後瀏覽器自己的 click 不再重複
function fastClick(b){var id=null,sx=0,sy=0,t=0;
  b.addEventListener('click',function(e){if(e._fast)return;if(Date.now()-t<700||Date.now()-tapT<500){e.stopImmediatePropagation();e.preventDefault()}},true);
  b.addEventListener('pointerdown',function(e){if(e.pointerType==='mouse')return;id=e.pointerId;sx=e.clientX;sy=e.clientY});
  b.addEventListener('pointerup',function(e){if(e.pointerId!==id)return;id=null;if(b.disabled||Math.hypot(e.clientX-sx,e.clientY-sy)>=16)return;t=tapT=Date.now();var ev=new MouseEvent('click',{bubbles:true,cancelable:true});ev._fast=1;b.dispatchEvent(ev)});
  b.addEventListener('pointercancel',function(){id=null});return b}
function bigBtn(area,text,blue){var b=el('<button class="big'+(blue?' blue':'')+'" type="button">'+text+'</button>').firstChild;fastClick(b);area.appendChild(b);into(b);return b}

function whyHTML(l){return l.why?'<details class="why"><summary>'+l.why[0]+'</summary><p>'+l.why[1]+'</p></details>':''}
function win(i){
  if(st.done[i])return;st.done[i]=1;st.far=Math.max(st.far,i+1);save();chips(i);paint();
  var l=LV[i],box=el('<div class="got"><span class="seal'+(reduce?'':' pop')+'">'+icon(l.stamp[0])+'</span><p>Stamp: '+l.stamp[1]+'!<br>Tap “Next” to go on.</p></div>'+whyHTML(l));
  var nb=card.querySelector('.redo')||card.querySelector('.notes');if(nb)card.insertBefore(box,nb);else card.appendChild(box);into(box);
}
function render(i){
  var l=LV[i];
  var top=document.getElementById('top');top.innerHTML='<p class="kick">'+l.kick+'</p><h2>'+l.h+'</h2>';
  card.innerHTML=l.html+(l.task?'<p class="task">'+l.task+'</p>':'');
  if(WORDS&&l.game==='start')card.insertAdjacentHTML('beforeend','<p class="whint">Tip: tap a word with <b class="w demo">dots</b> under it to see a picture.</p>');
  [top,card].forEach(function(n){n.classList.remove('enter');void n.offsetWidth;n.classList.add('enter')});
  card.scrollTop=0;if(!wide.matches)window.scrollTo(0,0);
  var area=document.createElement('div');card.appendChild(area);
  // 提醒、給大人：全部移到卡片最下面
  var ns=card.querySelectorAll(':scope>p.note');if(ns.length){var nb=document.createElement('div');nb.className='notes';
    [].forEach.call(ns,function(n){if(!/^\s*For grown-ups/.test(n.textContent)){n.innerHTML=n.innerHTML.replace(/^\s*提醒\s*[：:]\s*/,'');n.insertAdjacentHTML('afterbegin','<b>Tip</b>　')}nb.appendChild(n)});card.appendChild(nb)}
  // 去現場看看：Google 地圖連結放在卡片最下面的小字（完成頁列出全部）
  var mp=MAPS[i];if(l.game==='end'){var seen={};mp=[];Object.keys(MAPS).forEach(function(k){MAPS[k].forEach(function(m){if(!seen[m[0]]){seen[m[0]]=1;mp.push(m)}})})}
  if(mp&&mp.length){var nb2=card.querySelector(':scope>.notes');if(!nb2){nb2=document.createElement('div');nb2.className='notes';card.appendChild(nb2)}
    nb2.insertAdjacentHTML('beforeend','<p class="note maps">Go and see it (Google Maps): '+mp.map(function(m){return '<a href="https://www.google.com/maps/search/?api=1&amp;query='+encodeURIComponent(m[1])+'" target="_blank" rel="noopener">'+m[0]+'</a>'}).join(', ')+'</p>')}
  // 延伸閱讀：每一關卡片最下面的小字（另開分頁，遊戲不會中斷）；完成頁另有按鈕
  if(LEARN&&l.game!=='end'){var nb3=card.querySelector(':scope>.notes');if(!nb3){nb3=document.createElement('div');nb3.className='notes';card.appendChild(nb3)}
    nb3.insertAdjacentHTML('beforeend','<p class="note maps">For grown-ups: <a href="'+LEARN+'" target="_blank" rel="noopener">Further reading</a> (background, visiting with kids, sources)</p>')}
  if(st.done[i]&&l.stamp){
    area.innerHTML=(l.win?'<p class="say">'+l.win+'</p>':'')+(l.q?'<p class="say">'+l.q.e+'</p>':'')+whyHTML(l)+'<div class="got"><span class="seal">'+icon(l.stamp[0])+'</span><p>Stamped: '+l.stamp[1]+'</p></div><button class="again-btn" type="button">Play this level again</button>';
    tap(area.querySelector('.again-btn'),function(){restart(i)});
    return;
  }
  GAMES[l.game](area,i,l);
  // 每一關都可以重來（2026-10-25 使用者反映：玩壞了只能從第 1 關重玩）
  if(l.game!=='start'&&l.game!=='end'){var rb=el('<button class="again-btn redo" type="button">Restart this level</button>').firstChild;card.insertBefore(rb,area.nextSibling);
    tap(rb,function(){restart(i)})}
  // 開場「出發」旁邊：延伸閱讀的小圓按鈕（玩過的人不用再玩一次就能看；另開分頁）
  if(l.game==='start'&&LEARN){var b0=area.querySelector('.big');if(b0){var row=document.createElement('div');row.className='go-row';b0.parentNode.insertBefore(row,b0);row.appendChild(b0);row.insertAdjacentHTML('beforeend','<a class="learn-round" href="'+LEARN+'" target="_blank" rel="noopener">Read<br>more</a>')}}
}
var replay=-1;
// 同一關重新玩：停掉動畫，遊戲從頭開始（玩過的關卡，章還是留著）
function restart(i){stopLoops();var keep=st.done[i];delete st.done[i];render(i);if(keep)st.done[i]=keep;replay=keep?i:-1;paint();if(!wide.matches)window.scrollTo(0,0)}
function finish(i){if(replay===i){replay=-1;render(i);return}win(i)}

function quiz(area,l,done){
  var q=l.q,box=el('<p class="kick" style="margin-top:6px">'+(q.field?'Look around you':'Think about it')+'</p><p>'+q.t+'</p>');
  var opts=document.createElement('div');
  q.o.forEach(function(t,j){
    var b=document.createElement('button');b.type='button';b.className='opt';b.textContent=t;
    tap(b,function(){if(b.disabled)return;
      if(j===q.a){opts.querySelectorAll('.opt').forEach(function(x){x.disabled=true});b.classList.add('yes');say(msg,q.e);if(sk)sk.remove();done()}
      // 答錯：提示整行露出來；放不下時，上面的選項可以躲到圓後面，至少留最後一個還能按的（2026-11-30：矮手機上提示下半被底部列蓋住）
      else{b.classList.add('no');b.disabled=true;say(msg,q.hint,1);var en=opts.querySelectorAll('.opt:not(:disabled)');into(msg,en[en.length-1]||opts)}
    });opts.appendChild(b)});
  box.appendChild(opts);var msg=document.createElement('p');msg.hidden=true;box.appendChild(msg);
  var sk=null;if(q.field){sk=el('<button class="skip" type="button">Not there now? Skip</button>').firstChild;tap(sk,function(){opts.querySelectorAll('.opt').forEach(function(x){x.disabled=true});say(msg,'Skipped. '+q.e);sk.remove();done()});box.appendChild(sk)}
  area.appendChild(box);into(box,box.children[1]);
}
// 把螢幕上的點換成插圖裡的座標
function toSvg(svg,e){var m=svg.getScreenCTM();if(!m)return {x:-999,y:-999};var p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(m.inverse())}
// 在插圖上拖手指：down、move、up 都換成插圖座標
function drag(svg,fn){
  var on=false;svg.style.touchAction='none';
  svg.addEventListener('pointerdown',function(e){on=true;try{svg.setPointerCapture(e.pointerId)}catch(_){}fn('down',toSvg(svg,e),e)});
  svg.addEventListener('pointermove',function(e){if(on||e.pointerType==='mouse')fn(on?'move':'hover',toSvg(svg,e),e)});
  ['pointerup','pointercancel'].forEach(function(t){svg.addEventListener(t,function(e){if(on){on=false;fn('up',toSvg(svg,e),e)}})});
}

GAMES.end=function(area,i,l){
    // 回顧：每一段把鏡頭飛到那一關的地點，下面講那一關做了什麼
    var steps=[];LV.forEach(function(v,k){if(v.stamp&&k>0)steps.push(k)});
    var n=-1,firstTime=nStamps()===steps.length;
    area.innerHTML='<div class="recap" aria-live="polite"></div><button class="big" type="button">Look<br>back</button><p class="rn"></p><p class="share"><button class="share-btn" type="button">Share with friends</button></p>'+(LEARN?'<p class="learn"><a class="learn-btn" href="'+LEARN+'" target="_blank" rel="noopener">For grown-ups: further reading</a></p>':'')+'<p><button class="again-btn" type="button">Start the game over</button></p><p class="note" style="margin-top:20px">'+(NOTE?NOTE+'<br>':'')+reportLink()+'</p>';
    var box=area.querySelector('.recap'),btn=area.querySelector('.big'),cnt=area.querySelector('.rn');
    function stopOf(k){var s=null;STOPS.forEach(function(t){if(t.lv===k)s=t});if(!s&&LV[k].pin!==undefined)s=STOPS[LV[k].pin];return s}
    function show(){
      box.classList.remove('enter');void box.offsetWidth;box.classList.add('enter');
      if(n<0){cam(camFor(i,l));setEra(ERA0);pinEl.style.display='none';box.innerHTML='';btn.innerHTML='Look<br>back';cnt.textContent='';return}
      var k=steps[n],v=LV[k],s=stopOf(k);
      cam(camFor(k,v));setEra(v.era||ERA0);
      if(s){pinEl.style.display='';pinEl.setAttribute('transform','translate('+s.x+' '+(s.y-18)+')')}else pinEl.style.display='none';
      var txt=v.win||(v.q&&v.q.e)||(v.why&&v.why[1])||'';
      box.innerHTML='<div class="rc"><span class="seal'+(st.done[k]?'':' empty')+'">'+(st.done[k]?icon(v.stamp[0]):'')+'</span><div><p class="rk">'+v.kick+'</p><p class="rh">'+v.h+'</p><p>'+txt+'</p></div></div>';
      btn.innerHTML=n<steps.length-1?'Next':'Watch<br>again';
      cnt.textContent='Part '+(n+1)+' of '+steps.length;
    }
    btn.addEventListener('click',function(){n=n<steps.length-1?n+1:-1;show();into(btn)});
    var shb=area.querySelector('.share-btn');shb.addEventListener('click',function(){shareGame(shb)});
    area.querySelector('.again-btn').addEventListener('click',function(){st={far:0,done:{0:1},name:''};save();chips();setEra(ERA0);go(0)});
    show();
    if(!reduce&&firstTime)confetti();
};

function confetti(){var cs=['#E2574C','#F5A623','#7BC47F','#6EC3DD','#F7A8C4'];for(var k=0;k<36;k++){var c=document.createElement('i');c.className='conf';c.style.left=(Math.random()*100)+'vw';c.style.background=cs[k%5];c.style.animationDelay=(Math.random()*.8)+'s';document.body.appendChild(c);setTimeout(function(x){return function(){x.remove()}}(c),3600)}}

/* ---------- 詞卡和關鍵字注音（2026-10-26 朋友試玩的建議） ---------- */
// 注音：只加在關鍵字上（詞卡的字，直排在字的右邊），不是整篇都加（使用者 2026-10-26 定的）；讀音在 ZY，一個詞一筆
var HANRE=/[㐀-䶿一-鿿豈-﫿]/;
function plainTxt(n){var c=n.cloneNode(true);c.querySelectorAll('rt').forEach(function(r){r.remove()});return c.textContent.replace(/[ㄅ-ㄯˊˇˋ˙]/g,'').trim()}
function zyChar(ch,r){
  var m=r.match(/[ˊˇˋ˙]$/),tone=m?m[0]:'';if(tone)r=r.slice(0,-1);
  return '<span class="zy">'+ch+'<i class="bp" aria-hidden="true">'+(tone==='˙'?'<u class="lt">˙</u>':'')+r.split('').map(function(c){return '<s>'+c+'</s>'}).join('')+(tone&&tone!=='˙'?'<u>'+tone+'</u>':'')+'</i></span>';
}
function zyApply(n){
  if(n._zy||!ZY)return;var t=plainTxt(n),r=ZY[t];if(!r)return;r=r.split(' ');
  var hans=t.match(/[㐀-䶿一-鿿豈-﫿]/g);if(!hans||hans.length!==r.length)return;
  var k=0,w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT),list=[];while(w.nextNode())list.push(w.currentNode);
  list.forEach(function(tn){var h='',any=false;
    Array.from(tn.nodeValue).forEach(function(c){if(HANRE.test(c)){h+=zyChar(c,r[k++]);any=true}else h+=c.replace(/&/g,'&amp;').replace(/</g,'&lt;')});
    if(any){var tp=document.createElement('template');tp.innerHTML=h;tn.parentNode.replaceChild(tp.content,tn)}});
  n._zy=1;n.classList.add('has-zy');
}
// 詞卡：關鍵字（粗體）旁邊有注音、下面有點點；點了跳出一個小圓圖、這個詞和一句解釋
var wpop=null;
function wordScan(){if(WORDS)document.querySelectorAll('#top b,#card b').forEach(function(b){
  if(b._w||b.closest('.notes'))return;b._w=1;var k=plainTxt(b);if(!WORDS[k]&&!b.classList.contains('demo'))return;
  b.classList.add('w');if(b.classList.contains('demo'))return;b.tabIndex=0;b.setAttribute('role','button');b.setAttribute('aria-label',k+', tap to see a picture');zyApply(b)})}
// WORDS 的圖：['解釋', 圖] 圖的範圍是 -50 -50 100 100；['解釋', 圖, 底色] 圖畫在哪裡、多大都可以，會自動放大縮小到圓的中間
function wordSvg(w){return '<svg viewBox="-50 -50 100 100" aria-hidden="true">'+(w[2]?'<rect x="-50" y="-50" width="100" height="100" fill="'+w[2]+'"/><g class="wa">'+w[1]+'</g>':w[1])+'</svg>'}
function fitWord(root){root.querySelectorAll('.wa').forEach(function(g){var b=g.getBBox();if(!b.width)return;var k=Math.min(8,78/Math.hypot(b.width,b.height));
  var r=function(v){return Math.round(v*10)/10};g.setAttribute('transform','scale('+r(k)+') translate('+r(-b.x-b.width/2)+' '+r(-b.y-b.height/2)+')')})}
function closeWord(){if(wpop){wpop.remove();wpop=null}}
function openWord(b){
  var k=plainTxt(b),w=WORDS[k];closeWord();if(!w)return;
  wpop=el('<div class="wpop" role="dialog" aria-label="'+k+'"><span class="wpic">'+wordSvg(w)+'</span><div class="wtx"><p class="wt">'+k+'</p><p>'+w[0]+'</p></div><button class="wx" type="button" aria-label="Close">×</button></div>').firstChild;
  document.body.appendChild(wpop);fitWord(wpop);wpop._y=scrollY;var wt=wpop.querySelector('.wt');zyApply(wt);
  // 放在詞的下面；下面放不下（會被上一關／下一關擋到）就放上面
  var r=b.getClientRects()[0]||b.getBoundingClientRect(),W=wpop.offsetWidth,H=wpop.offsetHeight,ft=document.querySelector('.foot'),bot=ft?ft.getBoundingClientRect().top:innerHeight;
  var x=Math.max(12,Math.min(innerWidth-W-12,r.left+r.width/2-W/2)),below=r.bottom+H+16<bot||r.top-H-16<0;
  var top=below?r.bottom+12:r.top-H-12;
  // 詞卡太高（外語版解釋比較長）：字的那一塊自己捲，整張卡留在畫面裡（2026-12-24）
  if(top<8||top+H>innerHeight-8){var wtx=wpop.querySelector('.wtx');if(H>innerHeight-16){wtx.style.maxHeight=(innerHeight-16-28)+'px';wtx.style.overflowY='auto';H=wpop.offsetHeight}top=Math.max(8,Math.min(innerHeight-H-8,top));wpop.classList.add('free')}
  wpop.style.left=x+'px';wpop.style.top=top+'px';wpop.classList.add(below?'below':'above');
  wpop.style.setProperty('--ax',Math.max(22,Math.min(W-22,r.left+r.width/2-x))+'px');
  tap(wpop.querySelector('.wx'),closeWord);
}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('b.w');
  if(b&&!b.classList.contains('demo')&&(e._fast||Date.now()-tapT>=500)){openWord(b);return}if(wpop&&!e.target.closest('.wpop'))closeWord()});
document.addEventListener('keydown',function(e){var b=e.target.closest&&e.target.closest('b.w');if(b&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openWord(b)}else if(e.key==='Escape')closeWord()});
// 捲動超過一點點才關（手機網址列縮放、捲動的尾巴也會送出捲動，不能一捲就關）
addEventListener('scroll',function(){if(wpop&&Math.abs(scrollY-wpop._y)>60)closeWord()},{passive:true});
stage.addEventListener('pointerdown',closeWord);  // 詞卡開著時去拖圓裡的東西，不會有 click，詞卡要自己關（2026-12-24）
if(WORDS){var zyObs=new MutationObserver(wordScan);
  zyObs.observe(document.getElementById('top'),{childList:true,subtree:true});zyObs.observe(card,{childList:true,subtree:true})}

/* ---------- 換關 ---------- */
var pv=document.getElementById('pv'),nx=document.getElementById('nx');
function paint(){
  nx.disabled=cur===LV.length-1||!st.done[cur];nx.textContent=st.done[cur]||cur===LV.length-1?'Next ›':'Finish first';
  pv.disabled=cur===0;nx.style.visibility=cur===LV.length-1?'hidden':'';document.getElementById('pos').textContent=cur===0?'Start':(cur===LV.length-1?'Done!':'Level '+cur+' of '+(LV.length-2));
  map.querySelectorAll('.stop').forEach(function(g){g.classList.toggle('lock',+g.dataset.lv>st.far)});
}
// 鏡頭：每一關都把那一關的地點放在圓的正中間；全景（正方形鏡頭）照原樣
function camFor(i,l){var c=l.cam;if(c[2]===c[3])return c;var s=null;STOPS.forEach(function(t){if(t.lv===i)s=t});if(!s&&l.pin!==undefined)s=STOPS[l.pin];
  var z=c[3]*1.05,cx=s?s.x:c[0]+c[2]/2,cy=s?s.y-6:c[1]+c[3]/2;return [cx-z/2,cy-z/2,z,z]}
function go(i){
  cur=i;if(i>st.far){st.far=i;save()}replay=-1;var l=LV[i];clearScene();
  cam(camFor(i,l));setEra(l.era||ERA0);
  if(l.pin!==undefined){var s=STOPS[l.pin];pinEl.style.display='';pinEl.setAttribute('transform','translate('+s.x+' '+(s.y-18)+')')}else pinEl.style.display='none';
  render(i);paint();
}
pv.addEventListener('click',function(){if(cur>0)go(cur-1)});
nx.addEventListener('click',function(){if(st.done[cur]&&cur<LV.length-1)go(cur+1)});
var sheet=document.getElementById('sheet');
document.getElementById('chips').addEventListener('click',function(){if(st.far>=LV.length-1)go(LV.length-1)});
function closeSheet(){sheet.hidden=true;document.getElementById('chips').focus()}
document.getElementById('sheetX').addEventListener('click',closeSheet);
sheet.addEventListener('click',function(e){if(e.target===sheet)closeSheet()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!sheet.hidden)closeSheet()});

/* ---------- 介面 v2：一次只做一件事（設計卡/介面v2-交辦單.md） ---------- */
if(V2)(function(){
  var hd=document.querySelector('header'),ft=document.querySelector('.foot'),chipsB=document.getElementById('chips'),disc=stage.querySelector('.disc');
  var phase='',read=0,introT=0,areaN=null,fitT=0,endT=null;
  // 最上面一條：小房子＋地名（一直都在）＋右邊「第幾關・地點」；6 個章搬到最底列
  var nm=document.createElement('span');nm.className='v2-name';nm.textContent=LV[0].h;hd.appendChild(nm);
  var kk=document.createElement('span');kk.className='v2-kick';hd.appendChild(kk);
  ft.insertBefore(chipsB,document.getElementById('pos'));
  var lockT=0;function lock(){card.classList.add('v2-lock');clearTimeout(lockT);lockT=setTimeout(function(){card.classList.remove('v2-lock')},400)}
  function btn(t,fn){var b=document.createElement('button');b.type='button';b.textContent=t;tap(b,function(){lock();fn()});return b}
  // 圓的大小：先放到最大；卡片放不下，就把圓縮到剛好放得下（玩的時候最小 300，看故事、答題、蓋章最小 190）
  function fit(){var rc=endT&&card.querySelector('.recap');if(rc)endT.classList.toggle('v2-old',!!rc.firstChild);
    var over=card.scrollHeight-card.clientHeight,t=card.querySelector('.v2-st-txt');
    if(phase==='play'&&areaN&&areaN.querySelector('.opt:not(:disabled)'))phase='quiz';else if(phase==='quiz'&&areaN&&!areaN.querySelector('.opt:not(:disabled)')&&areaN.querySelector('.big')){phase='play';v2D=0;fitStage()}  // 出現選項＝在答題：圓可以縮到 190，答錯多一行提示，選項也不會被擠到圓後面（遊戲自己做的題目也算）；先答題再玩的關，答完圓放回玩的大小
    // 小字（提醒、給大人、重新玩）在最下面、往下拉才看到，不算進去：只看「現在要按的東西」有沒有露出來
    var bg=phase==='start'||phase==='end'?card.querySelector('.big'):phase==='pre'||phase==='stamp'||phase==='done'?card.querySelector(':scope>.v2-go'):null;if(!bg&&phase!=='end'&&!t)bg=areaN;
    if(bg&&bg.isConnected){var q=bg.getBoundingClientRect();over=(q.height?q.bottom:q.top)+14+card.scrollTop-card.getBoundingClientRect().bottom}
    if(t)over=Math.max(over,t.scrollHeight-t.clientHeight);
    var min=phase==='play'?300:phase==='end'?200:phase==='start'?180:190,c=parseFloat(disc.style.width)||0,n=wide.matches?c:Math.max(min,Math.floor(c-over));  // 左右兩欄時圓縮了也沒用：放不下就直接把卡片捲到要按的東西（2026-12-24：英文版電腦上蓋過章的「下一關」沒露出來）
    if(over>1?n<c-.5:bg&&v2D&&over<-1&&phase!=='end'){v2D=n;fitStage();if(over>1){clearTimeout(fitT);fitT=setTimeout(fit,30)}}  // 縮完再量一次：縮到最小還放不下，下一行才會把卡片往上捲
    else if(bg&&!t&&over>1&&card.scrollTop<over&&phase!=='end'&&!(endT&&endT.isConnected&&endT.clientHeight>96))card.scrollTop=over;  // 完成頁：圓只縮不放大（回顧每段字數不同，圓才不會跳），放不下也不自動捲（開頭的字要先看得到）
    else if(endT&&endT.isConnected&&over>1&&endT.clientHeight>96)endT.style.maxHeight=Math.max(96,Math.floor(endT.clientHeight-over))+'px';
    else if(phase==='end'&&rc&&rc.firstChild&&over>1&&rc.clientHeight>96){rc.style.minHeight='0';rc.style.maxHeight=Math.max(96,Math.floor(rc.clientHeight-over))+'px'}  // 回顧這一段字太多（外語版）：字自己捲，「下一段」留在畫面上（2026-12-24）
    if(phase==='end'&&rc)rc.classList.toggle('more',rc.scrollHeight-rc.scrollTop-rc.clientHeight>6);
    if(endT)endT.classList.toggle('more',endT.scrollHeight-endT.scrollTop-endT.clientHeight>6);
    if(t)t.classList.toggle('more',t.scrollHeight-t.scrollTop-t.clientHeight>6);
}
  addEventListener('resize',function(){setTimeout(refit,60)});
  function refit(){v2D=0;if(endT)endT.style.maxHeight='';fitStage();fit()}
  new MutationObserver(function(){clearTimeout(fitT);fitT=setTimeout(fit,0)}).observe(card,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open','class']});
  card.addEventListener('toggle',function(){fit()},true);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);

  // 遊戲出現提示、大按鈕時會叫 into()：新版不自己捲（會晚一步多捲，任務句被圓切掉），改成重新量一次版面（2026-12-24）
  into=function(){if(phase==='end'){var rc=card.querySelector('.recap');if(rc){rc.style.maxHeight=rc.style.minHeight='';rc.scrollTop=0;if(!rc.v2s){rc.v2s=1;var mf=function(){rc.classList.toggle('more',rc.scrollHeight-rc.scrollTop-rc.clientHeight>6)};rc.addEventListener('scroll',mf);rc.addEventListener('animationend',mf)}}card.scrollTop=0}clearTimeout(fitT);fitT=setTimeout(fit,60)};  // 完成頁回顧：每換一段先回到最上面再量
  var render0=render;render=function(i){clearTimeout(introT);read=0;v2D=0;card.classList.remove('v2-read','v2-in');stage.classList.remove('v2-wait');render0(i);after(i)};
  function after(i){var l=LV[i],g=l.game;
    wordScan();kk.textContent='';if(g!=='start'&&l.kick!==LV[0].h)l.kick.split(/(?=[\u30fb\u00b7])/).forEach(function(t){var sp=document.createElement('span');sp.textContent=t;kk.appendChild(sp)});kk.classList.remove('sm');if(hd.scrollWidth>hd.clientWidth+1||kk.scrollHeight>kk.clientHeight+1)kk.classList.add('sm');  // 右上角關卡名：一行放不下就在「・」換行（2026-12-24：390 寬被截成「…」）
    endT=null;
    if(g==='end'){phase='end';
      // 完成頁最上面那幾段字包起來：字太多時這一塊自己捲，「開始回顧」留在畫面上；回顧時先收起來（2026-12-24）
      var ep=[];[].some.call(card.children,function(n){if(n.tagName!=='P')return true;ep.push(n)});
      if(ep.length){endT=document.createElement('div');endT.className='v2-end-txt';card.insertBefore(endT,ep[0]);ep.forEach(function(n){endT.appendChild(n)});
        endT.addEventListener('scroll',function(){endT.classList.toggle('more',endT.scrollHeight-endT.scrollTop-endT.clientHeight>6)})}
      refit();return}
    var rb=card.querySelector(':scope>.redo'),done=g!=='start'&&!rb;
    areaN=card.querySelector(':scope>div:not(.notes)');areaN.classList.add('v2-area');
    var ps=[].filter.call(card.children,function(n){return n.tagName==='P'&&!n.classList.contains('whint')&&(g==='start'||!n.classList.contains('task'))});
    if(g==='start'){var lr=card.querySelector('.learn-round');if(lr)lr.remove();var tk0=card.querySelector(':scope>.task');if(tk0)tk0.classList.add('v2-old');var wh=card.querySelector(':scope>.whint');if(wh)wh.innerHTML='Tap words with <b class="w demo">dots</b> to see a picture';
      // 開場的圓裡是認識圖（認鳥圖、古蹟圖）：先讓圖放到最大看清楚，按「看故事」才出現故事和出發
      // 開場故事太長：字的區塊自己捲（和完成頁一樣），「出發」留在畫面上，開頭不會被捲掉（2026-12-24）
      var sp=[];[].some.call(card.children,function(n){if(n.tagName!=='P'||n.classList.contains('whint'))return true;sp.push(n)});
      if(sp.length){endT=document.createElement('div');endT.className='v2-end-txt';card.insertBefore(endT,sp[0]);sp.forEach(function(n){endT.appendChild(n)});
        endT.addEventListener('scroll',function(){endT.classList.toggle('more',endT.scrollHeight-endT.scrollTop-endT.clientHeight>6)})}
      var idc=sceneEl.querySelector('svg.mini[aria-label$=": what it looks like"]');
      if(idc){var all=[].slice.call(card.children);all.forEach(function(n){n.classList.add('v2-pre')});
        var ip=el('<p class="v2-idp">First, take a look: <b></b></p>').firstChild;ip.lastChild.textContent=idc.getAttribute('aria-label').replace(/: what it looks like$/,'');
        var ib=btn('Read the story ›',function(){ip.remove();ib.remove();all.forEach(function(n){n.classList.remove('v2-pre')});phase='start';card.scrollTop=0;refit()});ib.className='v2-go';
        card.appendChild(ip);card.appendChild(ib);phase='pre';refit();return}
      phase='start';refit();return}
    if(done||!ps.length){phase=done?'done':'play';read=1;
      if(done&&i<LV.length-1){var nb0=btn('Next ›',function(){go(i+1)});nb0.className='v2-go';card.insertBefore(nb0,card.querySelector(':scope>.notes'))}  // 回到蓋過章的關也有大顆「下一關」（2026-12-24）
      refit();return}
    // 進關：先看故事（整段），按「怎麼玩」才換成任務和遊戲的按鈕；小字（提醒、給大人、重新玩）照原本留在最下面，往下拉才看到
    var nb=card.querySelector(':scope>.notes'),keep=ps.concat([nb,rb]),hid=[].filter.call(card.children,function(n){return keep.indexOf(n)<0});
    hid.forEach(function(n){n.classList.add('v2-pre')});
    if(nb&&sceneEl.firstChild){var wp=el('<p class="note v2-where"></p>').firstChild;wp.appendChild(btn('Where is this?',function(){card.scrollTop=0;showMap()}));nb.insertBefore(wp,nb.firstChild)}
    stage.classList.add('v2-wait');
    var gb=btn('How to play ›',function(){stage.classList.remove('v2-wait');gb.remove();hid.forEach(function(n){n.classList.remove('v2-pre')});ps.forEach(function(n){n.classList.add('v2-old')});phase='play';read=1;card.scrollTop=0;refit()});gb.className='v2-go';
    ps[ps.length-1].parentNode.insertBefore(gb,ps[ps.length-1].nextSibling);phase='pre';
    var it=el('<div class="v2-intro"><p class="kick">'+l.kick+'</p><h2>'+l.h+'</h2></div>').firstChild;card.insertBefore(it,card.firstChild);card.classList.add('v2-in');
    introT=setTimeout(function(){it.remove();card.classList.remove('v2-in')},1100);
    refit();
  }
  // 玩完：過關說明＋故事整段一次出來（2026-12-23 使用者選的，不要一句一句按），按一下才到題目或蓋章
  function story(l,label,next){phase='read';
    [].forEach.call(card.children,function(n){if(n!==areaN)n.classList.add('v2-old')});[].forEach.call(areaN.children,function(n){n.classList.add('v2-old')});
    var box=el('<div class="v2-st"><div class="v2-st-txt"></div></div>').firstChild,tx=box.firstChild;
    tx.insertAdjacentHTML('beforeend','<p class="say">'+l.win+'</p>');
    var b=btn(label+' ›',function(){box.remove();card.classList.remove('v2-read');phase='quiz';next();refit()});b.className='v2-go';box.appendChild(b);
    tx.addEventListener('scroll',function(){tx.classList.toggle('more',tx.scrollHeight-tx.scrollTop-tx.clientHeight>6)});
    areaN.appendChild(box);card.classList.add('v2-read');card.scrollTop=0;refit()}
  var quiz0=quiz;quiz=function(area,l,done){if(!read&&phase==='play'){read=1;if(l.win){story(l,'Quiz time',function(){quiz0(area,l,done)});return}}quiz0(area,l,done)};
  var finish0=finish;finish=function(i){var l=LV[i];if(!read&&phase==='play'){read=1;if(l.win){story(l,replay===i?'Done':'Get the stamp',function(){finish0(i)});return}}finish0(i)};
  var win0=win;win=function(i){var was=st.done[i];win0(i);if(was)return;phase='stamp';var l=LV[i];
    [].forEach.call(card.querySelectorAll('.opt,:scope>.task,.v2-area>.task,.bar,.v2-area>.big'),function(o){o.classList.add('v2-old')});  // 蓋章後任務、進度線、遊戲按鈕收起來，章和「下一關」才放得進一頁
    var got=card.querySelector('.got');if(got)got.querySelector('p').innerHTML='Stamp: '+l.stamp[1]+'!';
    if(i<LV.length-1){var b=btn('Next ›',function(){go(i+1)});b.className='v2-go';card.insertBefore(b,card.querySelector(':scope>.redo')||card.querySelector(':scope>.notes'))}
    refit();card.scrollTop=0;setTimeout(function(){if(phase==='stamp'){card.scrollTop=0;fit()}},120)};  // 原本的 into() 晚一點會把卡片往下捲，蓋章後再拉回最上面
  var paint0=paint;paint=function(){paint0();if(cur<LV.length-1)nx.textContent='Next ›';var k=0;LV.forEach(function(l,i){if(l.stamp){var e=chipsB.children[k++];if(e)e.classList.toggle('cur',i===cur)}})};
})();
chips();go(Math.min(st.far,LV.length-1));
