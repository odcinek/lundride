/* Local coordinates are metres forward, right and up, centered between the tyres.
   Pass an unprojected, uniformly scaled context. Wheel and leg rotations share a crank. */
function drawRider(ctx, angle, phase, lean = 0, pedaling = true, speed = 0, light = {}, flush) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const {lamp = 0, dx = 1.18, dy = .31, strength = 1} = light;
  const bank = Math.max(-1, Math.min(1, lean)) * .225;
  const cb = Math.cos(bank), sb = Math.sin(bank);
  const tau = Math.PI * 2, near = c >= 0 ? 1 : -1;
  const motion = Math.min(1, Math.abs(speed) / 1.15);
  const pedal = pedaling ? 1 : 0;
  const rocking = pedal * Math.sin(phase) * .027;
  const lift = pedal * Math.cos(phase * 2) * .014;
  const cosP = Math.cos(phase), sinP = Math.sin(phase);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  function point(f, r, z) {
    const right = cb * r + sb * z, h = cb * z - sb * r;
    const x = c * f - s * right, y = .62 * (s * f + c * right);
    return {x, y: y - .8 * h, sx:x + h * dx, sy:y + h * dy};
  }
  function trace(pts, shade = false) {
    const x = shade ? 'sx' : 'x', y = shade ? 'sy' : 'y';
    ctx.moveTo(pts[0][x],pts[0][y]);
    for (let i=1; i<pts.length; ++i) ctx.lineTo(pts[i][x],pts[i][y]);
  }
  function line(pts, w, color, shade = false) {
    ctx.beginPath(); trace(pts, shade); ctx.lineWidth=w; ctx.strokeStyle=color; ctx.stroke();
  }
  function oval(q, rx, ry, color, ox=0, oy=0) {
    ctx.beginPath(); ctx.ellipse(q.x+ox,q.y+oy,rx,ry,0,0,tau);
    ctx.fillStyle=color; ctx.fill();
  }
  const dark = '#13202a', blue = '#254455', metal = '#d4c39e', leather = '#94542b';
  const sun = '#fc693b', red = '#e03920', shade = '#962722', skin = '#d99864';
  const front = point(.585,0,.36), back = point(-.585,0,.36);
  const crank = point(-.047,0,.351), stem = point(.388,0,1.005);
  const seat = point(-.23,0,.973), bar = point(.38,0,1.163);
  const waist = point(-.202,rocking,.999+lift);
  const shoulder = point(.079,rocking*1.15,1.486+lift);
  const head = point(.225,rocking*1.1,1.744+lift);
  const rim = (axle, r, begin, end, num) => {
    const p=[];
    for (let j=0; j<=num; ++j) {
      const t = begin + (end-begin)*j/num;
      p.push(point(axle+r*Math.cos(t),0,.36+r*Math.sin(t)));
    }
    return p;
  };
  const wheels = [-.585,.585].map(axle => ({
    axle,
    tire:rim(axle,.337,0,tau,32),
    inner:rim(axle,.29,0,tau,32),
    hub:axle<0 ? back : front
  }));

  // Two rotating pedals, with each knee solved from its hip and ankle.
  function joints(side) {
    const grounded = !pedaling && side === 1 ? (1-motion)**2 : 0;
    const f = -.047+side*.182*cosP;
    const z = .351-side*.182*sinP;
    const ax = (f-.071)*(1-grounded) - .101*grounded;
    const az = z+.09-(z+.09-.094)*grounded;
    const hip = point(-.201,side*.101+rocking,1.034+lift);
    const foot = point(ax,side*(.154+grounded*.153),az);
    const dx = ax+.201, dz = az-1.034-lift;
    const d = Math.hypot(dx,dz);
    const bend = Math.sqrt(Math.max(.001, .431**2-d*d*.25))/d;
    const knee = point(-.201+dx*.5-bend*dz,side*.169,1.034+lift+dz*.5+bend*dx);
    const toe = point(ax+.184,side*(.154+grounded*.153),az-.035);
    const upper = point(.082,side*.204+rocking,1.485+lift);
    const elbow = point(.159,side*.27+rocking,1.229+lift);
    const grip = point(.304-side*.025*bank,side*.267,1.168);
    return {hip,knee,foot,toe,upper,elbow,grip,pin:point(f,side*.123,z)};
  }
  const l = joints(-near), r = joints(near);

  // Project the pool onto the road before drawing the spokes. Off-centre
  // gradient origins taper the light towards the wheel without hard edges.
  function beam() {
    ctx.save();
    ctx.globalAlpha *= lamp;
    ctx.globalCompositeOperation = 'lighter';
    ctx.scale(1,.62);
    ctx.rotate(angle);
    ctx.translate(.65, sb);
    function pool(length, width, color) {
      ctx.save();
      ctx.scale(length/2, width);
      const g = ctx.createRadialGradient(.58,0,.09,1,0,1);
      g.addColorStop(0, color+'60');
      g.addColorStop(.36, color+'49');
      g.addColorStop(.65, color+'1d');
      g.addColorStop(1, color+'00');
      ctx.fillStyle = g;
      ctx.fillRect(0,-1,2,2);
      ctx.restore();
    }
    pool(10.75,1.94,'#ce8736');
    pool(7.8,1.15,'#ffca69');
    ctx.restore();
  }
  function marker(q, radius, glow, lens) {
    ctx.save();
    ctx.globalAlpha *= lamp;
    const g = ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,radius);
    g.addColorStop(0, glow+'e6');
    g.addColorStop(.32, glow+'55');
    g.addColorStop(1, glow+'00');
    oval(q,radius,radius,g);
    oval(q,.1,.09,lens);
    ctx.restore();
  }
  if (lamp > 0) { beam(); flush?.('lighter'); }

  // Cast the moving silhouette onto the lane, keeping all the spokes transparent.
  ctx.save();
  ctx.globalAlpha *= .33 * strength;
  ctx.strokeStyle='#242317';
  ctx.beginPath();
  for (const w of wheels) trace(w.tire, true);
  trace([back,seat,crank,front,stem,bar],true);
  trace([back,crank,stem,seat],true);
  ctx.lineWidth=.064; ctx.stroke();
  ctx.beginPath();
  for (const j of [l,r]) {
    trace([j.hip,j.knee,j.foot,j.toe],true);
    trace([shoulder,j.elbow,j.grip],true);
  }
  trace([shoulder,head],true);
  ctx.lineWidth=.125; ctx.stroke();
  line([waist,shoulder],.372,'#242317',true);
  line([head,point(.277,rocking,1.729+lift)],.294,'#242317',true);
  ctx.restore();
  for (const w of wheels) oval(point(w.axle,0,0),.105,.035,'rgba(35,25,10,.43)');

  function wheel(w) {
    const a=w.axle, hub=w.hub;
    if (Math.abs(c)>.16) {
      for(let i=0;i<4;i++){
        const t=phase*2+i*Math.PI/4;
        const dx=.29*Math.cos(t), dh=.29*Math.sin(t);
        line([point(a+dx,0,.36+dh),point(a-dx,0,.36-dh)],.017,'rgba(64,61,53,.52)');
      }
    }
    line(w.tire,.078,dark);
    line(w.inner,.022,metal);
    line(rim(a,.399,a<0?.34:1.03,a<0?3.04:2.96,15),.039,blue);
    oval(hub,.054,.049,dark);
  }
  function leg(j,bright) {
    line([crank,j.pin],.045,metal);
    line([j.hip,j.knee],.17,dark);
    line([j.hip,j.knee],.134,bright?'#324757':'#253742');
    line([j.knee,j.foot],.115,dark);
    line([j.knee,j.foot],.073,bright?'#2c4152':'#243544');
    line([j.foot,j.toe],.096,'#30241f');
    line([j.foot,j.toe],.064,'#a65e34');
  }
  function jacket() {
    // Small tailored coat, darker hem and folded hood.
    line([waist,shoulder],.426,shade);
    line([waist,shoulder],.355,red);
    const collar=point(.084,rocking,1.54+lift);
    line([point(-.189,rocking+.035,1.066),collar],.287,'#f34b26');
    line([point(-.18,rocking-.071,1.123),point(.047,rocking-.073,1.53+lift)],.116,sun);
    if (s < -.2) {
      line([point(-.318,rocking-.128,1.097+lift),point(-.318,rocking+.128,1.097+lift)],.04,'#ffb952');
    }
    oval(shoulder,.199,.155,red,-.018,-.015);
    line([point(.002,-.119+rocking,1.54+lift),point(.003,.119+rocking,1.54+lift)],.097,shade);
    line([point(-.027,-.116+rocking,1.537+lift),point(-.027,.116+rocking,1.537+lift)],.065,sun);
  }
  function arm(j,highlight) {
    line([j.upper,j.elbow,j.grip],.146,shade);
    line([j.upper,j.elbow],.114,highlight?sun:red);
    line([j.elbow,j.grip],.093,highlight?'#f14b21':'#c3361f');
    oval(j.grip,.061,.058,dark);
  }
  function helmet() {
    const face = point(.307,rocking,1.636+lift);
    if (s > -.1) line([point(.17,rocking,1.56+lift),face],.115,'#693929');
    oval(face,.128,.134,'#583525');
    if(s>-.66) {
      const cheek=point(.337,rocking+.031*near,1.642+lift);
      oval(cheek,.093,.093,skin);
      oval(point(.421,rocking,1.659+lift),.042,.038,'#efb17e');
    }
    oval(head,.189,.172,'#50362b',.012,.02);
    oval(head,.184,.166,'#c5ad7f');
    const bill = point(.382,rocking,1.744+lift);
    line([head,bill],.124,'#e7cd99');
    oval(head,.174,.142,'#fff1c7',-.014,-.031);
    oval(head,.109,.093,'#fff9e4',-.049,-.058);
    for (let side of [-1,1]) {
      line([point(.175,rocking+side*.057,1.844+lift),point(.27,rocking+side*.057,1.859+lift)],.021,'#ad926c');
    }
  }
  function frame() {
    line([back,seat,stem,crank,back],.072,dark);
    line([back,seat,stem,crank,back],.036,blue);
    line([front,stem,bar],.072,dark);
    line([seat,crank],.066,blue);
    line([point(-.337,0,.968),point(-.148,0,.984)],.086,'#65331a');
    line([l.grip,bar,r.grip],.049,dark);
    oval(crank,.1,.085,dark);
    oval(crank,.063,.051,'#c3a679');
    // Waxed canvas roll strapped to the rear carrier.
    line([point(-.808,0,.794),point(-.356,0,.794)],.051,dark);
    line([point(-.625,-.132,.869),point(-.625,.132,.869)],.197,'#693d24');
    line([point(-.625,-.132,.896),point(-.625,.132,.896)],.152,leather);
    line([point(-.63,-.126,.947),point(-.63,.126,.947)],.069,'#df934f');
    for(const v of [-.091,.091]) {
      line([point(-.687,v,.937),point(-.586,v,.961)],.038,'#5e4128');
    }
    oval(point(-.808,0,.77),.049,.04,'#f34922');
    if (lamp > 0) {
      marker(point(-.814,0,.77),.42,'#ff3616','#ff8560');
      marker(point(.467,0,1.133),.74,'#ffbd56','#fffee4');
    }
  }
  const a = s>=0?0:1, b=1-a;
  wheel(wheels[a]);
  leg(l,false);
  wheel(wheels[b]);
  frame();
  leg(r,true);
  arm(l,false);
  jacket();
  arm(r,true);
  helmet();
  ctx.restore();
}
