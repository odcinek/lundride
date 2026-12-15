/* The original 1080 by 898 composition is a survey plan. Positions in that
   frame map to ground metres via lundPoint. Every element is still drawn
   by the landscape renderer and shares its clock, camera and road graph. */
function lundDistrict(i,j){
  const sc={land:[],lanes:[],items:[],detail:[],bridges:[]};
  if(j===-1)track(sc,edge(i,j,0).p,6.25,true);
  if(i===-1&&j===-1)track(sc,edge(i,j,1).p,5.55,true);
  return sc;
}
let homeCounty,hybridHome;
function lundFarm(){
  const local=worldSeed===HYBRID;
  const cached=local?hybridHome:homeCounty;
  if(cached)return cached;
  const sc={land:[],lanes:[],items:[],detail:[],bridges:[],fields:[],washes:[]};
  const pt=lundPoint,r=rng(172109);
  // Work in the reference's projected plane for field margins and furrows.
  function groundArt(bounds,fn,layer=sc.land){
    const [a,b,u,v]=bounds,p=pt(a,b),q=pt(u,v);
    layer.push({bounds:[p.x-1,p.y-1,q.x+1,q.y+1],draw(c,tx,ty){
      c.save();c.translate(-540/6.5,-449/(6.5*K));c.scale(1/6.5,1/(6.5*K));
      fn(c,tx,ty);c.restore();
    }});
  }
  function field(box,shape,color,angle=null,bend=0,density=1){
    const path=new Path2D(shape),[x,y,X,Y]=box,colors=color.split(' ');
    if(local)sc.fields.push({path,axis:box,colors});
    const random=rng(r()*4294967296|0),rows=[];
    const l=Math.hypot(X-x,Y-y)*.55,cx=(x+X)/2,cy=(y+Y)/2;
    // Plan the brushwork once for each parcel. Neighbouring tiles must
    // share dash spacing, including the first mark past a tile boundary.
    if(angle!==null)for(let a=-l-abs(bend);a<l+abs(bend);a+=2.25+random()*2.2){
      const v=random(),jitter=random()*4,offset=random()*4;
      rows.push({a,jitter,offset,width:(.32+random()*1.04)*density,
        pigment:v<.22?'#fee3a14a':v<.8?'#493b2445':'#3e36196a',
        dash:[.4+random()*2,random()*2.6,random()*10,random()*4,random()*15,random()*2]});
    }
    groundArt(box,(c,tx,ty)=>{
      const grad=c.createLinearGradient(x,y,X,Y);
      const wash=farmWash(x,colors);
      wash.forEach((col,i)=>grad.addColorStop(i/(wash.length-1||1),col));
      paint(c,path,grad);
      if(!rows.length)return;
      c.clip(path);c.translate(cx,cy);c.rotate(angle);
      // Project the tile onto the cross-row axis, including the maximum
      // bend, so distant stipple marks cost nothing on the opening frame.
      const u=540+6.5*(tx+tileSize/2)-cx,v=449+6.5*K*(ty+tileSize/2)-cy;
      const mid=v*cos(angle)-u*sin(angle);
      const reach=3.25*tileSize*(abs(sin(angle))+K*abs(cos(angle)))+abs(bend)+8;
      for(const {a,jitter,offset,width,pigment,dash} of rows){
        if(abs(a-mid)>reach)continue;
        c.lineWidth=width;c.strokeStyle=pigment;c.setLineDash(dash);
        c.beginPath();c.moveTo(-l,a+bend+jitter);
        c.bezierCurveTo(-l*.32,a-bend*.42+offset,l*.35,a-bend*.28+jitter,l,a+bend+offset);
        c.stroke();
      }
    });
  }
  function lane(width,coords){
    const points=coords.map(([x,y])=>pt(x,y)),p=[points[0]];
    for(let i=0;i<points.length-1;i++){
      const a=points[i],b=points[i+1],u=points[i-1]||a,v=points[i+2]||b;
      const f=t=>.5*(2*a.x+(b.x-u.x)*t+(2*u.x-5*a.x+4*b.x-v.x)*t*t+(3*(a.x-b.x)-u.x+v.x)*t*t*t);
      for(let k=1;k<=10;k++){
        const t=k/10;
        p.push({x:f(t),y:.5*(2*a.y+(b.y-u.y)*t+(2*u.y-5*a.y+4*b.y-v.y)*t*t+(3*(a.y-b.y)-u.y+v.y)*t*t*t)});
      }
    }
    track(sc,p,width);
  }
  function pool(x,y,w,h,angle){
    const seed=r()*4294967296|0;
    groundArt([x-w-6,y-w-6,x+w+6,y+w+6],c=>{
      const rand=rng(seed);c.translate(x,y);c.rotate(angle);
      const water=c.createLinearGradient(0,-h,0,h);
      water.addColorStop(0,'#334e6a');water.addColorStop(.56,'#537aa0');water.addColorStop(1,'#63839e');
      const p=new Path2D();
      for(let j=0;j<=64;j++){
        const a=j*TAU/64,rad=1+.046*sin(a*3+.28)+.026*cos(a*5)+rand()*.05;
        p.lineTo(w*rad*cos(a),h*rad*sin(a));
      }
      p.closePath();ink(c,p,'#485a3c3f',10);ink(c,p,'#53634973',6);ink(c,p,'#556444a8',3);paint(c,p,water);ink(c,p,'#5a694857',2);
      c.clip(p);c.rotate(-angle);
      for(let n=0;n<4;n++){
        c.fillStyle='#e2e4d617';c.fillRect((rand()-.5)*w*1.6,(rand()-.5)*h*2.3,1+rand()*5,.7);
      }
    });
  }
  function grow(x,y,h,fir=false,family=7){
    tree(sc,r,pt(x,y),h,fir);
    const t=sc.items[sc.items.length-1];
    if(!fir)t.k=family+t.k%(family===7?7:family===4?3:4);
    else t.k=y<112?19+t.k%4:14+t.k%5;
  }
  function hedge(coords){
    let p=[];
    for(let i=1;i<coords.length;i++){
      const a=pt(...coords[i-1]),b=pt(...coords[i]);
      p.push(...lineSamples(t=>toward(a,b,t),Math.ceil(dist(a,b)/1.4)));
    }
    const path=pen(p),cap=pen(p.map(a=>({...a,y:a.y-1.13}))),foot=pen(p.map(a=>({...a,y:a.y-.58})));
    const posts=new Path2D();
    for(let i=0;i<p.length;i+=3){let a=p[i];posts.moveTo(a.x,a.y);posts.lineTo(a.x,a.y-1.13)}
    sc.detail.push({bounds:pathBounds(p,2),draw(c){
      ink(c,path,'#2b3024',.53);ink(c,foot,'#9d9c91',.93);
      ink(c,cap,'#efe6d1',.25);ink(c,posts,'#5546368c',.09);
    }});
  }
  // Strips of dry brush follow the start and end contours of a plough run.
  // Precompute the paths once. The broken edge varies along a single furrow.
  function stubble(bounds,shape,groups,seed){
    const random=rng(seed),clip=new Path2D(shape),marks=[];
    for(const [n,a,b,colour,density,taper] of groups)for(let i=0;i<n;i++){
      const t=(i+random()*.64)/n;
      const v=a.map((u,k)=>mix(u,b[k],t)+(random()-.5)*2.9);
      if(taper){
        // Leave uneven patches of bare ground where the two runs meet.
        if(taper===1){const stop=1-.28*Math.sin(t*PI)**2;v[6]=mix(v[0],v[6],stop);v[7]=mix(v[1],v[7],stop)}
        if(taper===2){v[7]-=random()*31;v[6]-=random()*19}
      }
      const p=new Path2D();p.moveTo(v[0],v[1]);
      for(let j=2;j<v.length;j+=6)p.bezierCurveTo(...v.slice(j,j+6));
      const fine=random();
      const dash=Array.from({length:20},(_,i)=>i%2?.38+random()**1.8*3.65:random()**2*10+.17);
      marks.push({p,dash,width:.46+random()*1.14,color:fine<.16?'#ffedb8':colour,opacity:(fine<.16?.28:1)*density*(.23+random()*.77)});
    }
    groundArt(bounds,c=>{
      c.clip(clip);c.lineCap='butt';
      for(const a of marks){c.setLineDash(a.dash);c.globalAlpha=a.opacity;ink(c,a.p,a.color,a.width)}
    });
  }
  function wash(x,y,w,h,color,rotation=0){
    const d=Math.max(w,h);
    const glaze=c=>{
      c.translate(x,y);c.rotate(rotation);c.scale(w,h);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
      disc(c,0,0,1,1,g);
    };
    groundArt([x-d,y-d,x+d,y+d],glaze);
    if(local)sc.washes.push(glaze);
  }
  // Extend the surveyed field edges up to the next lane, leaving room
  // for a bank or a windbreak between the neighbours' plough runs.
  field([-1183,-300,-143,552],
    'M-1161 -184 Q-953 -115 -764 -154 C-624 -187 -566 -237 -345 -271 Q-243 -286 -160 -285 C-225 -165 -260 -12 -334 160 Q-389 299 -389 448 Q-389 484 -431 495 Q-567 526 -695 550 C-711 350 -786 219 -960 17Z',
    '#a28d62 #baad81 #998856',1.83,-73,1.05);
  field([67,-706,1045,-148],
    'M71 -341 C333 -445 454 -633 799 -686 Q918 -705 1039 -699 Q946 -505 763 -304 C654 -182 490 -189 329 -154 Q250 -134 218 -182 Q146 -278 71 -341Z',
    '#9f905d #c6aa6d #aa8056',-.34,-106);
  field([1265,-297,1994,317],
    'M1535 -120 Q1680 -188 1836 -282 C1897 -209 1950 -98 1981 40 Q1989 65 1921 80 L1838 104 Q1811 103 1763 -56 Q1742 -163 1707 -184 L1537 -112Z',
    '#75843d #919242 #7d803c',.97,95,.42);
  field([-714,543,-295,1108],
    'M-706 604 Q-498 555 -380 545 C-432 703 -348 842 -297 933 Q-392 1003 -545 1103 C-559 919 -710 812 -706 604Z',
    '#807c42 #aaa359 #88894a',-.53,65,1);
  field([-599,965,285,1551],
    'M-550 1130 Q-297 981 -97 985 Q29 1002 82 1081 C139 1174 188 1369 280 1516 Q126 1563 -40 1545 L-433 1491 Q-514 1445 -589 1329 Q-602 1265 -550 1130Z',
    '#9f805e #c2ac71 #9c9469',1.16,61,.86);
  field([928,733,2232,1303],
    'M962 1123 Q1130 937 1416 777 C1608 829 1880 798 2103 739 Q2202 848 2231 985 C1744 851 1575 1154 1264 1222 Q1090 1282 959 1297 Q912 1178 962 1123Z',
    '#b6a27e #998166 #896954',-.4,96,.32);
  field([1283,108,2097,772],
    'M1291 372 Q1530 274 1779 186 L1956 120 Q1995 101 1981 156 C1927 368 1897 454 2081 706 Q1739 810 1444 758 C1395 739 1285 482 1291 372Z',
    '#8e784f #bfaa6f #bcaa83',-.27,88,1);
  // The outer parcels above belong to Original. Consume their seeded
  // brush strokes first so the common opening retains identical pigment.
  if(local)sc.land.length=sc.fields.length=0;
  // North of the lane. The orchard and the timber barn sit in separate
  // enclosures, with a forest behind them and narrow gardens between them.
  field([329,619,1192,990],
    'M332 748 Q430 677 545 647 L716 620 Q960 675 1096 717 L987 951 L688 913 L423 958Z',
    '#4d5a32 #344926 #233d23');
  field([-377,-318,216,505],
    'M-138 -286 Q-22 -300 5 -316 C116 -235 213 -113 211 -66 Q217 30 187 142 L128 417 Q121 466 45 480 L-184 491 Q-357 502 -369 480 C-368 232 -254 0 -138 -286Z',
    '#998454 #927d4b #cab989',1.87,-75,.34);
  field([150,90,1299,475],
    'M156 428 L211 176 Q220 117 262 112 L1040 91 Q1186 120 1235 224 Q1267 320 1200 326 Q746 437 345 459 Q205 474 171 461Z',
    '#4c5c31 #3d4b2a #354722');
  field([236,-330,1353,153],
    'M241 121 Q246 14 253 -72 Q267 -144 330 -147 C767 -174 669 -269 986 -302 Q1199 -337 1350 -152 C1221 10 1170 118 1010 105 L756 96 L552 152 L421 118 L258 140Z',
    '#1e2b19 #344324 #263622');
  field([201,133,644,359],
    'M203 284 L224 144 Q233 143 266 143 C329 150 434 127 461 138 Q486 140 522 185 L579 221 L559 298 L641 330 L601 323 Q573 293 526 327 L471 349 L274 321Z',
    '#c2ab82 #a68b60 #b5986b');
  field([530,88,1256,386],
    'M538 181 Q526 153 553 146 C714 136 689 86 954 115 L1171 107 L1199 298 Q1043 319 1007 360 Q987 380 955 360 C821 287 696 223 538 181Z',
    '#758950 #596e38 #4c622f');
  field([609,-136,1307,346],
    'M610 145 Q688 107 845 111 C1001 119 1137 115 1291 -117 C1325 -24 1244 97 1266 228 Q1283 305 1230 316 Q1097 336 979 342 C860 234 774 215 610 145Z',
    '#b7a189 #9e7b65 #825b42');
  field([530,174,781,345],
    'M542 182 L691 215 L771 302 L691 340 L561 256 L583 222 L535 188Z',
    '#a79374 #846953');
  field([395,354,580,454],
    'M400 397 L466 355 C485 367 544 393 572 439 L497 449Z',
    '#bc9f8a #aa8b78');
  field([478,319,724,443],
    'M479 348 L539 319 Q570 335 602 355 L720 421 L641 431Z',
    '#a88a77 #ad8f80 #926d59');
  // Meadow between the two drives and the three sweeping stubble fields.
  field([-88,462,606,758],
    'M-61 516 L543 456 C630 497 651 558 514 653 L332 739 Q258 618 115 531 L-62 551Z',
    '#344c28 #5e6120 #304620');
  groundArt([96,454,537,728],c=>{
    c.clip(new Path2D('M88 510 L536 461 L530 658 L333 735Z'));
    c.translate(0,130);c.scale(1,.78);
    const g=c.createRadialGradient(321,561,0,321,561,165);
    g.addColorStop(0,'#99942580');g.addColorStop(.5,'#92852458');g.addColorStop(1,'#c7a42500');
    c.fillStyle=g;c.fillRect(140,390,355,340);
  });
  field([-284,508,333,932],
    'M-275 775 Q-158 731 -63 659 Q-4 605 -16 516 Q61 506 110 510 C162 515 302 674 332 734 C192 797 -40 916 -205 916 Q-262 835 -275 775Z',
    '#b6af78 #b4a869 #918447');
  field([-370,510,128,782],
    'M-358 575 Q-333 507 -69 514 C16 493 106 593 122 613 Q-22 675 -112 707 L-291 769 Q-365 678 -358 575Z','#5b7039 #43532a #344423');
  field([412,698,865,1027],
    'M413 930 Q406 868 435 855 C552 825 627 776 703 734 Q763 695 786 706 Q863 688 831 760 C754 821 646 862 526 977 Q503 1004 470 980Z',
    '#b88b48 #c19c55 #a48640');
  field([419,740,1396,1319],
    'M438 986 Q651 1042 836 769 Q889 715 1010 770 Q1224 813 1389 773 Q1148 912 952 1102 Q896 1171 920 1306 L868 1311 C697 1191 513 1133 438 983Z',
    '#4a5c33 #304825 #52672c');
  field([532,408,1125,797],
    'M569 463 Q687 426 859 417 L1049 530 L1081 761 Q956 745 820 697 Q651 665 538 649Z',
    '#394d25 #40502c #253b23');
  field([754,343,1415,798],
    'M800 520 C881 421 917 398 1073 379 L1223 355 Q1267 348 1270 390 C1287 532 1350 645 1403 741 Q1254 781 1057 763 Q1035 761 1018 740 C956 662 889 710 778 557 Q757 523 788 520Z',
    '#ae9e77 #96895e #9f9162',-.32,55,.22);
  field([-285,760,377,1003],
    'M-276 971 Q-59 920 295 779 L373 818 L372 936 Q277 982 -5 996Z',
    '#40582a #526731');
  field([40,826,382,971],
    'M41 939 L316 827 L381 868 L380 955 Q271 956 195 966 Q110 971 41 939Z','#c8b994 #b7a882',.46,8,1.5);
  // The field boundaries turn the plough. They leave a pale uncut margin.
  const moss='#2f3c13',earth='#593f20';
  stubble([-48,-96,215,487],'M-38 -80 L206 -93 Q219 -42 181 142 L124 421 Q119 465 87 471 L-42 482Z',[
    [53,[-60,324,-39,193,4,72,18,-55],[178,144,189,84,206,6,211,-72],earth,.64],
    [34,[-55,366,-14,298,29,72,48,-89],[72,411,130,292,146,168,167,28],moss,.27],
    [18,[-73,488,106,460,113,502,137,277],[-91,435,37,380,62,485,98,217],moss,.43]
  ],1117);
  stubble([-189,508,333,938],'M-183 531 Q-70 527 -16 516 Q61 506 110 510 C162 515 302 674 332 734 C192 797 -40 916 -205 927Z',[
    [23,[-18,516,22,518,64,508,113,516],[-17,566,16,550,95,535,114,551],moss,.77],
    [43,[107,508,168,536,277,650,316,732],[-54,493,66,552,88,569,198,691],moss,.73,2],
    [54,[-134,711,-11,666,66,631,113,620],[-47,908,110,810,228,787,333,730],moss,.76,1],
    [24,[-4,696,40,678,124,642,142,634],[-18,755,46,723,115,689,133,681],moss,.19],
    [8,[-49,891,121,799,232,772,335,714],[-43,919,117,830,243,788,337,737],earth,.38]
  ],1213);
  stubble([409,705,858,948],'M413 930 Q406 868 435 855 C552 825 627 776 703 734 Q763 695 786 706 Q863 688 831 760 C754 821 646 862 526 977 Q503 1004 470 980Z',[
    [27,[409,879,583,825,646,770,747,714,777,696,780,715,781,717],[403,1001,703,827,755,838,824,761,850,735,834,694,801,688],earth,.5],
    [30,[450,904,523,868,753,745,788,714],[492,957,573,902,783,797,831,744],moss,.4],
    [14,[422,867,536,834,708,728,742,718],[426,891,545,853,694,780,770,744],'#8f4618',.56]
  ],977);
  stubble([787,367,1200,745],'M799 522 C881 421 917 398 1073 379 L1198 359 L1200 760 Q1080 790 1018 740 C956 662 889 710 778 557 Q757 523 788 520Z',[
    [36,[850,474,902,387,1039,384,1170,365],[959,533,1003,476,1070,462,1180,461],earth,.41],
    [30,[850,477,905,524,983,620,998,635],[956,412,944,528,1158,535,1181,565],earth,.21],
    [38,[787,564,824,596,908,657,999,682],[894,480,916,526,1052,629,1117,703],moss,.27]
  ],1248);
  wash(30,118,133,109,'#3e32154c');
  wash(140,27,71,119,'#4128122a');
  wash(-13,414,135,156,'#f1da9c3d');
  wash(-15,756,130,120,'#4f431631');
  wash(189,246,60,169,'#eadbbc34');
  wash(1024,235,153,166,'#56382139');
  wash(799,174,180,177,'#d2bea553');
  wash(890,329,124,132,'#75804d62');
  wash(718,218,155,97,'#bcb99566',.53);
  wash(102,860,143,104,'#2f210359');
  wash(631,802,217,42,'#a0541941',-.52);
  wash(428,774,176,113,'#86805a73');
  wash(920,770,240,148,'#0f1b0b5a');
  wash(1033,886,282,175,'#101804a1');
  wash(762,905,302,117,'#12220f8e',-.16);
  wash(554,911,170,94,'#51351155',-.32);
  wash(603,979,205,113,'#28371d53',-.3);
  wash(302,373,166,99,'#8c99541b');
  wash(298,435,152,64,'#19251463');
  wash(466,729,116,56,'#9a92614c');
  wash(261,702,81,44,'#cfb9884f');
  wash(811,624,124,76,'#15221550');
  wash(433,553,78,42,'#b79d1c40');
  wash(321,663,90,79,'#2435143f');
  wash(489,617,81,85,'#253a145c');
  wash(687,796,109,61,'#d1bd7b56');
  wash(563,854,96,42,'#8c481c64');
  wash(712,407,211,84,'#1e2b1885',-.17);
  wash(290,524,180,59,'#bba03851',-.16);
  wash(428,535,112,40,'#b6a52957',-.52);
  wash(391,578,76,29,'#39462384',-.52);
  wash(407,653,80,48,'#b8971b5c',-.54);
  wash(283,607,109,65,'#33430f42',.68);
  wash(279,609,74,72,'#95721869');
  wash(422,864,190,68,'#854d2488',-.43);
  wash(746,766,125,40,'#b65e2d6e',-.47);
  wash(880,569,178,103,'#9b8c5e59');
  wash(792,844,172,138,'#344e28ae');
  wash(528,542,117,87,'#1729137d');
  wash(630,666,165,64,'#202a1a49');
  // A strip of rough pasture between the two hayfields. Specks are stamped
  // into a static tile, independent of zoom and of the changing sunlight.
  groundArt([131,462,524,727],c=>{
    c.clip(new Path2D('M126 507 L518 470 L502 653 L333 727 Q229 584 126 507Z'));
    // Fields fade to rougher soil at their edges. The mottled grass
    // uses the same handmade paper grain at two different scales.
    c.save();c.globalCompositeOperation='overlay';
    c.globalAlpha=.85;c.drawImage(paper[0],115,431,482,311);
    c.globalAlpha=.77;c.drawImage(paper[0],103,430,752,690);
    c.restore();
    const seed=rng(334);
    for(let i=0;i<130;i++){
      const x=141+seed()*345,y=483+seed()*200,rad=seed()*26+4;
      const s=c.createRadialGradient(x,y,0,x,y,rad),col=seed()<.5?'#213516':'#bfaa23';
      s.addColorStop(0,col+'22');s.addColorStop(1,col+'00');
      disc(c,x,y,rad,rad,s);
    }
    for(let i=0;i<15500;i++){
      const x=139+seed()*372,y=463+seed()*253,h=seed()*.98+.17;
      c.fillStyle=seed()<.46?'#343f1558':'#e0c23649';
      c.fillRect(x,y,h,h*.85)
    }
    if(artSeason==='spring')springMeadow(c);
  });
  pool(244,524,25,10,-.24);pool(464,631,26,10,-.36);pool(578,113,55,14,-.09);

  // Four rideable approaches continue out of the painting. The road graph
  // owns their centrelines. Inside the yards the verges flare independently,
  // curving back past the barns to form the dirt aprons at the crossings.
  for(const [i,j,d,w,inside] of [
    [-1,0,0,4.7,p=>p.x<pt(4,0).x],
    [0,0,0,3.68,p=>p.x>pt(1070,0).x],
    [0,-1,1,3.85,p=>p.y<pt(0,-6).y],
    [0,0,1,2.94,p=>p.y>pt(0,904).y]
  ])track(sc,edge(i,j,d).p.filter(inside),w,true);
  lane(2.6,[[-119,508],[-115,545],[-90,560],[-45,566]]);
  lane(1.9,[[-112,548],[-143,574],[-199,595],[-240,597]]);
  if(!local)lane(1.35,[[-18,894],[-107,918],[-200,930],[-266,944],[-296,930],[-328,810],[-376,661],[-358,575],[-337,519]]);
  groundArt([-27,-85,1196,944],c=>{
    const daub=(p,color)=>paint(c,new Path2D(p),color);
    const stroke=(p,col,n)=>ink(c,new Path2D(p),col,n);
    const road=c.createLinearGradient(0,450,950,391);
    road.addColorStop(0,'#cda77e');road.addColorStop(.5,'#bb9566');road.addColorStop(1,'#cba677');
    daub('M-20 490 Q43 487 112 473 Q131 468 136 449 L179 246 Q210 91 216 -14 Q220 -50 216 -77 L242 -78 Q247 -41 251 -14 Q219 140 195 255 L154 438 Q149 470 177 470 L318 461 L474 449 L676 428 Q810 409 1096 359 L1138 352 L1142 366 Q816 426 679 441 L567 454 Q489 467 324 476 L-20 511Z',road);
    // Field tracks beside the forest and the northern byre.
    daub('M218 146 L230 139 C324 145 418 126 450 129 Q497 133 535 186 L558 200 Q573 210 598 235 L641 258 L717 333 L636 340 L579 309 Q563 304 532 322 L426 378 L386 402 C354 425 339 456 356 462 L318 466 Q346 425 385 399 L420 369 L520 314 C596 286 512 143 450 136 C413 134 314 151 218 146Z','#c0a881');
    stroke('M530 181 Q530 154 541 156 Q640 142 688 118 Q753 95 944 107 Q1124 121 1192 8','#b89966',5.4);
    // Two tracks converge below the southern farm. A broad turning space
    // wraps the granary. A narrow spur follows the lower field boundary.
    daub('M524 460 L599 446 Q581 455 579 460 C572 490 602 498 676 476 L759 444 L806 455 L800 465 Q768 457 731 466 Q596 495 610 524 C621 574 570 587 548 641 Q545 654 561 652 C604 649 657 663 696 669 C755 679 754 712 831 694 L908 675 L916 693 L844 705 Q797 720 742 705 Q703 681 659 680 C592 673 534 651 454 696 Q416 713 414 755 Q412 770 424 771 Q461 767 463 780 Q459 786 421 793 Q408 799 409 845 L415 933 L396 934 L393 842 L393 771 Q395 741 365 732 L346 739 L318 750 L-22 898 L-22 892 L316 744 L414 698 Q493 661 524 635 Q552 612 501 592 L509 582 Q558 608 578 578 C627 509 593 500 539 478Z','#caa877');
    daub('M536 472 Q543 459 574 454 C567 485 607 500 690 470 L730 460 L693 479 Q595 504 612 543 L601 568 Q618 506 567 484Z','#d7bc99');
    daub('M781 698 Q824 692 910 667 L919 675 L905 687 L843 702 L807 706Z','#8e8165');
    // Speckled road surface and a broken burnt-sienna line at each rut.
    const seed=rng(2109);
    for(let i=0;i<3900;i++){
      const x=seed()*1080,y=497-.062*x-.000054*x*x;
      c.fillStyle=seed()>.4?'#78390e38':'#ffe9b230';
      c.fillRect(x,y+(seed()-.5)*15,.4+seed()*1.45,.6+seed()*.72);
    }
    c.save();c.clip(new Path2D('M0 489 L332 459 L679 426 L1080 358 L1080 374 L566 462 L309 477 L0 509Z M395 733 L461 765 L462 791 L413 813 L408 898 L392 898Z'));
    c.globalCompositeOperation='overlay';c.globalAlpha=.7;
    c.drawImage(paper[0],0,265,1111,738);
    c.restore();
    c.setLineDash([53,1,12,.5,90,.6,7,4,33,.4]);
    const sienna='#8b4417c4',olive='#3e3117ee';
    stroke('M-15 506 L243 485 L498 460 M566 453 Q895 407 1136 362',sienna,1.4);
    stroke('M-9 493 L110 481 Q128 477 132 455 L175 252 Q210 75 218 -30 M-19 489 L68 483',olive,1.25);
    stroke('M160 398 Q201 184 237 -47 M153 438 Q142 486 194 477 L318 468 L329 451 M344 461 L468 449 L676 428 C830 409 964 373 1134 354',sienna,1);
    stroke('M224 145 C282 151 412 130 451 134 C518 141 620 280 551 310 L455 364 L401 394 Q347 430 325 465',olive,1.05);
    stroke('M425 133 Q516 116 575 254 M392 401 Q464 356 547 321',sienna,.86);
    stroke('M399 392 L468 354 L539 319 M541 321 L630 372 L719 422 M402 396 L486 445 M158 424 L179 321 M498 449 L573 439 M637 431 L750 417 M766 408 L1006 368','#362916ad',1.16);
    stroke('M542 477 Q615 503 602 541 Q600 563 581 582 M578 459 Q574 490 621 488 M513 598 Q548 610 523 632 L452 683',olive,1.25);
    stroke('M401 911 L400 841 Q407 785 391 759 M373 730 Q434 683 500 673 Q546 654 649 673 L716 687 M413 775 Q404 731 430 705 M413 861 Q404 784 431 790 M594 574 C559 609 518 665 592 657',sienna,1.03);
    c.setLineDash([4,11,7,2,3,5,12,1]);
    stroke('M-2 489 L70 482 M154 445 L220 123 M225 136 L245 -7 M542 479 L613 510 M540 604 L490 580 M711 674 L823 701 M395 850 L405 907','#68391462',.8);
  },sc.detail);

  hedge([[181,459],[169,446],[189,326],[205,278]]);
  hedge([[181,459],[214,457],[246,455],[276,456],[315,456]]);
  hedge([[355,445],[358,453],[395,450],[438,448],[470,445]]);
  hedge([[225,360],[253,370]]);hedge([[269,377],[280,381]]);hedge([[295,389],[316,397]]);

  // Forest follows an uneven bank, leaving a glimpse of water at its foot.
  const treeLine=[[248,97],[320,117],[430,102],[526,141],[563,107],[640,114],
    [717,70],[807,70],[901,103],[976,101],[1072,91],[1250,-63],[1360,-177]];
  for(let k=0;k<treeLine.length-1;k++){
    const [x0,y0]=treeLine[k],[x1,y1]=treeLine[k+1];
    for(let x=x0+11;x<x1;x+=19+r()*9){
      const base=mix(y0,y1,(x-x0)/(x1-x0));
      for(let y=base-r()*13;y>-125-r()*65;y-=17+r()*9){
        if(x<267+(102-y)*.09)continue;
        grow(x+r()*14-7,y,7.1+r()*4.6,true);
      }
    }
  }
  for(let [x,y,h] of [[528,148,9.8],[573,138,9],[634,118,8.5],[666,102,8.5],[721,77,7]])grow(x,y,h,true);
  for(const [x,y,h] of [[201,302,3.1],[232,306,5.2],[274,324,5.6],
    [209,339,6],[203,360,6.1],[201,381,6.1],[197,401,6.1],[194,423,6.1],[190,448,6.3]])grow(x,y,h,false,0);
  for(const [x,y,h] of [[224,335,4.8],[235,341,5.2],[225,359,5.5],[226,384,4.9],[224,399,5.2],
    [219,422,5.5],[219,447,5.1],[243,445,4.3],[260,449,4.7],[286,452,4.2],[263,420,4.1],
    [250,404,3.9],[265,422,3.5],[297,427,3.1],[248,379,3.3],[240,366,3.6],[250,346,3.9]])grow(x,y,h,false,4);
    for(let [x,y,h,f] of [[311,351,3.7],[347,410,5.4],
     [386,426,6.5,1],[403,435,4.3],[507,501,7.7],[528,506,7.9],[522,526,7.5,1],
     [617,551,10,1],[629,587,10.6,1],[644,547,10.5,1],[677,509,6.7,1],[696,504,6.1,1],
     [711,514,9.4],[726,513,9.7],[743,512,9.8],[762,504,9.2],[780,498,8.4],[782,684,8.4],[812,676,9.1],
     [841,671,9.2],[855,672,7.6],[787,698,8.2],[806,690,8],[831,691,8.8]])grow(x,y,h,!!f);

  // Keep the first field's graphite wheel marks and darker tree margins.
  for(const route of sc.lanes){
    if(!route.main)continue;
    sc.detail.push({bounds:route.bounds,draw(c){
      c.save();c.setLineDash([4.9,.22,3.4,.15,.95,.42]);
      for(let side of route.sticks)ink(c,side,'#9d542d72',.16);
      c.restore();
    }});
  }
  for(let i=0;i<24;i++)grow(273+i*34+r()*27,62+r()*33,8.5+r()*2.7,true);
  placeHomesteads(sc,pt);

  if(!local){
    // Further out, each drive meets a yard, backed by a small planted field
    // and an orchard. Keep these additions after the painting's seeded detail.
    field([798,-707,1823,-95],
      'M811 -320 Q963 -501 1063 -696 Q1188 -702 1328 -701 C1450 -588 1697 -493 1819 -300 Q1570 -165 1337 -114 Q1208 -369 811 -320Z',
      '#a78f55 #b6a363 #a69254',.69,-117,1.18);
    field([-38,970,774,1538],
      'M-28 1004 Q123 1005 265 977 Q376 952 397 998 Q445 1102 548 1153 L769 1341 Q496 1423 301 1517 C194 1355 173 1101 -28 1004Z',
      '#737f3c #939441 #626b34',-.48,51,.72);
    field([1275,-202,1817,302],
      'M1290 262 Q1327 168 1303 12 Q1296 0 1364 -27 L1590 -119 Q1643 -143 1707 -180 Q1741 -135 1800 88 Q1811 117 1774 133 L1337 286 Q1273 311 1290 262Z',
      '#3e5426 #556a34 #354423');
    field([1370,-121,1595,55],
      'M1370 -9 L1578 -104 L1594 -53 L1399 46Z','#a89468 #c29e6e',-.42,-5);
    field([1599,-194,1745,4],
      'M1604 -119 L1705 -176 L1741 -76 L1640 -24Z','#957e60 #b69a78',-.46,4,.7);
  }
  wash(1521,122,175,111,'#768044b0',-.34);
  wash(-269,583,119,102,'#88963473');
  wash(692,1138,249,98,'#859f3582',.54);
  wash(990,912,234,128,'#a4923663',-.39);
  wash(1080,-340,364,177,'#32351d69');
  wash(-620,197,139,315,'#ffe1a326',-.36);
  wash(1700,490,311,97,'#6f561f41',-.19);
  wash(-380,1224,161,226,'#f7c56833');
  if(!local){
    pool(964,1024,66,23,-.47);
    lane(2.33,[[1573,234],[1577,206],[1589,177],[1584,130],[1543,103],[1473,106]]);
    lane(1.68,[[1585,146],[1601,110],[1642,87],[1690,67]]);
    hedge([[-361,651],[-348,707],[-300,762],[-123,701],[-82,683]]);
    hedge([[-349,574],[-321,548],[-181,530],[-154,533]]);
    hedge([[1327,293],[1438,259],[1542,223],[1554,216]]);
    hedge([[1600,201],[1608,206],[1788,151],[1805,115]]);
    hedge([[940,1194],[942,1155],[981,1107],[1116,977],[1196,910]]);
  }
  // Follow the lower grain field past the end of the print.
  stubble([413,708,853,1012],'M415 922 L786 710 Q863 688 831 760 C754 821 646 862 526 977 Q503 1004 470 980Z',[
    [25,[419,885,589,824,702,779,790,714],[497,991,633,865,689,841,834,758],earth,.46]
  ],6709);
  // A short turn at the far headland keeps the straw running past the rim.
  stubble([-373,-311,196,497],'M-138 -281 Q-51 -297 1 -309 C94 -229 187 -141 191 -65 L103 434 Q73 481 -182 486 L-367 477 Q-329 188 -138 -281Z',[
    [65,[-363,445,-348,147,-253,36,-146,-289],[-82,405,-14,167,-23,148,135,-157],earth,.58],
    [17,[-371,470,-238,502,-68,475,32,469],[-350,415,-183,451,-167,406,36,419],moss,.43,1]
  ],9876);
  stubble([-287,624,198,926],'M-281 776 L97 628 L196 762 Q-77 910 -203 914Z',[
    [48,[-289,784,-191,759,-97,694,68,627],[-202,918,-88,890,72,824,186,767],moss,.67],
    [13,[-293,768,-249,852,-236,880,-210,921],[-220,746,-185,814,-176,858,-157,906],earth,.34]
  ],4210);
  stubble([936,350,1414,773],'M936 414 L1240 358 Q1263 361 1269 406 Q1291 590 1398 736 Q1211 782 1077 760Z',[
    [58,[1038,409,1117,389,1211,372,1253,368],[1051,747,1123,758,1257,764,1384,736],earth,.4],
    [18,[1265,390,1286,507,1306,586,1381,722],[1172,389,1212,545,1223,557,1308,731],moss,.37,1]
  ],4396);

  if(local)return hybridHome=sc;
  wash(-340,380,38,67,'#374821be',.26);
  pool(-344,371,30,13,-.91);

  // Break up the north edge of the pines. The high ground follows the
  // bay in the wheat above it, with a narrow tongue facing the east lane.
  for(let x=282;x<1342;x+=17+r()*11){
    const edge=-145-156*Math.exp(-(((x-983)/288)**2))+17*sin(x*.034)+r()*25;
    const base=x<1200?-128:-128-(x-1200)*.27;
    for(let y=edge;y<base;y+=16+r()*10)grow(x+15*r(),y,6.4+r()*5,true);
  }
  // Broken lines of saplings follow banks and ditches rather than sitting
  // at regular intervals in the middle of ploughed ground.
  function belt(a,b,width,height,firs=.18){
    const length=dist(pt(...a),pt(...b)),count=Math.ceil(length/4);
    for(let i=0;i<count;i++){
      const t=(i+r()*.56)/count;
      if(r()<.15)continue;
      const depth=width*(.4+sin(t*PI)*.6);
      for(let j=0;j<1+depth/30;j++){
        grow(mix(a[0],b[0],t)+(r()-.5)*depth,mix(a[1],b[1],t)+(r()-.5)*depth*.65,
          height*(.58+r()*.58),r()<firs);
      }
    }
  }
  belt([-342,278],[-274,57],35,8.8,.56);
  belt([-379,438],[-369,337],21,7);
  belt([-345,555],[-191,538],8,6.1,.05);
  belt([-145,637],[-92,604],13,7,.04);
  belt([-535,1094],[-388,999],60,9.3,.76);
  belt([-391,999],[-302,951],27,6);
  belt([201,1367],[295,1503],42,8.6,.42);
  belt([774,-262],[911,-474],33,8.7,.73);
  belt([352,-136],[534,-164],25,8.2,.72);
  belt([1283,203],[1304,79],24,8.3,.46);
  belt([1737,-64],[1785,72],15,7.5,.05);
  belt([1333,604],[1434,772],36,9,.54);
  belt([1512,783],[1662,784],30,7.5,.07);
  belt([1128,973],[1280,859],66,9.4,.63);
  belt([833,1187],[872,1101],16,7);
  for(let i=0;i<5;i++)for(let j=0;j<3;j++){
    if(i+j>5||r()<.07)continue;
    grow(-315+i*32+j*14+r()*6,664-i*5+j*31+r()*6,4.35+r(),false,0);
  }
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    if(i+j>5||r()<.09)continue;
    grow(1622+36*i+8*j,108-i*14+27*j,4.5+r()*1.8,false,0);
  }
  homeCounty=sc;
  return sc;
}
