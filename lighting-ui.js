'use strict';

// Each stop has a sampled minute and a separate boundary for the live clock.
// The night interval wraps through midnight.
const lightingStops = [
  {name:'Dawn',        at:370,  from:288,  icon:'twilight', lit:'#ffcfb3', shade:'#b57594'},
  {name:'Day',         at:955,  from:450,  icon:'sun',      lit:'#fff8d8', shade:'#a2c8ed'},
  {name:'Golden hour', at:1080, from:1035, icon:'sun',      lit:'#ffe084', shade:'#e38a23'},
  {name:'Sunset',      at:1130, from:1105, icon:'twilight', lit:'#ffab89', shade:'#c14955'},
  {name:'Blue hour',   at:1195, from:1160, icon:'twilight', lit:'#adc8ff', shade:'#5268bf'},
  {name:'Night',       at:1320, from:1240, icon:'moon',     lit:'#9bafdd', shade:'#1d2855'}
];

function lightIndex(h) {
  const minute=Math.floor(h*60+1e-6)%1440;
  for(let i=lightingStops.length-1;i>=0;i--) {
    if(minute>=lightingStops[i].from)return i;
  }
  return lightingStops.length-1;
}

function timeControls(force=false) {
  const minute=Math.floor(hour*60+1e-6)%1440;
  if(!force && lastMinute===minute)return;
  lastMinute=minute;
  const i=lightIndex(hour), active=lightingStops[i], next=lightingStops[(i+1)%lightingStops.length];
  const button=$('nextLight');
  if(force || $('lightName').textContent!==active.name) {
    $('lightName').textContent=active.name;
    button.style.setProperty('--sunlight',active.lit);
    button.querySelector('use').setAttribute('href','#i-'+active.icon);
    button.setAttribute('aria-label',active.name+'. Next lighting preset, '+next.name);
    button.title='Next light (L) · '+next.name;
  }
  const clock=clockFace(hour);
  $('rideClock').textContent=clock;
  timeButton.setAttribute('aria-label','Time of day, '+clock+(holdTime?', held':''));
  timeButton.title='Time of day (T) · '+clock+(holdTime?' · Held':'');
  if(timePanel.hidden)return;
  if(!scrubbing)hourSlider.value=minute;
  hourSlider.setAttribute('aria-valuetext',clock);
  $('timeLabel').value=clock;
  $('holdTime').setAttribute('aria-checked',holdTime);
  for(const [index,b] of Array.from($('moments').children).entries()) {
    b.setAttribute('aria-pressed',index===i);
  }
}

function adjacentLight(h,step) {
  const n=lightingStops.length;
  return lightingStops[(lightIndex(h)+step+n)%n];
}

function cycleLight(step=1) {
  const preset=adjacentLight(hour,step);
  globalThis.lundStats?.lightChoice(preset.at);
  setTime(preset.at/60);
  if(!bare && timePanel.hidden && matchMedia('(max-width:640px)').matches) {
    toast(preset.name+' · '+clockFace(hour),1100);
  }
}

function makePresets(container,pickMinute) {
  const buttons=lightingStops.map(preset=>{
    const b=document.createElement('button');
    b.textContent=preset.name;
    b.title=clockFace(preset.at/60);
    b.style.setProperty('--sunlight',preset.lit);
    b.style.setProperty('--shade',preset.shade);
    b.onclick=()=>pickMinute(preset.at);
    return b;
  });
  container.replaceChildren(...buttons);
}

function setupLighting() {
  makePresets($('moments'),minute=>{globalThis.lundStats?.lightChoice(minute);setTime(minute/60)});
  $('nextLight').onclick=()=>cycleLight();
  timeButton.onclick=()=>showTime(timePanel.hidden);
  hourSlider.oninput=()=>setTime(+hourSlider.value/60);
  hourSlider.onpointerdown=()=>{scrubbing=true};
  for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,()=>{scrubbing=false});
  $('holdTime').onclick=()=>{holdTime=!holdTime;timeControls(true);saveRide()};
  timeControls(true);
}
