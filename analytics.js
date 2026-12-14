'use strict';
// Only collect explicit game events. No external scripts, session replay,
// mouse paths, key logs, URL parameters, or player-supplied content.
(() => {
 const config=window.lundPostHog;
 if(location.hostname!=='odcinek.github.io'||!location.pathname.startsWith('/lundride/')||
    !/^phc_[A-Za-z0-9_-]{16,}$/.test(config?.token)||!['US','EU'].includes(config.region))return;

 const host='https://'+config.region.toLowerCase()+'.i.posthog.com/batch/';
 const pref='lund.analytics.v1', device='lund.visitor.v1';
 const get=key=>{try{return localStorage.getItem(key)}catch{return null}};
 const blocked=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1';
 const id=()=>crypto.randomUUID();
 if(!window.crypto?.randomUUID)return;
 const seconds=ms=>Math.round(ms)/1000;
 const el=name=>document.getElementById(name);
 const bar=el('analyticsChoice'), settings=el('analyticsSettings'), toggle=el('statsAllowed');
 // A source category is enough to distinguish the Reddit audience.
 const source=(()=>{
   try{
     const domain=new URL(document.referrer).hostname;
     if(!domain)return 'direct';
     for(const site of ['reddit.com','redd.it','github.com','google.com','itch.io','chatgpt.com']){
       if(domain===site||domain.endsWith('.'+site))return site;
     }
     return 'other';
   }catch{return 'direct'}
 })();
 let enabled=false,visitor,session,visit,seenBefore,buffer=[],timer,flushTimer;
 let visibleSince=null,stats,road,lastFrame,seenNorway,steps,firstTurn;
 let ride=0,rideTime=0,paintingTime=0,stoppedAt=null,priorView;
 const thresholds=[30,300,900];
 const reset=()=>({visible:0,moving:0,meters:0,frames:0,slow:0,frameTime:0,minZoom:1});
 const view=()=>study.open?'compare':mapsDialog.open?'about':atlasDialog.open?'map':
   guide.open?'settings':atPainting?'painting':paused?'paused':'riding';
 function send(){
   clearTimeout(flushTimer);flushTimer=null;
   if(!enabled||!buffer.length)return;
   const batch=buffer;buffer=[];
   // POST the documented PostHog batch format. Keep final requests small
   // enough to outlive pagehide. Never hold up the game for a response.
   try{
     fetch(host,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
       headers:{'Content-Type':'application/json'},keepalive:true,
       body:JSON.stringify({api_key:config.token,batch})})
       .then(r=>{if(!r.ok)console.warn('Ride analytics unavailable',r.status)})
       .catch(()=>{});
   }catch{}
 }
 function event(name,fields={}){
   if(!enabled)return;
   buffer.push({event:name,distinct_id:visitor,timestamp:new Date().toISOString(),properties:{
     $session_id:session,$window_id:visit,$process_person_profile:false,$geoip_disable:true,
     $current_url:'https://odcinek.github.io/lundride/',$pathname:'/lundride/',
     $host:'odcinek.github.io',$referring_domain:source,
     $device_type:matchMedia('(pointer: coarse)').matches?(innerWidth<768?'Mobile':'Tablet'):'Desktop',
     game:'lund',returning_browser:seenBefore,ride_number:ride,screen:view(),...fields
   }});
   if(buffer.length>=12)send();
   else if(!flushTimer)flushTimer=setTimeout(send,3000);
 }
 function account(now){
   if(visibleSince===null)return;
   const delta=Math.max(0,now-visibleSince);
   stats.visible+=delta;
   if(priorView==='painting')paintingTime+=delta;
   priorView=view();
   visibleSince=now;
 }
 function checkpoint(reason){
   if(!enabled)return;
   account(performance.now());
   const s=stats;
   if(s.visible>=1||s.moving>0){
     event('lund_time',{reason,visible_seconds:seconds(s.visible),riding_seconds:seconds(s.moving),
       distance_m:Math.round(s.meters*10)/10,frames:s.frames,slow_frames:s.slow,
       avg_fps:s.frameTime?Math.round(s.frames*1000/s.frameTime):null,
       min_zoom:Number(s.minZoom.toPrecision(3))});
     stats=reset();
   }
   send();
 }
 function suspend(){
   if(!enabled||visibleSince===null)return;
   checkpoint('hidden');
   visibleSince=null;lastFrame=null;stoppedAt=Date.now();
 }
 function resume(){
   if(!enabled||document.hidden||visibleSince!==null)return;
   if(stoppedAt!==null&&Date.now()-stoppedAt>=1800000){
     session=id();visit=id();event('$pageview',{resumed_tab:true});
   }
   visibleSince=performance.now();priorView=view();lastFrame=null;
 }
 function beginRide(mode){
   if(!enabled)return;
   checkpoint('ride_start');
   priorView='riding';
   ride++;rideTime=steps=0;road=null;firstTurn=false;seenNorway=false;lastFrame=null;
   event('lund_ride_started',{mode,opening_seconds:mode==='new'?openingSeconds:0,
     painting_seconds:seconds(paintingTime),speed_kmh:cruise});
   paintingTime=0;
 }
 function frame(now,dt,dx,edge,zoomValue,atNorway){
   if(!enabled||visibleSince===null)return;
   stats.minZoom=Math.min(stats.minZoom,zoomValue);
   if(atNorway&&!seenNorway){seenNorway=true;event('lund_norway_viewed')}
   if(dx<=0||dt<=0){lastFrame=null;return}
   const elapsed=lastFrame===null?dt*1000:Math.max(0,now-lastFrame);
   lastFrame=now;
   stats.moving+=elapsed;stats.meters+=dx;rideTime+=elapsed;
   stats.frames++;stats.frameTime+=elapsed;
   if(elapsed>50)stats.slow++;
   if(edge!==road){
     road=edge;
     if(Number.isInteger(edge))event('lund_road_entered',{edge_id:edge,road_id:edge>>>1});
   }
   while(steps<thresholds.length&&rideTime>=thresholds[steps]*1000){
     event('lund_ride_milestone',{seconds:thresholds[steps++]});
   }
 }
 function turn(direction){
   if(!enabled)return;
   event('lund_turn_taken',{direction:direction===-1?'left':'right',first_turn:!firstTurn});
   firstTurn=true;
 }
 function startCollection(){
   if(enabled||blocked)return;
   const saved=get(device);
   seenBefore=/^[a-f0-9-]{36}$/.test(saved||'');
   visitor=seenBefore?saved:id();
   try{localStorage.setItem(device,visitor)}catch{}
   session=id();visit=id();ride=rideTime=steps=paintingTime=0;stats=reset();
   firstTurn=seenNorway=false;road=stoppedAt=lastFrame=null;
   enabled=true;resume();
   event('$pageview');
   if(!atPainting)beginRide('already_playing');
   timer=setInterval(()=>{if(visibleSince!==null)checkpoint('interval')},30000);
 }
 function stopCollection(){
   enabled=false;buffer=[];clearInterval(timer);clearTimeout(flushTimer);
   flushTimer=visibleSince=null;visitor=session=visit=null;
   try{localStorage.removeItem(device)}catch{}
 }
 function apply(choice,save=false){
   if(save)try{localStorage.setItem(pref,choice)}catch{}
   bar.hidden=blocked||choice==='yes'||choice==='no';
   settings.hidden=false;toggle.disabled=blocked;
   toggle.checked=!blocked&&choice==='yes';
   el('statsBlocked').hidden=!blocked;
   if(toggle.checked)startCollection();else stopCollection();
   if(atPainting){frameOpening();coverDirty=true}
 }
 el('allowStats').onclick=()=>apply('yes',true);
 el('denyStats').onclick=()=>apply('no',true);
 el('statsInfo').onclick=()=>{openMaps();settings.scrollIntoView({block:'nearest'})};
 toggle.onchange=()=>apply(toggle.checked?'yes':'no',true);
 window.addEventListener('storage',e=>{if(e.key===pref||e.key===null)apply(get(pref))});
 window.addEventListener('pagehide',()=>{
   suspend();
   if(enabled){event('$pageleave');send()}
 });
 window.addEventListener('pageshow',e=>{
   const previous=visit;
   resume();
   if(enabled&&e.persisted&&previous===visit){visit=id();event('$pageview',{restored:true})}
 });
 document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
 // Capture stable control names before the click handler changes the view.
 document.addEventListener('click',e=>{
   if(!enabled||e.target.closest('#analyticsChoice,#analyticsSettings'))return;
   const b=e.target.closest('button,a,summary');
   if(!b)return;
   const control=b.id||b.closest('.moments')?.id||
     (b.matches('a')?'link':b.matches('summary')?'sources':'close');
   const fields={control,input:e.detail?'pointer':'keyboard'};
   if(b.matches('a'))fields.destination=b.hostname;
   event('lund_click',fields);
 },true);
 document.addEventListener('change',e=>{
   const target=e.target;
   if(!enabled||target.type!=='range')return;
   if(target.id==='studyHour')return; // The comparison handler also covers keyboard presets.
   if(target.id==='hour')lightChoice(+target.value);
   else event('lund_setting_changed',{setting:target.id,value:+target.value});
 });
 function lightChoice(minute){
   if(enabled)event('lund_light_changed',{preset:lightingStops[lightIndex(minute/60)].name,minute});
 }
 for(const [element,name] of [[study,'compare'],[atlasDialog,'map'],[guide,'settings'],[mapsDialog,'about']]){
   new MutationObserver(()=>{
     if(!enabled)return;
     account(performance.now());lastFrame=null;
     event('lund_panel',{panel:name,action:element.open?'open':'close'});
   }).observe(element,{attributes:true,attributeFilter:['open']});
 }
 window.lundStats={event,beginRide,turn,frame,lightChoice,checkpoint,
   transition(){if(enabled){account(performance.now());lastFrame=null}},
   painting(){priorView='painting';paintingTime=0;lastFrame=null}
 };
 apply(get(pref));
})();
