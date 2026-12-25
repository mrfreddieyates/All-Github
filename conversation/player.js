// French conversation: two people act out the quiz sentences. Shown at the bottom of each quiz page, inside #talk.
// It loads conversation.json and audio/ from its own folder. It lives in a shadow root, so its styles and ids never mix with the page's.
{
const host=document.getElementById('talk'),root=host.attachShadow({mode:'open'}),BASE=new URL('.',document.currentScript.src).href;
root.innerHTML=`<style>
:host{--soft:#c9d6ef;--acc:#ef4155;display:block;color:#fff;font:16px/1.5 Inter,system-ui,sans-serif}
*{box-sizing:border-box;min-width:0}
header{text-align:center}
h2{font:600 15px/1.4 Inter,sans-serif;margin:0 0 6px;color:var(--soft)}
h3{font:600 clamp(32px,7vw,42px)/1.05 Fraunces,Georgia,serif;margin:0;text-wrap:balance}
header p{margin:6px 0 0;color:var(--soft)}
/* The stage: man on the left, woman on the right, the words between them */
#stage{display:grid;grid-template-columns:clamp(58px,18%,108px) minmax(0,1fr) clamp(58px,18%,108px);gap:14px;align-items:center;min-height:330px;margin:14px 0}
figure{margin:0;text-align:center}
figure svg{display:block;width:100%;border-radius:50%;background:#dfe9fb;border:4px solid transparent;transition:transform .2s}
figure.on svg{border-color:var(--acc);transform:scale(1.06)}
figcaption{margin-top:8px;font-weight:600;color:var(--soft)}
figure.on figcaption{color:#fff}
#words{display:grid;gap:14px}
/* Words stay red or black on white in both themes */
.tab{position:relative;background:#fff;color:#000;border-radius:16px;padding:14px;font-size:clamp(18px,3vw,20px);font-weight:600;line-height:1.35;overflow-wrap:break-word}
.tab::before{content:"";position:absolute;top:50%;margin-top:-10px;border:10px solid transparent}
.tab.M::before{right:100%;border-right-color:#fff}
.tab.W::before{left:100%;border-left-color:#fff}
.tab.on{box-shadow:0 0 0 4px var(--acc)}
.tab p{margin:0}
.tab i{font-style:normal;color:#d00a24}
.tab .en{margin-top:6px;font-size:15px;font-weight:400;color:#4b566e}
#turn{min-height:52px;text-align:center}
#say{margin:0 0 8px;font-weight:600}
#bar{height:6px;max-width:360px;margin:0 auto;border-radius:3px;background:#ffffff30;overflow:hidden}
#bar b{display:block;height:100%;width:0;background:#fff}
#bar[hidden]{display:none}
button,select{min-height:48px;border:0;border-radius:12px;font:600 16px Inter,sans-serif;cursor:pointer}
.main{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px auto 0;max-width:560px}
.main button{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 8px;min-height:60px;padding:8px}
.main svg{width:22px;height:22px;fill:currentColor;flex:none}
#auto{background:#c8283c;color:#fff}
#rep{background:#fff;color:#0b2a5b}
.more{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin:10px auto 0;max-width:560px}
.more button{background:transparent;color:#fff;box-shadow:inset 0 0 0 1.5px var(--soft);padding:6px;font-size:15px}
.pick{display:grid;gap:4px;max-width:560px;margin:18px auto 0;color:var(--soft)}
select{width:100%;padding:8px 12px;font-weight:400;background:#fff;color:#0b2a5b}
.note{max-width:560px;margin:18px auto 0;color:var(--soft);font-size:14px}
.note b{padding:1px 6px;border-radius:5px;background:#fff;color:#000}.note b.r{color:#d00a24}
:focus-visible{outline:3px solid var(--acc);outline-offset:3px}
@media(prefers-reduced-motion:reduce){figure svg{transition:none}}
</style>
<header><h2>French conversation</h2><h3 id="title" lang="fr"></h3><p id="about">Loading…</p></header>
<section id="stage" aria-label="Conversation">
<figure id="M"><svg viewBox="0 0 100 100" role="img" aria-label="Man"><path d="M12 104c2-23 17-30 38-30s36 7 38 30z" fill="#1f6f8b"/><path d="M41 62h18v15q-9 9-18 0z" fill="#d99a72"/><ellipse cx="29" cy="46" rx="4" ry="6" fill="#eab08a"/><ellipse cx="71" cy="46" rx="4" ry="6" fill="#eab08a"/><path d="M30 38q0-20 20-20t20 20v11q0 21-20 21T30 49z" fill="#f1bd98"/><path d="M29 43q-4-29 22-30 24 0 20 30-4-5-4-12-15 3-27-3-8 5-11 15z" fill="#3b2418"/><path d="M30 50q4 6 9 5 5-3 11-3t11 3q5 1 9-5 0 21-20 21T30 50z" fill="#3b2418"/><path d="M43 60q7 5 14 0" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="42" cy="44" r="2.4" fill="#23150e"/><circle cx="58" cy="44" r="2.4" fill="#23150e"/></svg><figcaption>Hugo</figcaption></figure>
<div id="words"></div>
<figure id="W"><svg viewBox="0 0 100 100" role="img" aria-label="Woman"><path d="M24 84Q17 13 50 13t26 71z" fill="#7d3417"/><path d="M12 104c2-22 17-28 38-28s36 6 38 28z" fill="#e0a526"/><path d="M42 62h16v15q-8 9-16 0z" fill="#dca07a"/><path d="M32 40q0-19 18-19t18 19v9q0 20-18 20T32 49z" fill="#f6c9a8"/><path d="M31 47q-3-28 20-28 21 0 18 28-3-13-16-18-7 12-22 18z" fill="#7d3417"/><circle cx="43" cy="47" r="2.4" fill="#23150e"/><circle cx="58" cy="47" r="2.4" fill="#23150e"/><path d="M44 57q6.500 6 13 0z" fill="#c8283c"/><circle cx="37" cy="54" r="3" fill="#ee9f8d"/><circle cx="64" cy="54" r="3" fill="#ee9f8d"/></svg><figcaption>Léa</figcaption></figure>
</section>
<div id="turn"><p id="say" role="status"></p><div id="bar" hidden><b></b></div></div>
<div class="main"><button id="auto" type="button" disabled></button><button id="rep" type="button" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V1L6 6l6 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>Repeat last 2 lines</button></div>
<div class="more"><button id="back" type="button">← Back</button><button id="english" type="button" aria-pressed="false">Show English</button><button id="next" type="button">Next →</button></div>
<label class="pick" for="scene">Scene<select id="scene"></select></label>
<p class="note"><b class="r">Red</b> words come from your past quizzes. <b>Black</b> words were added so the story makes sense. After each line there is a pause for you to say it out loud. This opens at the scene that uses the most sentences from the quiz you have open.</p>
`;
const $=i=>root.getElementById(i),SPEED=1.2,NAME={M:'Hugo',W:'Léa'},KEY='french-conversation-english';
const PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>Auto play',STOP='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>Pause';
// Room to repeat a line: a little longer than the line itself took, and never under 2.5 seconds
const room=heard=>Math.max(2.5,Math.ceil((heard*1.25+1.2)*2)/2);
let scenes=[],lines=[],at=0,shown=[],phase='idle',auto=false,queue=[],turn=0,english=false;
const P=new Audio();P.preload='auto';
// The pause is a silent clip on the same player, so phones keep going when the screen locks
const quiet={};
function silence(sec){
  if(quiet[sec])return quiet[sec];
  const r=8000,n=r*sec,b=new Uint8Array(44+n).fill(128),v=new DataView(b.buffer),s=(o,t)=>{for(let i=0;i<4;i++)b[o+i]=t.charCodeAt(i)};
  s(0,'RIFF');v.setUint32(4,36+n,true);s(8,'WAVE');s(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
  v.setUint32(24,r,true);v.setUint32(28,r,true);v.setUint16(32,1,true);v.setUint16(34,8,true);s(36,'data');v.setUint32(40,n,true);
  return quiet[sec]=URL.createObjectURL(new Blob([b],{type:'audio/wav'}));
}
// Each scene's recordings are one file: audio/s01.json holds every line's MP3 as base64
const packs=[],loading=[];
const load=i=>loading[i]||=fetch(BASE+'audio/'+scenes[i].audio).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(d=>{
  packs[i]=Object.fromEntries(Object.entries(d).map(([k,v])=>[k,URL.createObjectURL(new Blob([Uint8Array.from(atob(v),c=>c.charCodeAt(0))],{type:'audio/mpeg'}))]));
}).catch(e=>{loading[i]=null;throw e});
const warm=n=>load(lines[n%lines.length].scene).catch(()=>{});
// The last two lines of the same scene: line n and the one before it
const pairOf=n=>n&&lines[n-1].scene===lines[n].scene?[n-1,n]:[n];
function draw(){
  const l=lines[at],s=scenes[l.scene];
  $('title').textContent=s.fr;$('about').textContent=s.en+'. '+s.set;$('scene').value=l.scene;
  $('words').replaceChildren(...shown.map(n=>{
    const x=lines[n],d=document.createElement('div'),p=document.createElement('p');
    d.className='tab '+x.w+(n===at?' on':'');p.lang='fr';
    for(const [red,t] of x.seg){const e=document.createElement(red?'i':'span');e.textContent=t;p.append(e)}
    d.append(p);
    if(english){const e=document.createElement('p');e.className='en';e.textContent=x.en;d.append(e)}
    return d;
  }));
  for(const w of ['M','W'])$(w).classList.toggle('on',l.w===w);
  $('say').textContent=phase==='speak'?NAME[l.w]+' is speaking':phase==='rest'?'Your turn: say it out loud':phase==='error'?'The sound did not load. Check your connection and try again.':'';
  $('bar').hidden=phase!=='rest';$('bar').firstChild.style.width=0;
  $('auto').innerHTML=auto?STOP:PLAY;
  $('back').disabled=!at;$('english').textContent=english?'Hide English':'Show English';$('english').setAttribute('aria-pressed',english);
}
function start(src,rate,ended){
  const t=++turn;
  document.dispatchEvent(new Event('conversation-start')); // the quiz page stops its own sound
  P.onended=()=>{if(t===turn)ended()};P.onerror=()=>{if(t===turn)fail()};
  P.src=src;P.defaultPlaybackRate=P.playbackRate=rate;
  P.play().catch(e=>{if(t===turn&&e.name!=='AbortError')fail()});
}
function halt(){turn++;P.pause();auto=false;queue=[];phase='idle'}
function fail(){halt();phase='error';draw()}
function speak(n,pair){
  at=n;shown=pair||pairOf(n);phase='speak';draw();
  const i=lines[n].scene,play=()=>start(packs[i][lines[n].clip],SPEED,()=>rest(room(P.duration/SPEED)));
  warm(n+3);
  if(packs[i])return play();
  // Not loaded yet: play silence meanwhile, since phones only allow sound that starts with the tap itself
  $('say').textContent='Loading the voices…';
  start(silence(60),1,fail);const t=turn;
  load(i).then(()=>{if(t===turn){draw();play()}},()=>{if(t===turn)fail()});
}
function rest(sec){phase='rest';draw();start(silence(sec),1,()=>{
  if(queue.length)speak(queue.shift(),shown);
  else if(auto)speak((at+1)%lines.length);
  else{phase='done';draw()}
})}
P.ontimeupdate=()=>{if(phase==='rest'&&P.duration)$('bar').firstChild.style.width=100*P.currentTime/P.duration+'%'};
// Auto play goes on from here, scene after scene, and starts over after the last one
$('auto').onclick=()=>{
  if(auto){const heard=phase==='rest';halt();if(heard)phase='done';draw();return}
  const n=phase==='rest'||phase==='done'?(at+1)%lines.length:at;halt();auto=true;speak(n);
};
// Repeat plays the two lines on screen again. Auto play, if it was on, then goes on.
$('rep').onclick=()=>{const on=auto,pair=shown;halt();auto=on;queue=pair.slice(1);speak(pair[0],pair)};
const go=n=>{const on=auto;halt();if(on){auto=true;speak(n)}else{at=n;shown=pairOf(n);draw();warm(n)}};
$('back').onclick=()=>go(at-1);
$('next').onclick=()=>go((at+1)%lines.length);
$('scene').onchange=e=>go(lines.findIndex(l=>l.scene===+e.target.value));
$('english').onclick=()=>{english=!english;const w=$('bar').firstChild.style.width;draw();$('bar').firstChild.style.width=w;try{localStorage.setItem(KEY,english?'1':'')}catch(e){}};
$('auto').innerHTML=PLAY;
fetch(BASE+'conversation.json',{cache:'no-cache'}).then(r=>r.json()).then(d=>{
  scenes=d;lines=d.flatMap((s,i)=>s.lines.map(l=>({...l,scene:i})));
  $('scene').append(...d.map((s,i)=>new Option(i+1+' · '+s.fr+' ('+s.en+')',i)));
  try{english=!!localStorage.getItem(KEY)}catch(e){}
  shown=pairOf(at);$('auto').disabled=$('rep').disabled=false;draw();window.frenchTalk.open();
}).catch(()=>{$('about').textContent='The conversation did not load. Reload the page to try again.'});
// Load the voices only once the player is on screen
new IntersectionObserver((e,o)=>{if(e.some(x=>x.isIntersecting)&&lines.length)warm(at)},{rootMargin:'300px'}).observe(host);
// What the quiz page calls: stop() when it plays its own sound, open() when another quiz is shown
window.frenchTalk={
  stop(){if(phase==='speak'||phase==='rest'){halt();draw()}},
  open(){
    if(!lines.length||phase==='speak'||phase==='rest')return;
    const quiz=host.dataset.quiz,uses=scenes.map(s=>s.quizzes[quiz]||0),most=Math.max(...uses);
    if(most){at=lines.findIndex(l=>l.scene===uses.indexOf(most));shown=pairOf(at);phase='idle'}
    draw();
  }
};
}
