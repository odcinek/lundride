'use strict';
// Use the actual landscape pipeline at the drawing's surveyed origin. The
// drawing lives in its own DOM layer. Neither the route nor its clock moves.
let studySeason='summer';
function renderStudy(minute=955){
  const dest=$('studyGame');
  const local=worldSeed===REAL;
  const seed=local||worldSeed===HYBRID?worldSeed:LUND;
  if(dest.mapSeed===seed&&dest.mapMinute===minute&&dest.season===studySeason)return;
  const saved=worldSeed;
  try{
    worldSeed=seed;
    if(dest.width!==1080||dest.height!==898){dest.width=1080;dest.height=898}
    const g=dest.getContext('2d',{alpha:false}),lighting=fieldLight(minute/60,studySeason,0,.66);
    if(local)drawCountry(g,1080,898,-23,3,4.55,lighting);
    else drawCountry(g,1080,898,0,0,6.5,lighting);
    edgeShade(g,1080,898);
    dest.season=studySeason;dest.mapSeed=seed;
    dest.mapMinute=minute;
  }finally{
    worldSeed=saved;
  }
}

let studyFrame=0;
function setStudyTime(minute,immediate=false){
  const slider=$('studyHour'),button=$('studyTime');
  const clock=clockFace(minute/60),index=lightIndex(minute/60,studySeason),preset=lightingStops[index];
  daylightRange(slider,studySeason);
  for(const b of $('studySeasons').children)b.setAttribute('aria-pressed',b.dataset.season===studySeason);
  Array.from($('studyMoments').children).forEach((b,i)=>b.title=clockFace(seasons[studySeason].hours[i]));
  if(+slider.value!==minute)slider.value=minute;
  slider.setAttribute('aria-valuetext',clock);
  $('studyTimeLabel').value=clock;
  $('studyClockFace').textContent=clock;
  $('studyLightName').textContent=preset.name;
  button.style.setProperty('--sunlight',preset.lit);
  button.querySelector('use').setAttribute('href','#i-'+preset.icon);
  button.setAttribute('aria-label','Time of day, '+preset.name+', '+clock);
  $('studyGame').setAttribute('aria-label','Game landscape at '+clock);
  for(const [i,b] of Array.from($('studyMoments').children).entries()){
    b.setAttribute('aria-pressed',i===index);
  }
  // Coalesce rapid slider movements into one landscape repaint per frame.
  if(immediate){
    if(studyFrame)cancelAnimationFrame(studyFrame);
    studyFrame=0;
    renderStudy(minute);
  }
  else if(!studyFrame)studyFrame=requestAnimationFrame(()=>{
    studyFrame=0;
    if(study.open)renderStudy(+slider.value);
  });
}
function openStudy(){
  if(!started||study.open||picture.open)return;
  const back=$('closeStudy'),label=atPainting?'Back to painting':'Back to ride';
  back.querySelector('span').textContent=label;
  back.setAttribute('aria-label',label);
  back.title=label+' (Esc)';
  if(guide.open)guide.close();
  closePickers();
  if(bare)toggleBare();
  clearKeys();touchPoints.clear();drag=false;
  saveRide();
  studySeason=climate.state.season;
  study.showModal();
  if(!$('drawing').src)$('drawing').src='lund-original.jpg';
  setStudyTime(Math.floor(hour*60+1e-6)%1440,true);
  $($('artMix').hidden?'twin':'opacity').focus({preventScroll:true});
}
function setupStudy(){
  const frame=$('artFrame'),pair=$('artPair'),ref=$('drawing'),divider=$('seam');
  const spreadView=$('spread'),second=$('secondDrawing');
  const range=$('opacity'),pan=new Map(),fit=$('fitArt');
  let split=false,paired=false,mag=1,tx=0,ty=0,sweep=null;
  const panel=$('studyTimePanel'),clockButton=$('studyTime'),slider=$('studyHour');
  function showClock(open,focus=false){
    panel.hidden=!open;
    clockButton.setAttribute('aria-expanded',open);
    if(focus)(open?slider:clockButton).focus({preventScroll:true});
  }
  function pickTime(minute,commit=false){
    // The painting stays true to the original. Reveal the game when the
    // drawing covers it completely, and preserve other mixes and zooms.
    if(!paired&&+range.value===100)updateMix(50);
    if(commit)globalThis.lundStats?.lightChoice(minute);
    setStudyTime(minute,commit);
  }
  makePresets($('studyMoments'),minute=>{
    showClock(false,true);
    pickTime(minute,true);
  },()=>studySeason);
  makeSeasons($('studySeasons'),name=>{
    studySeason=name;
    if(!paired&&+range.value===100)updateMix(50);
    setStudyTime(+slider.value,true);
  });
  clockButton.onclick=e=>showClock(panel.hidden,e.detail===0);
  slider.oninput=()=>pickTime(+slider.value);
  slider.onchange=()=>pickTime(+slider.value,true);
  // On touch screens focus can leave the slider before the preset's
  // click arrives. Only dismiss for an outside tap or keyboard traversal.
  const outside=e=>!panel.hidden&&!$('studyClock').contains(e.target);
  study.addEventListener('pointerdown',e=>{
    if(outside(e))showClock(false);
  },true);
  study.addEventListener('keyup',e=>{
    if(e.code==='Tab'&&outside(e))showClock(false);
  });
  study.addEventListener('cancel',e=>{
    if(!panel.hidden){e.preventDefault();showClock(false,true)}
  });
  function updateMix(n){
    range.value=clamp(Math.round(n),0,100);
    const mix=Number(range.value),pct=mix+'%';
    ref.style.opacity=split?1:mix/100;
    // The split is relative to the visible area, even when panned or zoomed.
    const edge=(mix-50-tx*100)/mag+50;
    ref.style.clipPath=split?'inset(0 '+(100-edge)+'% 0 0)':'none';
    divider.hidden=!split||mix===0||mix===100;
    divider.style.left=pct;
    frame.classList.toggle('showDrawingLabel',split&&mix>22&&mix<100);
    frame.classList.toggle('showGameLabel',paired||(split&&mix<78&&mix>0));
    range.style.setProperty('--amount',pct);
    range.setAttribute('aria-valuetext',pct+' drawing');
    $('fraction').value=pct;
    $('gameOnly').classList.toggle('active',mix===0);
    $('originalOnly').classList.toggle('active',mix===100);
  }
  function mode(flag,sideBySide=false){
    if(study.open)globalThis.lundStats?.event('lund_comparison_mode',{mode:sideBySide?'pair':flag?'split':'overlay'});
    split=flag;paired=sideBySide;
    spreadView.classList.toggle('paired',paired);
    if(paired&&!second.src)second.src=ref.src;
    $('artMix').hidden=paired;
    $('twin').setAttribute('aria-pressed',paired);
    if(flag&&(+range.value===0||+range.value===100))range.value='50';
    $('overlay').setAttribute('aria-pressed',!flag&&!paired);
    $('wipe').setAttribute('aria-pressed',flag);
    range.setAttribute('aria-label',flag?'Drawing width':'Drawing opacity');
    frame.classList.toggle('split',flag);
    updateMix(+range.value);
  }
  function zoomArt(n,x=.5,y=.5,dx=0,dy=0){
    const m=clamp(n,1,4),limit=(m-1)/2;
    tx=clamp(tx+(1-m/mag)*(x-.5-tx)+dx,-limit,limit);
    ty=clamp(ty+(1-m/mag)*(y-.5-ty)+dy,-limit,limit);
    mag=m;
    pair.style.transform='translate('+tx*100+'%,'+ty*100+'%) scale('+mag+')';
    second.style.transform=pair.style.transform;
    spreadView.classList.toggle('zoomed',mag>1);
    $('shrink').disabled=mag===1;$('enlarge').disabled=mag===4;
    fit.textContent=mag===1?'Fit':Math.round(mag*100)+'%';
    updateMix(+range.value);
  }
  $('shrink').onclick=()=>zoomArt(mag/1.5);
  $('enlarge').onclick=()=>zoomArt(mag*1.5);
  fit.onclick=()=>zoomArt(1);
  $('guideCompare').onclick=openStudy;
  $('closeStudy').onclick=()=>study.close();
  study.addEventListener('close',()=>{
    showClock(false);
    if(studyFrame){cancelAnimationFrame(studyFrame);studyFrame=0}
    pan.clear();sweep=null;
    if(location.hash==='#compare'){
      try{history.replaceState(null,'',location.pathname+location.search)}catch(_){}
    }
    onVisible();
  });
  ref.onerror=()=>{study.close();toast('Drawing unavailable. Try again.',2600);ref.removeAttribute('src')};
  window.addEventListener('hashchange',()=>{if(location.hash==='#compare'&&!picture.open)openStudy()});
  $('gameOnly').onclick=()=>updateMix(0);
  $('originalOnly').onclick=()=>updateMix(100);
  $('overlay').onclick=()=>mode(false);
  $('wipe').onclick=()=>mode(true);
  $('twin').onclick=()=>mode(false,true);
  range.oninput=()=>updateMix(+range.value);
  function localPoint(e){
    const rect=e.currentTarget.getBoundingClientRect();
    return {x:(e.clientX-rect.x)/rect.width,y:(e.clientY-rect.y)/rect.height};
  }
  for(const plate of [frame,$('sideFrame')]){
    plate.onwheel=e=>{
      e.preventDefault();const pos=localPoint(e);
      zoomArt(mag*Math.exp(clamp(-e.deltaY*.0015,-.4,.4)),pos.x,pos.y)
    };
    plate.ondblclick=e=>{const p=localPoint(e);zoomArt(mag===1?2:1,p.x,p.y)};
    plate.onpointerdown=e=>{
      if(e.button!==0)return;
      plate.setPointerCapture(e.pointerId);
      const p=localPoint(e);
      pan.set(e.pointerId,p);
      sweep=split&&pan.size===1&&(mag===1||abs(p.x-range.value/100)*frame.clientWidth<26)?e.pointerId:null;
      if(sweep!==null)updateMix(p.x*100);
    };
    plate.onpointermove=e=>{
      const q=pan.get(e.pointerId);
      if(!q)return;
      const p=localPoint(e);
      pan.set(e.pointerId,p);
      if(pan.size>1){
        const other=[...pan.entries()].find(([id])=>id!==e.pointerId)[1];
        const size=a=>Math.max(4,Math.hypot((other.x-a.x)*frame.clientWidth,(other.y-a.y)*frame.clientHeight));
        zoomArt(mag*size(p)/size(q),other.x,other.y);
      }else if(sweep===e.pointerId)updateMix(p.x*100);
      else if(mag>1)zoomArt(mag,.5,.5,p.x-q.x,p.y-q.y);
    };
    plate.onlostpointercapture=plate.onpointerup=plate.onpointercancel=e=>{
      pan.delete(e.pointerId);if(!pan.size)sweep=null;
    };
  }
  study.onkeydown=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.code==='KeyC'){e.stopPropagation();e.preventDefault();if(!e.repeat)study.close();return}
    if(e.code==='KeyT'||e.code==='KeyL'){
      e.preventDefault();
      if(e.repeat)return;
      if(e.code==='KeyT')showClock(panel.hidden,true);
      else pickTime(adjacentLight(+slider.value/60,e.shiftKey?-1:1,studySeason).at,true);
      return;
    }
    if((e.target===range||e.target===slider)&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageDown','PageUp'].includes(e.code))return;
    const action={KeyV:()=>mode(false,!paired),KeyS:()=>mode(!split),Digit0:()=>zoomArt(1),Equal:()=>zoomArt(mag*1.5),
      Minus:()=>zoomArt(mag/1.5),ArrowLeft:()=>updateMix(+range.value-5),ArrowRight:()=>updateMix(+range.value+5)};
    if(paired&&e.code.startsWith('Arrow'))return;
    if(action[e.code]){e.preventDefault();action[e.code]()}
  };
  mode(false);zoomArt(1);
}
