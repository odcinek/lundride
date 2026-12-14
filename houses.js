/* Lund - vernacular buildings. The caller positions and scales the context in
   ground metres. All geometry, including windows, follows the local roof axis. */
(function (w) {
  'use strict';
  const Y=.62, Z=.8, DX=1.05, DY=.40;
  const WARM=['#c98674','#b39073','#dfa58e','#c79b81','#b88170','#b6a494'];
  const TIN=['#a69d93','#b5a59b','#bdc0c3','#aa9f99','#bc8d7c','#ac8173','#a7abb4'];
  const RED=['#ac534e','#a3453f','#ae5346','#aa4843','#a84a4b'];
  const WHITE=['#faf5e8','#fffbee','#f7f3e8','#f9f6ee'];
  function mix(a,b,t){
    t=Math.max(0,Math.min(1,t)); a=parseInt(a.slice(1),16); b=parseInt(b.slice(1),16);
    let r=(a>>16)+((b>>16)-(a>>16))*t+.5;
    let g=(a>>8&255)+((b>>8&255)-(a>>8&255))*t+.5;
    let bl=(a&255)+((b&255)-(a&255))*t+.5;
    return 'rgb('+(r|0)+','+(g|0)+','+(bl|0)+')';
  }
  function convex(p){
    const ccw=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const side=ps=>{
      const edge=[];
      for(const q of ps){
        while(edge.length>1 && ccw(edge[edge.length-2],edge[edge.length-1],q)<=0) edge.pop();
        edge.push(q);
      }
      edge.pop();return edge;
    };
    p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    return side(p).concat(side(p.reverse()));
  }
  // A night spans two dates. Sample the schedule in local minutes so a
  // saved ride, the time slider and the offscreen painter always agree.
  function household(hour,bedtime,seed){
    const minute=(hour<12?hour+24:hour)*60;
    const bed=60*(bedtime??(20.85+(seed%181)/60));
    const wake=24*60+264+((seed>>>8)%79);
    const after=start=>Math.min(1,Math.max(0,(minute-start)/1.5));
    const lastPage=bed+17+(seed>>>12)%37;
    return {
      kitchen:1-after(bed)+after(wake+7),
      stairs:after(bed-1)-after(bed+8)+after(wake+2)-after(wake+12),
      bedroom:after(bed+6)-after(lastPage)+after(wake)-after(wake+10),
      porch:seed%4===0?.66:.19+.68*(1-after(bed+10)+after(wake)),
      // A few late readers, or a light left on in the kitchen.
      nightLight:seed%6===0?.54:0,
      side:seed&1?1:-1
    };
  }

  w.drawFarmBuilding=function(c,kind,length,width,angle,seed,pass,light,building){
    const style=building?.style||{};
    const lights=pass==='lights';
    if(lights&&(!light?.lamp||(kind!=='house'&&kind!=='cottage')))return;
    let state=(Math.imul(seed|0,0x9e3779b9)+0xd3a2646c)|0;
    const rand=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
    const choose=arr=>arr[(rand()*arr.length)|0];
    const house=kind==='house', church=kind==='chapel', barn=kind==='barn', cottage=kind==='cottage', shed=kind==='shed';
    const domestic=house||cottage;
    const red=barn||(cottage&&!style.white)||(shed&&!style.glasshouse);
    const C=Math.cos(angle),S=Math.sin(angle);
    const dx=light?.dx??DX,dy=light?.dy??DY;
    const A=length*.5,B=width*.5,U=S<0?-1:1,V=C<0?-1:1;
    const eave=style.eave??(house?6.55:church?6.5:barn?5.2:shed?2.8:3.43)+(rand()-.5)*(barn?1:.42);
    const rise=style.rise??B*((house||church ? .72 : barn ? .59 : .65)+rand()*.105);
    const peak=eave+rise, pitch=rise/B;
    const rim=shed ? .18 : .27, long=A+rim, span=B+rim, H=eave-rim*pitch;
    const plinth=style.plinth??(barn?(.3+rand()*1.2):shed ? .18 : house ? .55 : .36);
    const paint=style.paint||choose(red?RED:WHITE);
    const roof=style.roof||choose((barn||shed||church)?TIN:WARM);
    const chimneyHeight=style.stackHeight??(house?1.4:cottage?1.12:1), stack=house ? .34 : .28;
    const chimneys=style.chimneys?style.chimneys.map(x=>x*A):
      house?[-.53*A,.53*A]:cottage?[.26*A]:shed&&!building?.style&&rand()>.75?[-.26*A]:[];
    const towerW=Math.min(B*.56,1.86), towerEnd=A+towerW*1.55, towerTop=peak+2.28,tip=towerTop+6.9;
    const P=(u,v,z=0)=>[u*C-v*S,(u*S+v*C)*Y-z*Z];
    const shade=(u,v,z)=>{
      let x=P(u,v);return [x[0]+z*dx,x[1]+z*dy];
    };
    const path=pts=>{
      c.moveTo(pts[0][0],pts[0][1]);
      for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);
      c.closePath();
    };
    function poly(col,pts){c.fillStyle=col;c.beginPath();path(pts);c.fill();}
    function line(col,t,pts){
      c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
      for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);
      c.strokeStyle=col;c.lineWidth=t;c.stroke();
    }
    const footprint=(a,b,i=0)=>[P(-a-i,-b-i),P(a+i,-b-i),P(a+i,b+i),P(-a-i,b+i)];
    c.save();c.lineJoin='round';c.lineCap='butt';
    if(pass==='shadow'){
      const pts=footprint(A,B);
      for(let i of [-1,1]){
        pts.push(shade(i*long,0,peak),shade(i*long,-span,H),shade(i*long,span,H));
      }
      c.beginPath();path(convex(pts));
      if(church){
        let ext=[];
        for(let a of [A-.35,towerEnd])for(let b of [-towerW,towerW])ext.push(P(U*a,b),shade(U*a,b,towerTop));
        path(convex(ext));
        const spire=[shade(U*(towerEnd-towerW),0,tip)];
        for(let a of [towerEnd-2*towerW,towerEnd])for(let b of [-towerW,towerW])spire.push(shade(U*a,b,towerTop));
        path(convex(spire));
      }
      for(const x of chimneys){
        const pts=[];
        for(let a of [x-stack,x+stack])for(let b of [-stack,stack])pts.push(shade(a,b,peak),shade(a,b,peak+chimneyHeight));
        path(convex(pts));
      }
      c.fillStyle='rgba(14,20,19,.62)';c.fill();
      poly('rgba(27,25,21,.19)',footprint(A,B,.19));
      c.restore();return;
    }
    // Both passes use the same window positions, including the small gable attic.
    // Offset entries share one anchor for the door, steps and lamplight.
    const entrance=style.doorBay==null?0:A*(2*(style.doorBay+.5)/style.bays-1);
    const hasPorch=!style.plainCottage&&!style.endDoor;
    function homeWindows(gable,m,pane){
      if(cottage&&(style.plainCottage||style.endDoor)){
        if(style.endDoor&&gable)return;
        for(const i of [-1,1]){
          pane(i*m*.46,plinth+.51,.87,Math.min(1.26,eave-plinth-.71));
        }
        return;
      }
      const n=gable?(m>=3.92?3:2):style.bays??Math.max(3,Math.min(7,Math.floor((m*2/2.75+1)/2)*2-1));
      for(let i=0;i<n;i++){
        const inset=style.veranda&&!gable ? .72 : .5;
        const x=m*(2*(i+inset)/n-1);
        if(gable||i!==(style.doorBay??Math.floor(n/2)))pane(x,plinth+.66,1.13,1.71);
        if(house)pane(x,plinth+(style.veranda?3.31:3.52),.96,1.62);
      }
      if(gable){
        if(style.veranda)for(const i of [-.23,.23])pane(i*m,eave+.14,.81,1.16);
        else if(cottage)pane(0,eave+.30,.8,1.11);
        else pane(0,eave+.47,.99,1.69);
      }
    }
    if(lights){
      const home=household(light.hour,style.bedtime,Math.imul(seed|0,0x9e3779b9)>>>0);
      const fade=t=>Math.max(0,Math.min(1,t));
      const dusk=rand()*.23;
      const alpha=c.globalAlpha;
      function glow(x,y,r){
        const g=c.createRadialGradient(x,y,0,x,y,r);
        g.addColorStop(0,'rgba(255,184,81,.58)');
        g.addColorStop(.45,'rgba(255,150,49,.20)');
        g.addColorStop(1,'rgba(255,130,34,0)');
        c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
      }
      function room(x,z,w,hgt,door=false){
        const offset=rand(), key=rand(), warmth=rand();
        const upstairs=z>plinth+2.5;
        // Keep adjacent windows in a room together. The stair light
        // bridges the six in-game minutes (three ride seconds) between floors.
        let power;
        if(door)power=Math.max(home.stairs,home.kitchen*.68,home.porch*.35);
        else if(!upstairs)power=Math.max(home.kitchen*(key<.79||x*home.side<0?1:.16),
          x*home.side<0&&key<.55?home.nightLight:0);
        else if(house&&z>=eave)power=0;
        else if(!house||x*home.side>.25)power=home.bedroom;
        else if(Math.abs(x)<.5)power=home.stairs*.65;
        else power=key<.36?home.kitchen*.4:0;
        power*=fade((light.lamp-dusk-offset*.12)*1.85);
        if(power<=0)return;
        c.globalAlpha=alpha*power;
        glow(x,z+hgt/2,door?2.8:2.18);
        c.fillStyle=warmth<.33?'#ffb656':warmth<.68?'#ffda82':'#ffe9b1';
        if(door)c.fillRect(x-w/2,z,w,hgt);
        else {
          const edge=.096;
          // Leave the frame and the crossed muntins in the moonlight.
          for(const left of [x-w/2+edge,x+.026]){
            c.fillRect(left,z+edge,w/2-edge-.026,hgt*.51-edge);
            c.fillRect(left,z+hgt*.51+.055,w/2-edge-.026,hgt*.49-edge-.055);
          }
        }
      }
      if(hasPorch&&Math.abs(C)>.11){
        c.save();c.transform(C,S*Y,-S*V,C*V*Y,...P(entrance,B*V));
        c.scale(.82,1.23);c.globalAlpha=alpha*fade((light.lamp-dusk)*1.6)*home.porch;
        glow(0,1.0,3.85);c.restore();
      }
      for(const gable of [false,true]){
        const u=gable?-S:C,v=gable?C:S;
        if(Math.abs(u)<1e-4)continue;
        c.save();c.transform(u,v*Y,0,-Z,...(gable?P(U*A,0):P(0,V*B)));
        homeWindows(gable,gable?B:A,room);
        if(!gable&&hasPorch&&!style.veranda)room(entrance,plinth+2.34*.61,1.25-.22,2.34*.33,true);
        if(gable&&style.endDoor)room(0,plinth+1.39,.98,.72,true);
        c.restore();
      }
      c.restore();return;
    }
    // Local coordinates of the direction away from the sun.
    const sunU=dx*C+(dy/Y)*S,sunV=-dx*S+(dy/Y)*C;
    function colors(d){
      const b=Math.min(1,Math.max(0,.52-d*.61));
      const porcelain=domestic&&!red;
      const white=porcelain?Math.min(1,b*1.48):b;
      return {
        wall:mix(style.shade||(red?'#54232a':'#91a7b4'),paint,Math.pow(white,.81)),
        trim:mix('#aeb5b8','#fffbeb',white),stone:mix('#6b6c6b','#cec9b8',white),
        frame:mix('#637074','#b9b7a9',b),
        glass:porcelain?mix('#0f1820','#d2d4d4',Math.pow(white,2.2)):
          mix('#181920','#37272b',b),door:mix('#242832','#63443a',b),
        shadow:'rgba(37,28,30,.22)',sun:b
      };
    }
    const sCol=colors(sunV*V), endCol=colors(sunU*U);
    function windowPane(rect,cl,x,z,ww,hh,trimmed=true,divided=false){
      const border=trimmed ? .096 : .052;
      rect(x-ww/2-.035,z-.065,ww+.07,hh+.13,cl.shadow);
      rect(x-ww/2,z,ww,hh,trimmed?cl.trim:cl.frame);
      rect(x-ww/2+border,z+border,ww-border*2,hh-border*2,cl.glass);
      if(hh>.85)rect(x-ww/2+border,z+border,ww-2*border,hh*.36,'rgba(147,168,170,.12)');
      if(divided){
        rect(x-.026,z,.052,hh,cl.trim);rect(x-ww/2,z+hh*.51,ww,.055,cl.trim);
      }
      if(hh>1)rect(x-ww/2-.07,z-.032,ww+.14,.072,cl.trim);
    }
    function door(rect,cl,x,wide,h,base,large=false){
      const edge=large ? .10 : .15;
      rect(x-wide/2-edge,base,wide+edge*2,h+edge,large?cl.shadow:cl.trim);
      rect(x-wide/2,base,wide,h,large?'#613031':cl.door);
      if(large){
        rect(x-wide/2+.04,base,wide-.08,h-.04,cl.wall);
        rect(x-wide/2+.04,base,wide-.08,h-.04,'rgba(42,13,12,.22)');
        rect(x-.044,base,.088,h,cl.shadow);
        rect(x-wide/2-.25,h+base+.1,wide+.5,.09,'#4a3833');
        for(let i=0;i<2;i++)for(let s of [-1,1])rect(x+wide*s*.415-.2,base+.42+h*.54*i,.4,.07,cl.shadow);
      }else{
        rect(x-wide/2+.11,base+h*.61,wide-.22,h*.33,cl.glass);
        rect(x-wide/2+.11,base+.13,wide-.22,h*.40,cl.shadow);
        rect(x+wide/2-.22,base+h*.43,.105,.1,'#d5b274');
      }
    }
    // The two visible wall planes. A local rectangle has its origin at its
    // bottom-left corner, its X axis along the wall and its Y axis straight up.
    function wall(gable){
      const m=gable?B:A,cl=gable?endCol:sCol;
      const u=gable?-S:C, v=gable?C:S;
      const pt=(x,z)=>gable?P(U*A,x,z):P(x,V*B,z);
      const o=pt(0,0);
      c.save();c.transform(u,v*Y,0,-Z,o[0],o[1]);
      const rect=(x,z,ww,hh,col)=>{c.fillStyle=col;c.fillRect(x,z,ww,hh);};
      // The near barn stops where its eave runs into the other wing.
      if(style.hip&&!gable){
        c.beginPath();c.rect(-m-1,-1,m+1+roofEnd(span)+.22,peak+2);c.clip();
      }
      rect(-m,0,2*m,eave+.07,cl.wall);
      if(gable)poly(cl.wall,[[-m,eave-.08],[m,eave-.08],[0,peak+.06]]);
      if(style.raised){
        rect(-m,0,2*m,plinth,cl.shadow);
        for(const x of [-m,0,m-.32])rect(x,0,.32,plinth,cl.stone);
        for(let z=plinth;z<eave;z+=.53)rect(-m,z,2*m,.082,cl.shadow);
      }else if(style.metal&&barn&&!style.returnWing&&!gable){
        for(let x=-m;x<m;x+=1.63)rect(x,0,.17,.87,cl.stone);
      }else rect(-m,0,2*m,plinth,cl.stone);
      rect(-m,.03,2*m,.075,cl.shadow);
      if(red){
        for(let x=-m+.07;x<m-.12;x+=.32){
          const end=gable?peak-pitch*Math.abs(x):eave;
          rect(x,plinth,.038,end-plinth-.05,'rgba(37,11,15,.128)');
        }
      } else {
        for(let z=plinth+.23;z<eave;z+=.26)rect(-m,z,2*m,.024,'rgba(69,60,55,.083)');
      }
      if(house||church||(cottage&&!style.plainCottage)){
        for(let a of [-m,m-.17])rect(a,plinth,.17,eave-plinth,cl.trim);
      }
      if(style.plain){
        if(style.raised&&gable&&barn){
          rect(-m,eave-.08,2*m,.067,cl.trim);
          windowPane(rect,cl,0,eave+.16,.86,1.72,false);
        }else if(gable&&style.metal&&barn){
          rect(-1.13,.02,2.26,1.58,cl.stone);
          rect(-.53,.02,1.06,1.21,cl.wall);
          windowPane(rect,cl,0,eave+.18,.54,.96,false);
        }else if(barn&&!gable){
          if(style.metal)for(let i=0;i<2;i++){
            const x=m-1.15-i*2;
            rect(x-.52,0,1,.86,cl.stone);
            windowPane(rect,cl,x,.99,.78,1.12,false);
          }
        }
        if(style.glasshouse){
          rect(-m,.28,2*m,eave-.28,'#43514c');
          for(let x=-m;x<m;x+=.73)rect(x,.24,.068,eave-.24,'#bfcbc6');
        }
      }else if(gable&&style.stable){
        rect(-m+.42,plinth,m*2-.84,1.92,'#cdd4db');
        rect(.16*m,plinth,.18,1.92,cl.wall);
      }else if(style.stable){
        for(const k of [-.77,-.46])windowPane(rect,cl,k*m,1.05,1.26,.99,false);
        rect(-1.22,0,1.18,2.36,cl.trim);
        windowPane(rect,cl,-.63,.89,.79,1.21,false,true);
        for(const k of [.26,.71])rect(k*m-1.02,0,2.04,2.58,cl.trim);
      }else if(style.granary){
        if(gable)rect(-.59,plinth,1.18,1.42,cl.glass);
        else for(const i of [-.56,0,.56])windowPane(rect,cl,i*m,1.14,.94,.68,false);
      }else if(style.byre){
        if(gable){
          for(const k of [-.52,0,.52]){
            windowPane(rect,cl,k*m,2.24,.64,.81,false);
            windowPane(rect,cl,k*m,4.67,.75,1.05,false);
          }
          rect(-m,0,2*m,1.39,cl.wall);
          for(const x of [-m,0,m-.24])rect(x,0,.32,1.39,cl.stone);
        }else{
          rect(-m,0,m*2,plinth,cl.wall);
          rect(-m+1.01,0,1.26,2.03,cl.glass);
          windowPane(rect,cl,-m+3.6,.42,1.16,.57,false);
          for(const k of [3.61,7.84])windowPane(rect,cl,-m+k,3.79,.71,1.19);
        }
      }else if(style.returnWing){
        for(let i=0;i<5;i++){
          const x=m*(2*(i+.5)/5-1);
          if(i===2)rect(x-.67,plinth,1.34,1.83,cl.glass);
          else windowPane(rect,cl,x,plinth+.17,.65,1.19,false);
        }
      }else if(gable&&style.vents){
        for(const x of [-.53*m,.53*m])windowPane(rect,cl,x,.88,.96,.65,false);
        windowPane(rect,cl,0,eave+.15,.67,.48,false);
      }else if(gable&&style.loft){
        rect(-m,plinth,2*m,2.06,'rgba(225,190,170,.44)');
        rect(-m,eave-.03,2*m,.074,cl.trim);
        for(let x of [-.84,-.30,.28,.83])windowPane(rect,cl,x*m,1.74,.68,.91);
        for(let x of [-.38,.38]){
          windowPane(rect,cl,m*x,4.08,.65,.87);
          windowPane(rect,cl,m*x,eave+.55,.65,1.08);
        }
        windowPane(rect,cl,0,eave+.52,1.14,1.61);
      }else if(style.loft){
        rect(-m,plinth,m*2,2.06,'rgba(184,117,98,.16)');
        rect(-m,0,2*m,plinth,cl.stone);
        rect(-m+4.21,0,1.12,1.45,cl.glass);
        for(const k of [1.83,5.16,8.63])windowPane(rect,cl,k-m,4.11,.61,.84,false);
      }else if(!gable){
        rect(-m,eave-.18,2*m,.21,cl.shadow);
        if(domestic){
          homeWindows(false,m,(x,z,w,h)=>windowPane(rect,cl,x,z,w,h,true,true));
          if(hasPorch&&!style.veranda){
            door(rect,cl,entrance,1.25,2.34,plinth);
            rect(entrance-1.15,plinth+2.40,2.3,.115,cl.trim);
          }
        }else if(church){
          const n=Math.max(3,Math.round(m/1.85));
          for(let i=0;i<n;i++){
            let px=m*(2*(i+.5)/n-1);
            windowPane(rect,cl,px,1.65,1.04,3.06,false,true);
            rect(px-.45,3.0,.9,.07,cl.trim);
            rect(px-.45,3.92,.9,.07,cl.trim);
          }
        }else if(barn){
          let bays=style.bays||Math.max(3,Math.floor(m*.68)),gate=rand()>.48?1:Math.floor(bays/2);
          for(let i=0;i<bays;i++){
            let px=m*(2*(i+.5)/bays-1);
            if(i===gate)door(rect,cl,px,Math.min(3.4,m*.8),3.24,.03,true);
            else {
              windowPane(rect,cl,px,eave-1.74,.76,.87,true,false);
              if(plinth>1.16 && i%2===0)windowPane(rect,cl,px,plinth-.77,.84,.51,false,false);
            }
          }
        }else{
          if(m>3)for(let side of [-1,1])windowPane(rect,cl,side*m*.59,.93,.75,.87);
          door(rect,cl,0,1.47,2.14,.03,true);
        }
      }else if(!church){
        if(barn){
          rect(-m,eave-.06,m*2,.095,cl.shadow);
          if(m>3.2)for(let side of [-1,1])windowPane(rect,cl,side*m*.66,plinth+.93,.68,.72);
          door(rect,cl,0,Math.min(3.22,m*.86),3.33,.04,true);
          windowPane(rect,cl,0,eave+.34,.89,1.15);
        }else if(shed){
          windowPane(rect,cl,0,1.06,.8,.78);
        }else{
          if(style.endDoor)door(rect,cl,0,1.25,2.22,plinth);
          else homeWindows(true,m,(x,z,w,h)=>windowPane(rect,cl,x,z,w,h,true,true));
        }
      }
      c.restore();
    }
    if(Math.abs(C)>1e-4)wall(false);
    if(Math.abs(S)>1e-4&&!style.returnWing)wall(true);
    // Entry stoop with shallow stone steps and a painted timber canopy.
    if(domestic&&hasPorch&&Math.abs(C)>.11){
      const f=(x,y,z)=>P(x+entrance,(B+y)*V,z);
      const stair=house?4:3;
      const landing=style.veranda?1.12:style.porch?1.79:.42;
      const stairX=style.veranda?-2.04:0, half=style.porch?.59:.93;
      const stairPoint=(x,y,z)=>style.veranda?f(stairX+.97-y,.63+x*.57,z):f(x*half,y,z);
      const d0=stair*.29+landing;
      poly('rgba(22,22,18,.19)',[stairPoint(-1,.03,0),stairPoint(1,.03,0),stairPoint(1,d0+.16,0),stairPoint(-1,d0+.16,0)]);
      for(let i=0;i<stair;i++){
        let d=(stair-i)*.29+landing,z=(i+1)*plinth/stair;
        poly(sCol.stone,[stairPoint(-1,d,z-plinth/stair),stairPoint(1,d,z-plinth/stair),stairPoint(1,d,z),stairPoint(-1,d,z)]);
        poly(mix('#897f75','#e8dcc2',sCol.sun*.65+.32),[stairPoint(-1,d,z),stairPoint(1,d,z),stairPoint(1,0,z),stairPoint(-1,0,z)]);
        line('rgba(40,34,32,.33)',.06,[stairPoint(-1,d,z),stairPoint(1,d,z)]);
      }
      let h=plinth+2.64;
      if(style.veranda){
        // Enclosed bay windows on the orchard side and a small service porch.
        const box=(x,w,d,h)=>{
          poly(endCol.wall,[f(x,0,0),f(x,d,0),f(x,d,h),f(x,0,h)]);
          poly(sCol.wall,[f(x,d,0),f(x+w,d,0),f(x+w,d,h),f(x,d,h)]);
          poly('#d4dada',[f(x,0,h),f(x+w,0,h),f(x+w,d,h),f(x,d,h)]);
        };
        box(-2.05,3.96,1.2,h+.59);
        poly('#91a2a5',[f(-2.05,.13,plinth),f(-2.05,1.12,plinth),f(-2.05,1.12,2.89),f(-2.05,.13,2.89)]);
        for(let i=0;i<4;i++){
          const x=-1.71+i*.83;
          poly(sCol.glass,[f(x,1.2,1),f(x+.68,1.2,1),f(x+.68,1.2,h-.24),f(x,1.2,h-.24)]);
        }
        line(sCol.trim,.18,[f(-1.78,1.2,h-.38),f(1.74,1.2,h-.38)]);
        box(6.4,.95,2.18,1.98);
      }else if(style.porch){
        const offset=Math.min(6.2,Math.max(-6.2,sunU*4));
        poly('rgba(41,43,44,.46)',[f(-2.85,0,0),f(2.85,0,0),f(2.65+offset*.19,0,h+.14),f(offset*.19,0,h+1.51),f(-2.65+offset*.19,0,h+.14)]);
        for(let i of [-1,1]){
          poly(i===U?sCol.stone:sCol.trim,[f(i*1.09,0,0),f(i*1.09,1.75,0),f(i*1.09,1.75,1.16),f(i*1.09,0,1.16)]);
        }
        for(const i of [-1,1]){
          line('#66736f',.26,[f(i*1.07,1.75,0),f(i*1.07,1.75,h)]);
          line('#fffbea',.18,[f(i*1.07,1.75,0),f(i*1.07,1.75,h)]);
        }
        poly('#fff7e4',[f(-1.56,1.98,h),f(1.56,1.98,h),f(0,1.98,h+.83)]);
        for(const i of [-1,1])poly(i===U?'#9c4338':'#d27761',
          [f(i*1.56,0,h),f(i*1.56,2.11,h),f(0,2.11,h+.89),f(0,0,h+.89)]);
        line('#fff8f0',.13,[f(-1.56,2.11,h),f(0,2.11,h+.89),f(1.56,2.11,h)]);
      }else if(house&&style.porch==null&&rand()>.36){
        for(let i of [-1,1])line(sCol.trim,.105,[f(i*.89,.53,plinth),f(i*.89,.53,h)]);
        poly(sCol.trim,[f(-1.15,1,h),f(1.15,1,h),f(0,1,h+.54)]);
        for(let i of [-1,1])poly(i===U?'#8d5c51':'#ca8c7b',[f(i*1.16,0,h),f(i*1.16,1.08,h),f(0,1.08,h+.56),f(0,0,h+.56)]);
      }else{
        poly('#99746b',[f(-1.09,0,h+.21),f(1.09,0,h+.21),f(1.09,.89,h),f(-1.09,.89,h)]);
        line(sCol.trim,.085,[f(-1.09,.89,h),f(1.09,.89,h)]);
      }
    }
    // Overshooting roof planes with a few imperfect rows of boards.
    function roofEnd(u){
      if(style.hip)return long-span-Math.abs(u)*.83;
      if(style.returnWing)return long+span-Math.abs(u);
      return long;
    }
    // Raise the snow surface above the fascia. Keep the ridge continuous
    // across both roof slopes, with an irregular lip on the near eave.
    const snow=light?.snow||0;
    function roofSide(v){
      const x=span*v;
      const sun=-sunV*v;
      const tint=style.metal?
        (sun>0?mix(roof,'#fffffd',.78*sun):mix(roof,'#3b4351',-.183*sun)):
        (sun>0?mix(roof,'#fff3e5',.29*sun+(v!==V?.37*sun:0)):mix(roof,'#392c33',-.35*sun));
      // At the join of an L-shaped barn, end the ridge at the other
      // wing's centreline. Shorten the inside eave to meet the cross roof.
      const edge1=P(-long,x,H),edge2=P(roofEnd(x),x,H);
      if(snow){
        const ridge=P(-long,0,peak+snow),top=P(roofEnd(0),0,peak+snow);
        const lip=P(-long,x,H+snow),corner=P(roofEnd(x),x,H+snow);
        poly(sun>.05?'#fdfdf9':'#ccdbe9',[ridge,top,corner,lip]);
        if(v===V){
          poly('#b3c6d9',[lip,corner,edge2,edge1]);
          line('#f5fbff',snow*.51,[lip,corner]);
          for(let u=-long+.24;u<roofEnd(x);u+=.61){
            const drop=.22+.15*Math.sin(5.14*u+seed)+.08*Math.cos(1.4*u);
            line('#edf6fe',snow*(.24+drop),[P(u-.27,x,H+snow*.78),P(u+.27,x,H+snow*.78)]);
          }
          line('#96a9bd',.12,[edge1,edge2]);
        }
        if(!style.hip&&!style.returnWing){
          const end=U<0?-long:long;
          poly('#deebf6',[P(end,0,peak),P(end,0,peak+snow),P(end,x,H+snow),P(end,x,H)]);
        }
        return;
      }
      poly(tint,[P(-long,0,peak),P(roofEnd(0),0,peak),edge2,edge1]);
      const inner=span/(shed?10:22);
      for(let i=inner;i<span;i+=inner){
        const end=roofEnd(v*i),run=end+long;
        const a=-long+run*rand()*.32,b=end-run*rand()*.36;
        line(rand()>.4?'rgba(70,40,31,.129)':'rgba(255,241,215,.19)',rand()*.053+.019,
          [P(a,v*i,peak-pitch*i),P(b,v*i,peak-pitch*i)]);
      }
      if(style.glasshouse){
        for(let a=-long;a<long;a+=.73){
          line('rgba(62,75,74,.5)',.43,[P(a,0,peak),P(a,x,H)]);
          line('#dde2d8',.084,[P(a-.25,0,peak),P(a-.25,x,H)]);
        }
        for(let t of [.36,.67])line('#d1d4ce',.07,[P(-long,x*t,peak-(peak-H)*t),P(long,x*t,peak-(peak-H)*t)]);
      }
      if(v===V)line('rgba(49,32,31,.72)',.148,[edge1,edge2]);
      if((!style.hip&&!style.returnWing)||U<0)line(endCol.trim,.147,[P(U*long,0,peak),P(U*long,x,H)]);
    }
    roofSide(-V);roofSide(V);
    line(snow?'#fbfdff':'rgba(255,246,226,.31)',snow?.26:.087,[P(-long,0,peak+snow),P(roofEnd(0),0,peak+snow)]);
    for(let x of chimneys){
      const m=stack,h=peak+chimneyHeight;
      // Project the stack's shadow down the near roof plane.
      if(sunV*V>-.08){
        const distance=Math.min(chimneyHeight/Math.max(.52,1-pitch*Math.abs(sunV)),span/(Math.abs(sunV)+.001));
        let px=Math.min(long-m,x+distance*(sunU+.25*dx));if(px< -long+m)px=-long+m;
        let v=distance*sunV*.66;
        poly('rgba(41,34,30,.61)',[P(x-m,0,peak),P(x+m,0,peak),P(px+m,v,peak-Math.abs(v)*pitch),P(px-m,v,peak-Math.abs(v)*pitch)]);
      }
      const bottom=peak-m*pitch;
      poly(mix('#351e1b','#986452',sCol.sun),[P(x-m,m*V,bottom),P(x+m,m*V,bottom),P(x+m,m*V,h),P(x-m,m*V,h)]);
      poly(mix('#351e1b','#986452',endCol.sun),[P(x+m*U,-m,bottom),P(x+m*U,m,bottom),P(x+m*U,m,h),P(x+m*U,-m,h)]);
      const lid=(r,col)=>poly(col,[P(x-r,-r,h),P(x+r,-r,h),P(x+r,r,h),P(x-r,r,h)]);
      lid(m+.025,'#78503e');lid(m*.66,'#38281e');
    }
    if(church){
      const r=towerW,mid=towerEnd-r,M=towerTop;
      const T=(x,y,z)=>P(U*mid+x,y,z);
      for(let g of [0,1]){
        const cl=g?endCol:sCol,o=g?T(U*r,0,0):T(0,V*r,0);
        c.save();c.transform(g?-S:C,(g?C:S)*Y,0,-Z,o[0],o[1]);
        const rec=(x,z,a,b,k)=>{c.fillStyle=k;c.fillRect(x,z,a,b);};
        rec(-r,0,2*r,M,cl.wall);rec(-r,0,2*r,plinth,cl.stone);
        rec(-r,M-3.39,r*2,.18,cl.shadow);rec(-r,M-3.17,r*2,.15,cl.trim);
        rec(-r,M-.41,2*r,.24,cl.trim);rec(-r,M-.18,2*r,.18,cl.shadow);
        windowPane(rec,cl,0,M-2.58,1.11,1.64,false,false);
        for(let a=0;a<5;a++)rec(-.47,M-2.39+a*.245,.94,.08,cl.frame);
        if(g){
          door(rec,cl,0,1.61,2.91,.04);
          rec(-1.1,3.08,2.2,.12,cl.trim);
          rec(-1.2,.02,2.4,.105,cl.trim);
        }
        c.restore();
      }
      const b=r+.24, high=T(0,0,tip);
      poly(mix('#1f2832','#63605c',sCol.sun),[T(-b,b*V,M),T(b,b*V,M),high]);
      poly(mix('#1f2832','#63605c',endCol.sun),[T(b*U,-b,M),T(b*U,b,M),high]);
      line('#353739',.095,[high,T(0,0,tip+.93)]);
      line('#403c33',.085,Math.abs(C)>.6?[T(-.42,0,tip+.6),T(.42,0,tip+.6)]:[T(0,-.42,tip+.6),T(0,.42,tip+.6)]);
    }
    c.restore();
  };
})(typeof window!=='undefined' ? window : globalThis);
