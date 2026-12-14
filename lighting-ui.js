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

function lightIndex(h,season=climate.state.season) {
  h=sunHour(h,season);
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
  if(force)seasonControls();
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
    b.title=clockFace(seasons[climate.state.season].hours[index]);
  }
}

function adjacentLight(h,step,season=climate.state.season) {
  const n=lightingStops.length;
  const i=(lightIndex(h,season)+step+n)%n;
  return {...lightingStops[i],at:Math.round(60*seasons[season].hours[i])};
}

function cycleLight(step=1) {
  const preset=adjacentLight(hour,step);
  globalThis.lundStats?.lightChoice(preset.at);
  setTime(preset.at/60);
  if(!bare && timePanel.hidden && matchMedia('(max-width:640px)').matches) {
    toast(preset.name+' · '+clockFace(hour),1100);
  }
}

function makePresets(container,pickMinute,current=()=>climate.state.season) {
  const buttons=lightingStops.map((preset,i)=>{
    const b=document.createElement('button');
    b.textContent=preset.name;
    b.title=clockFace(preset.at/60);
    b.style.setProperty('--sunlight',preset.lit);
    b.style.setProperty('--shade',preset.shade);
    b.onclick=()=>pickMinute(Math.round(60*seasons[current()].hours[i]));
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

function makeSeasons(container,select){
 for(const [name,item] of Object.entries(seasons)){
  const b=document.createElement('button');
  b.dataset.season=name;
  b.style.setProperty('--seasonColor',item.color);
  b.innerHTML='<svg aria-hidden="true"><use href="#i-'+item.icon+'"/></svg>'+item.name;
  b.onclick=()=>select(name);
  container.append(b);
 }
}
function seasonControls(){
 const {season,weather,hold}=climate.state,item=seasons[season];
 $('seasonName').textContent=item.name;
 seasonButton.style.setProperty('--seasonColor',item.color);
 seasonButton.querySelector('use').setAttribute('href','#i-'+item.icon);
 seasonButton.setAttribute('aria-label','Season and weather, '+item.name);
 for(const b of $('seasons').children)b.setAttribute('aria-pressed',b.dataset.season===season);
 for(const b of seasonPanel.querySelectorAll('[data-weather]')){
  b.setAttribute('aria-pressed',b.dataset.weather===weather);
  if(b.dataset.weather==='wet')b.textContent=season==='winter'?'Snow':'Rain';
 }
 $('holdSeason').setAttribute('aria-checked',hold);
 daylightRange(hourSlider,season);
}
function daylightRange(input,season){
 const [rise,,,set]=seasons[season].hours;
 const pct=h=>(100*h/24).toFixed(2)+'%';
 input.style.setProperty('--sky','linear-gradient(90deg,#37496e,#7c7391 '+pct(rise-1.3)+
   ',#ffba82 '+pct(rise)+',#fff7d9 '+pct((set+rise)/2)+',#f09368 '+pct(set)+',#37496e '+pct(Math.min(24,set+1.6))+')');
}
function showSeason(open){
 if(open){if(!timePanel.hidden)showTime(false);clearKeys();seasonControls()}
 seasonPanel.hidden=!open;
 seasonButton.setAttribute('aria-expanded',open);
}
function closePickers(){
 if(!timePanel.hidden)showTime(false);
 if(!seasonPanel.hidden)showSeason(false);
}
function setupSeasons(){
 makeSeasons($('seasons'),name=>{
  climate.choose(name);timeControls(true);saveRide();
 });
 seasonButton.onclick=()=>showSeason(seasonPanel.hidden);
 for(const b of seasonPanel.querySelectorAll('[data-weather]'))b.onclick=()=>{
  climate.state.weather=b.dataset.weather;seasonControls();saveRide();
 };
 $('holdSeason').onclick=()=>{
  climate.state.hold=!climate.state.hold;seasonControls();saveRide();
 };
}
