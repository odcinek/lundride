/* The clock is local to a ride. All colour, shadows, wildlife and lamps sample
   that same time, so a photograph, a saved ride and a paused view agree. */
function solarTime(hour) {
  return ((hour % 24) + 24) % 24;
}
function clockFace(hour) {
  const minutes = Math.floor(solarTime(hour) * 60 + 1e-6) % 1440;
  return String(Math.floor(minutes / 60)).padStart(2,'0') + ':' +
    String(minutes % 60).padStart(2,'0');
}
function progress(a, b, n) {
  const f = clamp((n-a)/(b-a), 0, 1);
  return f*f*(3-2*f);
}

// Direct light attenuates each channel. The second colour adds scattered
// light in the shadows so forest trails remain distinct in the blue hours.
const skies = [
  // hour   reflected light     ambient light
  [0,       [ 54, 91,147],     [ 4,10,27]],
  [3.5,     [ 54, 91,147],     [ 4,10,27]],
  [4.6,     [ 76,112,164],     [13,15,39]],
  [5.4,     [136,142,189],     [38,27,53]],
  [6.2,     [219,182,192],     [56,32,40]],
  [7.6,     [252,228,209],     [22,17,20]],
  [9.5,     [253,255,255],     [ 1, 3, 5]],
  [12.0,    [255,255,255],     [ 0, 0, 0]],
  [16.0,    [255,255,255],     [ 0, 0, 0]],
  [17.0,    [255,233,203],     [14, 5, 3]],
  [18.0,    [255,211,153],     [29,15, 8]],
  [18.82,   [205,126,145],     [46,10,26]],
  [19.37,   [149,122,173],     [29,15,40]],
  [19.92,   [ 94,129,192],     [11,18,47]],
  [21.25,   [ 54, 91,147],     [ 4,10,27]],
  [24,      [ 54, 91,147],     [ 4,10,27]]
];
function lightAt(time) {
  const hour = solarTime(time);
  const index = skies.findIndex(row => row[0] > hour);
  const a = skies[index-1], b = skies[index];
  const f = (hour-a[0])/(b[0]-a[0]);
  function color(channel) {
    const value = a[channel].map((x,i) => mix(x,b[channel][i],f).toFixed(2));
    return 'rgb(' + value.join(',') + ')';
  }
  // Cast length is capped near the horizon. Fade out solar shadows before
  // introducing the dimmer, more stationary moon shadows from the east.
  const sun = progress(5.4,6.8,hour)*(1-progress(18,19.45,hour));
  const moon = 1-progress(4,5.4,hour)+progress(19.45,21,hour);
  const lamp = 1-progress(4.95,6.42,hour)+progress(18.18,19.60,hour);
  const night = 1-progress(4.6,6.1,hour)+progress(18.6,20.55,hour);
  const bearing = clamp((hour-12.25)/6.6,-1,1);
  const wallX = bearing*(1.13+1.61*bearing*bearing);
  const dx = moon > 0 ? -1.13 : wallX + .23*sin(bearing*PI);
  const wallY = .30+.23*bearing*bearing;
  // A low raking light across the lane. Keep diffuse skylight high on walls.
  const dy = moon > 0 ? .38 : wallY - .33*progress(.08,.54,bearing)*(1-progress(.59,.97,bearing));
  // Normal direction, independent of shadow length, for the lit walls.
  const fx=moon>0?dx:wallX,fy=moon>0?dy:wallY;
  const length = Math.hypot(fx,fy/K);
  const brightness = sun+.65*moon;
  const gold = progress(16.5,17.97,hour)*(1-progress(18.04,18.94,hour));
  const face = {dx:fx*1.18*brightness/length,dy:fy*1.18*brightness/length};
  const strength = .38*moon+sun*(.86+.14*abs(bearing));
  return {hour, lamp, night, gold, dx, dy, strength, face, sun, moon,
    filter:color(1), ambient:color(2)};
}
function tone(c, w, h, light) {
  c.save();
  c.setTransform(1,0,0,1,0,0);
  if (light.wet || (light.solar??light.hour) < 12 || (light.solar??light.hour) > 16) {
    c.globalCompositeOperation='multiply';
    c.fillStyle=light.filter;
    c.fillRect(0,0,w,h);
    c.globalCompositeOperation='screen';
    c.fillStyle=light.ambient;
    c.fillRect(0,0,w,h);
    // A warmer highlight on the sunlit surfaces while retaining green and
    // cool earth in the shadows beneath the trees.
    if(light.gold>0){
      c.globalCompositeOperation='soft-light';
      c.globalAlpha=.46*light.gold;c.fillStyle='#ffc05c';
      c.fillRect(0,0,w,h);
    }
  }
  c.restore();
}

// A transparent glaze wraps the outer corners. Keep it fixed to the picture
// frame while the paper, shadows and furrows travel with the ground.
function lensFalloff(u,v){
 return .31*Math.pow(Math.hypot(u,v)/1.28,3.8)+.075*v*v*v*v+.025*u*u;
}
let glaze;
function edgeShade(c,w,h){
 if(!glaze){
  glaze=surface(384,320);
  const g=glaze.getContext('2d'),img=g.createImageData(384,320);
  for(let y=0,k=0;y<320;y++)for(let x=0;x<384;x++,k+=4){
   const u=(x-191.5)/192,v=(y-146)/160;
   const fall=Math.min(.56,lensFalloff(u,v));
   img.data[k]=8;img.data[k+1]=12;img.data[k+2]=5;img.data[k+3]=255*fall;
  }
  g.putImageData(img,0,0);
 }
 c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(glaze,0,0,w,h);c.restore()
}
