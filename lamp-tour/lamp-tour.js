/*
  lamp-tour.js: product tour hints lit by a real light bulb that swings from one element to the next.
  No dependencies, no image files. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    import { lampTour } from './lamp-tour.js'

    const tour = lampTour([
      { el: '#search', title: 'Find anything', text: 'Type a name, a city or a date.' },
      { el: '#invite', title: 'Bring friends', text: 'They can edit it with you.' }
    ], {
      next: 'Next', done: 'Got it',     // button labels
      root: document.body,              // or any positioned element
      onEnd: finished => {}             // true: walked to the end, false: closed early
    })
    tour.next()   tour.stop()

  Pull the chain, press Esc, or go through the last step to end it. Arrow keys work too.
*/
const G = 35650, STEP = 1 / 240, LINKS = 13, GAP = 12.4, PULL = 83, BALLS = LINKS + 8, BOXES = 32
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2

// How much light every point of the page gets. This layer is multiplied with your page.
const LIGHT = `#version 300 es
  precision highp float;
  uniform vec2 size; uniform vec3 lamp; uniform float glow, day, reach, dpr; uniform int count;
  uniform vec4 rect[${BOXES}]; uniform vec2 rise[${BOXES}]; uniform vec3 pull; uniform vec4 cord;
  out vec4 color;
  float box(vec2 p, vec4 r, float round) { vec2 d = abs(p - r.xy) - r.zw + round; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - round; }
  float hash(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
  void main() {
    vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
    // which plate is this point lying on?
    float mine = 0.;
    for (int i = 0; i < count; i++) if (rise[i].x > mine && box(p, rect[i], rise[i].y) < 0.) mine = rise[i].x;
    // everything taller than it throws a shadow away from the bulb
    float shade = 1., sky = 1.; vec2 to = lamp.xy - p; float d = length(to), H = lamp.z;
    for (int i = 0; i < count; i++) {
      float h = rise[i].x - mine;
      if (h <= .5) continue;
      float s = h / H, soft = 2. + 46. * s;
      shade *= 1. - .86 * smoothstep(soft, -soft, box(p + to * s, rect[i], rise[i].y + soft * .5));
      sky *= 1. - .35 * smoothstep(h * 1.3, -h * .6, box(p - vec2(0, h * .3), rect[i], rise[i].y));
    }
    // the chain and its pull
    vec2 q = p + to * .30, v = cord.zw - cord.xy; float k = clamp(dot(q - cord.xy, v) / max(1., dot(v, v)), 0., 1.);
    shade *= 1. - .42 * smoothstep(5., 0., length(q - cord.xy - v * k));
    shade *= 1. - .62 * smoothstep(pull.z + 7., pull.z - 6., length((q - pull.xy) * vec2(1., .8)));
    float fall = pow(1. + (d * d) / (reach * reach), -1.75);
    // rings that the bulb's glass throws on the wall
    float ring = .07 * exp(-pow((d - reach * .72) / 16., 2.)) + .05 * exp(-pow((d - reach * .86) / 34., 2.));
    vec3 warm = vec3(1.42, 1.17, .82) * fall * shade * (1. + ring) + vec3(.09, .055, .028) * glow;
    vec3 on = pow(vec3(glow), vec3(.75, 1.15, 1.7));
    vec3 night = vec3(.105, .125, .19) * sky;
    vec3 c = night * (1. - .52 * glow) + warm * on;
    c = 1. - exp(-c * 1.75);
    c = c / (1. - exp(-1.75 * 1.45)) ;
    c = mix(c, vec3(1), day);
    color = vec4(clamp(c + (hash(gl_FragCoord.xy) - .5) / 200., 0., 1.), 1);
  }`

// The lamp itself: fabric cable, brass, glass, tungsten and the chain
const LAMP = `#version 300 es
precision highp float;
#define BALLS ${BALLS}
uniform vec2 resolution, joint, chainBounds;
uniform float angle, tilt, heat, cableSlope, scale, room;
uniform vec3 uCable;
uniform int count;
uniform vec2 beads[BALLS];
out vec4 color;

const vec3 gold = vec3(1., .62, .24);
const vec3 sky = vec3(.73, .87, 1.);
float px, light;
float sat(float x) { return clamp(x, 0., 1.); }
float sq(float x) { return x*x; }
float bell(float x) { return exp(-x*x); }
float spot(vec2 p, vec2 size) { vec2 u = p/size; return exp(-dot(u,u)); }
float mask(float d) { return 1.-smoothstep(-.65*px, .65*px, d); }
float line(float d, float w) { return sat((w-abs(d))/px + .5) * min(1., 2.*w/px); }
mat2 local(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
float hash(vec2 p) {
  vec3 v = fract(p.xyx * vec3(.1031,.1030,.0973));
  v += dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y)-.5;
}
float wire(vec2 p, vec2 a, vec2 b) {
  vec2 v = b-a;
  return length(p-a-v*sat(dot(p-a,v)/max(1e-6,dot(v,v))));
}
vec2 lampAt(vec2 p) {                                  // from lamp space back to the wall
  p.y -= 137.;
  return joint + vec2(cos(angle)*p.x+sin(angle)*p.y,cos(angle)*p.y-sin(angle)*p.x);
}
float box(vec2 p, vec2 size, float r) {
  vec2 v = abs(p)-size+r;
  return length(max(v,0.))+min(max(v.x,v.y),0.)-r;
}


vec3 braid(vec2 p, vec3 bg) {
  float x = p.x/10.;
  float u = asin(clamp(x,-1.,1.))*10.;
  float a = fract((u+p.y)*.13), b = fract((u-p.y)*.13);
  float strand = cos(6.283*a)*cos(6.283*b);
  float fiber = sin(u*4.+p.y*sign(strand)*3.);
  float value = (.52+.25*strand+.12*fiber+.32*noise(p))*(
    .062+.3*bell((x+.61)/.26)+.126*bell((x-.86)/.17));
  return mix(bg, value*uCable*mix(sky,vec3(1.5,1.,.57),light),mask(abs(p.x)-10.-.43*strand));
}

// Brushed metal with narrow strip reflections and darker oxidized recesses.
vec3 brass(vec2 p, float radius, float slope) {
  float patina = noise(p*.25)*.14 + noise(p*.061)*.17 + noise(p*1.3)*.11;
  float grain = noise(p*vec2(.038,1.2))*.105;
  float u = p.x/radius + .055*sin(angle*2.) + patina*.045 + slope*.041;
  float key = .71*bell((u+.48)/.34) + .21*bell((u+.86)/.088) +
              .35*bell((u-.81)/.17) + .14*bell((u-.25)/.26);
  float spec = .65*bell((u+.57)/.088)+.4*bell((u-.885)/.034)+.32*bell((u+.966)/.023);
  float bounce = light*(.35 + .21*u+.43*max(0.,slope));
  float v = (.14+key+grain+patina+bounce)*(.77-.24*slope+.35*bell((slope+.54)/.24));
  vec3 metal = vec3(1.,.715,.365)*v + vec3(.98,.88,.71)*spec*(.59+.28*light);
  metal += gold*(.24+.59*light)*bell((slope-.63)/.17)*(.4+key);
  return metal*(.51+.49*smoothstep(0.,.095,1.-abs(u))) + sky*.045;
}

void band(inout vec3 c, vec2 p, float y, float r, float h, float finish) {
  float t = (p.y-y)/h;
  if (abs(t)>1.+px/h) return;
  vec3 metal = brass(p,r,t);
  metal *= (.58+.42*bell((t+.1)/.81))*finish;
  metal += vec3(1.,.86,.62)*.38*bell((t+.48)/.147);
  c = mix(c,metal,mask(box(p-vec2(0,y),vec2(r,h),min(3.,h))));
}

vec3 socket(vec2 p, vec3 c) {
  float x = p.x, y = p.y;
  if (x>53. && x<218. && y>190. && y<270.) {
    // Horizontal arm, stepped pivots, and the sliding chain guide.
    vec2 a = vec2(y-218.,x);
    band(c,a,130.,10.,67.,.81);
    band(c,a,93.,13.,19.,.89);
    band(c,a,78.,20.,9.,1.);
    band(c,a,106.,15.,3.,1.);
    vec2 q = p-vec2(193,0);
    band(c,q,229.,17.,22.,.85);
    band(c,q,211.,14.,6.,1.);
    band(c,q,221.,19.,4.,1.);
    band(c,q,253.,12.,10.,.63);
    band(c,q,260.,16.,4.,1.);
  }
  if (abs(x)>90.) return c;
  // A slight ellipse at the seams gives the turned rings depth.
  p.y += .00105*x*x;
  y = p.y;
  band(c,p,137.,18.,13.,.54);
  band(c,p,151.,27.,12.,.9);
  band(c,p,144.,29.,3.,1.);
  if (y>148. && y<205.) {
    float t = sat((195.-y)/40.);
    float r = 24.+47.*sqrt(1.-t*t);
    c = mix(c,brass(p,r,-t)*(.94-.36*bell((y-160.)/6.)),mask(abs(x)-r));
  }
  if (y>191. && y<315.) {
    vec3 shell = brass(p,70.,0.);
    float occlusion = 1.-.56*bell((y-227.)/10.)-.52*bell((y-293.)/7.);
    c = mix(c,shell*occlusion,mask(abs(x)-70.));
  }
  band(c,p,164.,40.,5.,.85);
  band(c,p,189.,72.,4.,.84);
  band(c,p,196.,75.,4.,1.);
  if (y>197. && y<224.) {
    float a = asin(clamp(x/76.,-1.,1.))*82.;
    float ridge = cos(2.1*a);
    vec3 flutes = brass(p,76.,0.)*(.73+.24*ridge+.22*sin(a*2.1));
    c = mix(c,flutes,mask(abs(x)-76.-.58*ridge));
  }
  band(c,p,201.,77.,3.,.94);
  band(c,p,223.,77.,4.,1.);
  band(c,p,228.,72.,2.,.53);
  band(c,p,240.,71.,1.65,.75);
  band(c,p,283.,71.,1.65,.75);
  band(c,p,294.,74.,4.,.95);
  band(c,p,303.,77.,6.,1.);
  band(c,p,312.,68.,5.,.26);
  if (y>315. && y<350.) {
    float t = sin((y-.054*x)*.65);
    vec3 thread = mix(brass(p,54.,t),vec3(.4+.3*t),.38)*(.62+.38*t);
    c = mix(c,thread,mask(abs(x)-53.-2.*t));
  }
  band(c,p,318.,64.,5.,.32);
  return c;
}

// Glass press, lead wires, and three finer support hooks.
vec3 mount(vec2 p, vec3 c) {
  vec2 q = vec2(abs(p.x),p.y);
  float y = p.y;
  vec3 steel = mix(vec3(.029,.038,.045),vec3(.28,.115,.031),light);
  float hook = min(wire(q,vec2(3,459),vec2(39,557)),wire(q,vec2(0,455),vec2(0,514)));
  c = mix(c,steel,line(hook,.49)*.91);
  float lead = min(wire(q,vec2(12,415),vec2(21,449)),
                   wire(q,vec2(21,449),vec2(71,483)));
  lead = min(lead,wire(q,vec2(71,483),vec2(81,517)));
  c = mix(c,steel,line(lead,1.38));
  c += (.23+.35*light)*line(lead-.83,.32)*mix(sky,gold,light);
  if (y<470.) {
    float r = 13.+25.*bell((y-350.)/23.)+5.*bell((y-419.)/11.)+5.*bell((y-451.)/6.);
    float u = p.x/r;
    float d = max(q.x-r,y-460.+.038*q.x*q.x);
    float ref = bell((u+.76)/.085)+.46*bell((u-.91)/.09)+.22*bell((u-.22)/.21);
    vec3 glass = c*(.46+.35*sq(u)) + mix(sky,gold,light)*(.49*ref+
                 .34*bell((y-453.)/3.)+.27*bell((y-414.)/3.));
    glass *= .43+.57*smoothstep(350.,398.,y);
    c = mix(c,glass,mask(d));
    c = mix(c,steel,line(wire(q,vec2(8,349),vec2(12,417)),1.1));
    c += mix(sky,gold,light)*.49*line(d+2.,.65);
  }
  return c;
}

vec3 tungsten(vec2 p, vec3 c) {
  vec2 q = vec2(abs(p.x),p.y);
  vec2 a = vec2(0,514), b = vec2(39,557), e = vec2(81,517);
  // Wind a fine helix around each span, with a little sag between hooks.
  float phase = 2.56*q.x;
  q.y -= 6.*abs(sin(q.x*.07854))+1.05*sin(phase);
  float d = min(wire(q,a,b),wire(q,b,e));
  float coil = .85+.15*cos(phase);
  float temp = sat(heat-.036*bell((q.x-40.)/4.)-.049*bell((q.x-81.)/5.));
  vec3 hot = vec3(smoothstep(.04,.46,temp),smoothstep(.33,.88,temp),
                  smoothstep(.65,1.,temp));
  c += vec3(1.,.386,.067)*(.54*exp(-d*.19)+.41*exp(-d*.039))*temp*temp;
  // White hot on the crowns of the turns, amber in the gaps.
  vec3 core = vec3(.079,.055,.029)*coil+hot*(.61+.54*coil);
  core += vec3(.14,.12,.09)*pow(coil,6.);
  c = mix(c,core,line(d,1.58*coil+.51*temp));
  c += vec3(1.,.8,.34)*light*.18*exp(-d*.45);
  return c;
}

vec3 bulb(vec2 p, vec3 bg) {
  vec2 center = p-vec2(0,533);
  float y = p.y;
  float d = length(center)-152.;
  vec2 n = center/152.;
  // Hermite shoulder, tangent to the lower sphere at y = 467.
  if (y<467.) {
    float t = sat((y-352.)/115.);
    float r = 53.+t*t*(195.6-111.68*t);
    float slope = t*(391.2-335.04*t)/115.;
    d = (abs(p.x)-r)/sqrt(1.+slope*slope);
    n.y = -slope/sqrt(1.+slope*slope);
    n.x = p.x/r*sqrt(1.-sq(n.y));
  }
  d = max(d,340.-y);
  if (d>px) return bg;
  vec3 tint = mix(sky,vec3(1.,.83,.51),light);
  float edge = exp(min(0.,d)*.061);
  float ao = bell((y-353.)/53.);
  vec3 c = bg*(1.-.51*edge-.68*ao);
  c += tint*(.027+.047*bell((y-620.)/95.));
  c = mix(c,vec3(.99,.37,.041),light*.72*spot(center,vec2(130,121)));
  c += vec3(.22,.11,.035)*light*spot(center,vec2(100,74));
  c *= 1.-(.22+.23*light)*bell((d+9.)/14.);
  c += gold*(.06+.16*light)*spot(center-vec2(0,76),vec2(88,30));
  c = mount(p,c);
  c = tungsten(p,c);

  // A tall studio window, its faint reflection in the back surface,
  // and a narrower strip light on the far edge of the glass.
  vec2 u = n;
  u.x += angle*(.41+.35*n.y);
  float bend = sqrt(max(.01,1.-n.y*n.y));
  float x = u.x/bend;
  // Edge of the dark floor reflected in the lower glass.
  float floorLine = u.y-.73+.17*sq(u.x)+.032*u.x;
  c *= 1.-.24*smoothstep(-.02,.05,floorLine)*bell((d+31.)/33.);
  c += tint*.24*bell((floorLine-.084)/.024)*bell((x+.47)/.39);
  float v = n.y-.11*x;
  float window = smoothstep(-.71,-.59,v)*(1.-smoothstep(.08,.15,v));
  float bars = 1.-.92*bell((v+.27)/.018);
  float strip = bell((x+.795)/.038)+.75*bell((x+.704)/.071);
  float high = window*bars*strip + .3*bell((x+.733)/.155)*bell((v+.23)/.46);
  high += .74*bell((x-.907)/.028)*bell((v+.14)/.52);
  high += .57*bell((x+.943)/.014)*bell(v/.45);
  high += .43*bell((x-.761)/.058)*bell((v-.31)/.23);
  high += .19*bell((x+.41)/.038)*bell((v-.69)/.13);
  high += .15*bell((x-.55)/.019)*bell((v+.01)/.34);
  high += .44*bell((x-.934)/.023)*bell((y-405.)/29.);
  high *= (1.-.68*ao);
  c += (1.-c*.74)*mix(sky,vec3(1.,.975,.87),light)*high*.87;
  // Total internal reflection and a secondary meniscus inside the rim.
  float az = .54+.29*sin(n.x*6.+n.y*4.)+.17*cos(n.x*13.-n.y*3.);
  float inside = d+5.+2.*az;
  c *= 1.-.6*bell((d+2.9)/2.)-.23*bell((inside+2.)/2.);
  c += tint*(.76*az*bell((d+1.23)/.96)+.5*az*bell(inside/1.27));
  c += (1.-c)*tint*.54*az*bell((d+12.)/4.)*bell((y-641.)/56.);
  c += gold*light*(.49*bell((d+3.)/3.)+.21*bell((d+10.)/7.));
  // The glowing wire forms a broken, inverted reflection in the bowl.
  float ghost = abs(p.x);
  float arc = y-640.+.004*ghost*ghost+4.*cos(.11*ghost);
  c += tint*light*bell(ghost/51.)*(.28*bell(arc/1.36)+.13*bell(arc/6.));
  return mix(bg,c,mask(d));
}

vec3 chain(vec2 p, vec3 c) {
  float nearest = 1e5, stringDist = 1e5;
  vec2 delta = vec2(0);
  for (int i=1; i<BALLS; ++i) {
    if (i>=count) break;
    vec2 q = p-beads[i];
    float dist = dot(q,q);
    if (dist<nearest) { nearest = dist; delta = q; }
    if (dist<260.) stringDist = min(stringDist,wire(p,beads[i-1],beads[i]));
  }
  c = mix(c,vec3(.119,.084,.047),line(stringDist,1.23));
  c += line(stringDist,.49)*gold*.42;
  vec2 n = delta/4.62;
  float z = sqrt(max(0.,1.-dot(n,n)));
  float b = .15+.4*max(0.,dot(vec3(n,z),vec3(-.64,-.74,.12)))+.13*(1.-z);
  vec3 metal = vec3(1.,.73,.42)*(b+.43*light*sat(.46-n.x));
  metal += vec3(1.,.97,.91)*1.17*spot(n+vec2(.36,.46),vec2(.38,.28));
  metal += gold*.65*spot(n-vec2(.36,.55),vec2(.47,.23));
  return mix(c,metal,mask(sqrt(nearest)-4.62));
}

vec3 handle(vec2 p, vec3 c) {
  float y = p.y;
  if (y>7.) {
    float t = sat((y-10.)/46.);
    float r = 11.+16.*t*t*(3.-2.*t);
    float d = abs(p.x)-r;
    vec2 n = vec2(p.x/r,-.52*sin(3.14159*t));
    if (y>56.) {
      n = (p-vec2(0,56))/27.;
      d = length(n)*27.-27.;
    }
    float z = sqrt(max(0.,1.-dot(n,n)));
    vec3 normal = vec3(n,z);
    float key = sat(dot(normal,vec3(-.71,-.55,.44)));
    float rim = pow(1.-z,2.);
    vec3 red = vec3(.204,.006,.014)+vec3(.68,.047,.023)*key;
    red += vec3(.37,.035,.011)*(light*(.48+.52*key)+.46*rim);
    red *= 1.-.44*bell((y-16.)/7.);
    red += vec3(1.,.84,.74)*(.79*spot(n+vec2(.47,.36),vec2(.14,.26))+
           .31*spot(n-vec2(.82,.04),vec2(.07,.4))+.38*rim*key);
    red += vec3(.84,.51,.42)*spot(n+vec2(.68,.17),vec2(.046,.32));
    red += vec3(.55,.06,.02)*spot(n-vec2(.33,.65),vec2(.57,.25));
    c = mix(c,red,mask(max(d,10.-y)));
  }
  band(c,p,4.,8.,6.,.75);
  band(c,p,11.,12.,5.,.85);
  band(c,p,16.,14.,2.,1.);
  return c;
}

vec3 whole(vec3 c, vec2 world, vec2 p) {
  if (p.y>335. && p.y<692. && abs(p.x)<158.) c = bulb(p,c);
  if (world.x>chainBounds.x && world.x<chainBounds.y && world.y<beads[0].y+4.) c = chain(world,c);
  if (abs(world.y-beads[0].y)<95.) {
    vec2 q = local(tilt)*(world-beads[0]);
    if (abs(q.x)<33. && q.y>-6. && q.y<89.) c = handle(q,c);
  }
  float above = joint.y-world.y;
  if (above>-12.) {
    float t = -tan(angle), x = joint.x + above*cableSlope + (t-cableSlope)*120.*(1.-exp(-max(above,0.)/120.));
    if (abs(world.x-x)<14.) c = braid(vec2(world.x-x,world.y),c);
  }
  if (p.y>118. && p.y<359. && abs(p.x)<220.) c = socket(p,c);
  return c;
}
void main() {
  px = scale;
  vec2 world = vec2(gl_FragCoord.x, resolution.y-gl_FragCoord.y)*px;
  vec2 p = local(angle)*(world-joint)+vec2(0,137);
  light = heat*heat*heat;
  float bloom = light*(.55*spot(p-vec2(0,540),vec2(210,190))+.20*spot(p-vec2(0,540),vec2(420,400)));
  color = vec4(vec3(1.,.74,.36)*bloom*.62, bloom*.22);
  if (abs(p.x)>240. && abs(world.x-joint.x)>240.) return;
  // drawn over black and over white: the difference is how clear the glass is
  vec3 a = whole(vec3(0), world, p), b = whole(vec3(1), world, p);
  float clear = clamp(dot(b-a, vec3(.333)), 0., 1.);
  a *= mix(1., .60+.40*light, 1.-room);
  color = vec4(clamp(a,0.,1.) + color.rgb*(clear*.6+.4), (1.-clear) + color.a*clear);
}`

export function lampTour(steps, { root = document.body, next = 'Next', done = 'Got it', onEnd } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const page = root === document.body, layer = document.createElement('div')
  layer.style.cssText = `position:${page ? 'fixed' : 'absolute'};inset:0;z-index:2147483000;overflow:hidden;isolation:auto`
  // the light layer has to blend with the page, so it sits outside of any stacking context of ours
  const make = css => { const c = document.createElement('canvas'); c.style.cssText = `position:${page ? 'fixed' : 'absolute'};inset:0;width:100%;height:100%;pointer-events:none;${css}`; return c }
  const wall = make('z-index:2147482999;mix-blend-mode:multiply'), front = make('')
  const card = document.createElement('div')
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite')
  card.innerHTML = `<style>
    .lamp-tip{position:absolute;box-sizing:border-box;width:min(19em,calc(100% - 32px));padding:1.2em 1.2em 1.05em;border-radius:1.2em;background:#1b1714;color:#fff4e4;font-weight:500;line-height:1.42;letter-spacing:-.01em;box-shadow:inset 0 0 0 1px #ffdca826,inset 0 1px 0 #ffe6c040;opacity:0;scale:.94;transition:opacity .3s,scale .5s cubic-bezier(.2,1.3,.4,1)}
    .lamp-tip.on{opacity:1;scale:1}.lamp-tip b{display:block;font-size:1.22em;font-weight:680;line-height:1.25;letter-spacing:-.02em;margin-bottom:4px}.lamp-tip p{margin:0;color:#e5d3bd}
    .lamp-tip div{display:flex;align-items:center;justify-content:space-between;margin-top:.9em;color:#b7a48d;font-size:.94em}
    .lamp-tip.lamp-tip.lamp-tip button{all:unset;box-sizing:border-box;min-height:2.7em;padding:0 1.35em;display:grid;place-items:center;border-radius:1.4em;background:#ffc774;color:#2a1703;font-weight:680;font-size:1.06em;cursor:pointer;transition:scale .2s}.lamp-tip button:active{scale:.95}.lamp-tip button:focus-visible{outline:2px solid #fff;outline-offset:2px}
    .lamp-pull.lamp-pull.lamp-pull{all:unset;position:absolute;width:72px;height:80px;margin:-40px 0 0 -36px;border-radius:28px;cursor:grab;touch-action:none}.lamp-pull.lamp-pull.lamp-pull:focus-visible{outline:2px solid #ffc774}
  </style><b></b><p></p><div><span></span><button type="button"></button></div>`
  card.className = 'lamp-tip'
  const pull = document.createElement('button')
  pull.className = 'lamp-pull'; pull.type = 'button'; pull.setAttribute('aria-label', 'Close the tour')
  layer.append(front, card, pull)
  root.append(wall, layer)
  const button = card.querySelector('button'), before = document.activeElement

  const L = context(wall, LIGHT, false), F = context(front, LAMP, true)
  let W = 1, H = 1, k = .3, dpr = 1, plates = [], at = -1, target = null, over = false, raf = 0, last = null, bank = 0, dead = false
  let from = null, goal = { x: 0, y: -900 }, moved = 1, time = 0, day = 1, wantDay = 0, reach = 200
  const j = { x: 0, y: -900, vx: 0, vy: 0, a: 0, va: 0 }, anchor = { x: 0, y: -900 }
  let heat = 0, on = false, out = 0, hand = null, armed = true
  const p = new Float64Array(LINKS * 2 + 2), q = new Float64Array(LINKS * 2 + 2), n = LINKS + 1

  const spot = (x, y) => { const s = Math.sin(j.a), c = Math.cos(j.a); y -= 137; return [j.x + c * x + s * y, j.y + c * y - s * x] }
  const hang = () => { const [x, y] = spot(193, 264); for (let i = 0; i < n; i++) { p[i * 2] = q[i * 2] = x; p[i * 2 + 1] = q[i * 2 + 1] = y + i * GAP + (i === n - 1 ? PULL - GAP : 0) } }

  function measure() {
    const r = layer.getBoundingClientRect()
    W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1)
    k = clamp(Math.min(W, H) * .000325, .22, .34)          // pixels in one lamp unit
    for (const c of [wall, front]) { const s = dpr; c.width = Math.round(W * s); c.height = Math.round(H * s) }
    card.style.fontSize = clamp(Math.min(W, H) * .0205 + (W < 560 ? 3.4 : 0), 12.5, 20) + 'px'
    // plates: everything on the page that has its own background throws a shadow
    plates = []
    const scope = page ? document.body : root
    const walk = (el, depth) => {
      if (el === layer || el === wall || el.tagName === 'STYLE' || el.tagName === 'SCRIPT') return
      const b = el.getBoundingClientRect(), css = getComputedStyle(el)
      if (css.visibility === 'hidden' || css.display === 'none' || +css.opacity < .05) return
      const solid = el.tagName === 'IMG' || el.tagName === 'VIDEO' || css.backgroundImage !== 'none' || !/, 0\)$|transparent/.test(css.backgroundColor)
      let here = depth
      if (solid && b.width > 20 && b.height > 14 && b.width * b.height < W * H * .5 && b.bottom > r.top && b.top < r.bottom) {
        here += 1
        plates.push([b.left - r.left + b.width / 2, b.top - r.top + b.height / 2, b.width / 2, b.height / 2, here, Math.min(parseFloat(css.borderTopLeftRadius) || 0, b.height / 2, b.width / 2), el])
      }
      if (el.tagName !== 'svg') for (const c of el.children) walk(c, here)
    }
    for (const c of scope.children) walk(c, 0)
    plates.sort((a, b) => b[2] * b[3] - a[2] * a[3])
    if (target) plates = [...plates.filter(b => b[6] === target), ...plates.filter(b => b[6] !== target)]
    plates.length = Math.min(plates.length, BOXES - 1)
  }

  function show(i) {
    at = i
    const step = steps[i]
    target = typeof step.el === 'string' ? root.querySelector(step.el) : step.el
    target.scrollIntoView?.({ block: 'nearest' })
    measure()
    const r = layer.getBoundingClientRect(), b = target.getBoundingClientRect(), box = { l: b.left - r.left, t: b.top - r.top, r: b.right - r.left, b: b.bottom - r.top }
    const cx = (box.l + box.r) / 2, tall = 555 * k, side = box.t < tall + 34
    // above the element when there is room, otherwise next to it
    let x = cx, y = box.t - 26 - 548 * k
    if (side) { const left = box.l > W - box.r; x = left ? box.l - 62 - 90 * k : box.r + 40 + 190 * k; y = Math.max(24, (box.t + box.b) / 2 - 330 * k) }
    x = clamp(x, 170 * k, W - 235 * k)
    from = { ...anchor }; goal = { x: x / k, y: y / k }; moved = calm ? 1 : 0
    if (i === 0) { from = { x: goal.x, y: -760 }; Object.assign(j, from, { vx: 0, vy: 0 }); Object.assign(anchor, from); hang() }
    time = calm ? 0 : clamp(Math.hypot(goal.x - from.x, goal.y - from.y) / 1700, .85, 1.45)
    reach = clamp(Math.hypot(box.r - box.l, box.b - box.t) * .75, 215, 350)
    card.classList.remove('on')
    setTimeout(() => {
      if (over) return
      card.querySelector('b').textContent = step.title || ''
      card.querySelector('p').textContent = step.text || ''
      card.querySelector('span').textContent = `${i + 1} of ${steps.length}`
      button.textContent = i === steps.length - 1 ? done : next
      const w = card.offsetWidth, h = card.offsetHeight
      let cy = box.b + 18, cx2 = clamp(cx - w / 2, 16, W - w - 16)
      if (cy + h > H - 12) { cy = clamp(box.b - h, 12, H - h - 12); cx2 = box.l - w - 18 > 12 ? box.l - w - 18 : box.r + 18 }
      // leave room for the chain, it hangs on the right side of the lamp
      const lamp = goal.x * k
      if (cx2 > lamp - w / 2 && cx2 < lamp + 236 * k && cy < goal.y * k + 560 * k && cy + h > goal.y * k) cx2 = Math.min(lamp + 236 * k, W - w - 12)
      // small screens: try a few places and take the one that hides the least of the lamp and the element
      const over_ = (x, y, a) => Math.max(0, Math.min(x + w, a[2]) - Math.max(x, a[0])) * Math.max(0, Math.min(y + h, a[3]) - Math.max(y, a[1]))
      const bulb = [lamp - 85 * k, goal.y * k, lamp + 200 * k, goal.y * k + 560 * k], own = [box.l, box.t, box.r, box.b], low = Math.max(box.b, bulb[3]) + 14, high = Math.min(box.t, bulb[1]) - h - 14
      const best = [[cx2, cy], [cx2, low], [lamp + 215 * k, cy], [lamp - 95 * k - w, cy], [lamp + 215 * k, bulb[1]], [lamp - 95 * k - w, bulb[1]], [cx2, high]]
        .map(([x, y]) => [clamp(x, 10, W - w - 10), clamp(y, 10, H - h - 10)]).map(p => [...p, over_(p[0], p[1], bulb) + over_(p[0], p[1], own) * 1.5]).reduce((a, b) => b[2] < a[2] - 40 ? b : a)
      card.style.left = best[0] + 'px'; card.style.top = best[1] + 'px'
      card.classList.add('on'); button.focus({ preventScroll: true })
    }, calm ? 0 : i ? time * 620 : time * 900)
    wake()
  }

  function finish(whole) {
    if (over) return
    over = true
    card.classList.remove('on')
    on = false
    setTimeout(() => { wantDay = 1; from = { ...anchor }; goal = { x: anchor.x, y: -800 }; moved = 0; time = 1; wake() }, calm ? 0 : 420)
    setTimeout(stop, calm ? 60 : 1900)
    onEnd?.(whole)
  }
  function stop() {
    if (dead) return
    dead = true; over = true
    cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', key)
    L?.gl.getExtension('WEBGL_lose_context')?.loseContext(); F?.gl.getExtension('WEBGL_lose_context')?.loseContext()
    layer.remove(); wall.remove()
    before?.focus?.({ preventScroll: true })
  }
  const forward = () => { if (over) return; at < steps.length - 1 ? show(at + 1) : finish(true) }
  const resize = () => { if (!over) show(at) }
  const key = e => { if (e.key === 'Escape') finish(false); if (e.key === 'ArrowRight') forward(); if (e.key === 'ArrowLeft' && at > 0 && !over) show(at - 1) }
  button.onclick = forward
  addEventListener('resize', resize); addEventListener('keydown', key)

  // the chain in your hand
  const grip = e => { const r = layer.getBoundingClientRect(); return [(e.clientX - r.left) / k, (e.clientY - r.top) / k] }
  pull.onpointerdown = e => { pull.setPointerCapture(e.pointerId); const [x, y] = grip(e); const dx = p[n * 2 - 2] - x, dy = p[n * 2 - 1] - y; hand = [x + dx, y + dy, dx, dy]; wake() }
  pull.onpointermove = e => { if (hand) { const [x, y] = grip(e); hand[0] = x + hand[2]; hand[1] = y + hand[3] } }
  pull.onpointerup = pull.onpointercancel = () => { if (hand) { hand = null; j.vy -= 340; j.va += .9 } }
  pull.onclick = e => { if (e.detail === 0) finish(false) }

  function simulate(dt) {
    if (moved < 1) { moved = Math.min(1, moved + dt / time); const e = ease(moved); anchor.x = from.x + (goal.x - from.x) * e; anchor.y = from.y + (goal.y - from.y) * e }
    let [mx, my] = spot(193, 264), fx = 0, fy = 0
    const long = (LINKS - 1) * GAP + PULL
    if (hand) {
      const dx = hand[0] - mx, dy = hand[1] - my, d = Math.hypot(dx, dy) || 1, more = Math.max(0, d - long)
      out = Math.min(92, more); const f = out / 58 + Math.min(.5, more / 400); fx = dx / d * f; fy = dy / d * f
      if (out > 56 && armed) { armed = false; finish(false) }
    } else out *= Math.exp(-40 * dt)
    // a pendulum on a cable. The anchor travels, the lamp lags behind and swings
    const rope = Math.max(1500, anchor.y + 1500)
    const ax = -G / rope * 1.9 * (j.x - anchor.x) - (moved < 1 ? 2.2 : 3.6) * j.vx + fx * 7000, ay = -700 * (j.y - anchor.y) - 22 * j.vy + fy * 22000
    const s = Math.sin(j.a)
    j.va += (-74 * s - 1.5 * j.va - ax / 775 * .89 + (fy * .25 - fx * .16) * 60) * dt
    j.vx += ax * dt; j.vy += ay * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.a += j.va * dt
    ;[mx, my] = spot(193, 264)
    const g = G * dt * dt, keep = 1 - 1.4 * dt
    for (let i = 1; i < n; i++) { const X = i * 2, Y = X + 1, vx = (p[X] - q[X]) * keep, vy = (p[Y] - q[Y]) * keep; q[X] = p[X]; q[Y] = p[Y]; p[X] += vx; p[Y] += vy + g }
    p[0] = mx; p[1] = my + out
    const end = n - 1
    if (hand) { const dx = hand[0] - mx, dy = hand[1] - my, d = Math.hypot(dx, dy) || 1, l = Math.min(d, long + out); p[end * 2] = mx + dx / d * l; p[end * 2 + 1] = my + dy / d * l }
    const [gx, gy] = spot(0, 533)
    for (let t = 0; t < 14; t++) {
      for (let i = 1; i < n; i++) {
        const A = i * 2 - 2, B = i * 2, l = i === end ? PULL : GAP, dx = p[B] - p[A], dy = p[B + 1] - p[A + 1], d = Math.hypot(dx, dy) || 1e-6
        const wa = i === 1 ? 0 : 1, wb = i === end ? hand ? 0 : .16 : 1, w = wa + wb
        if (!w) continue
        const e = (d - l) / d / w
        p[A] += dx * e * wa; p[A + 1] += dy * e * wa; p[B] -= dx * e * wb; p[B + 1] -= dy * e * wb
      }
      for (let i = 1; i < n; i++) { const dx = p[i * 2] - gx, dy = p[i * 2 + 1] - gy, d = Math.hypot(dx, dy), R = i === end ? 178 : 158; if (d < R && d > 0) { p[i * 2] += dx / d * (R - d); p[i * 2 + 1] += dy / d * (R - d) } }
    }
    heat = on ? heat + (1 - heat) * dt / .07 : Math.max(0, heat - (6.2 * heat ** 4 + 1.4 * heat) * dt)
    day += (wantDay - day) * (1 - Math.exp(-dt * (wantDay ? 5 : 4.2)))
    if (!over && !on && moved > .72) on = true
  }

  function wake() { if (!raf && !dead) { last = null; raf = requestAnimationFrame(frame) } }
  function frame(now) {
    raf = 0
    const dt = last === null ? 1 / 60 : Math.min(.05, (now - last) / 1000)
    last = now; bank += dt
    while (bank >= STEP) { bank -= STEP; simulate(STEP) }
    draw()
    const quiet = moved === 1 && !hand && Math.abs(j.vx) + Math.abs(j.vy) < 3 && Math.abs(j.va) < .01 && Math.abs(j.a) < .003 && Math.abs(day - wantDay) < .003 && (on ? heat > .998 : heat < .01)
    if (!dead && (!quiet || over)) raf = requestAnimationFrame(frame)
  }
  function draw() {
    const glow = heat ** 3, balls = []
    for (let i = LINKS - 1; i > 0; i--) balls.push(p[i * 2], p[i * 2 + 1])
    const [mx, my] = spot(193, 264)
    for (let d = out; d > 0 && balls.length < BALLS * 2 - 2; d -= GAP) balls.push(mx + (p[0] - mx) * d / Math.max(out, .01), my + (p[1] - my) * d / Math.max(out, .01))
    balls.push(mx, my)
    const e = n - 1, tilt = Math.atan2(p[e * 2] - p[e * 2 - 2], p[e * 2 + 1] - p[e * 2 - 1]), px = p[e * 2] * k, py = p[e * 2 + 1] * k
    pull.style.left = px + 'px'; pull.style.top = py - 27 * k + 'px'
    if (F) {
      const { gl, set, at } = F, xs = balls.filter((_, i) => i % 2 === 0)
      gl.viewport(0, 0, front.width, front.height)
      set('resolution', front.width, front.height); set('scale', W / front.width / k); set('joint', j.x, j.y)
      set('angle', j.a); set('cableSlope', clamp((anchor.x - j.x) / 1700, -.4, .4)); set('tilt', tilt); set('heat', heat); set('room', day)
      set('uCable', 2.3, .2, .13); set('chainBounds', Math.min(...xs) - 9, Math.max(...xs) + 9)
      gl.uniform2fv(at('beads[0]'), new Float32Array(balls)); gl.uniform1i(at('count'), balls.length / 2)
      gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    if (L) {
      const { gl, set, at } = L, [lx, ly] = spot(0, 540), list = plates.slice(), r = layer.getBoundingClientRect(), c = card.getBoundingClientRect()
      if (card.classList.contains('on')) list.unshift([c.left - r.left + c.width / 2, c.top - r.top + c.height / 2, c.width / 2, c.height / 2, 3, 18])
      gl.viewport(0, 0, wall.width, wall.height)
      set('size', W, H); set('dpr', wall.width / W); set('lamp', lx * k, ly * k, 128); set('glow', glow); set('day', day); set('reach', reach)
      gl.uniform1i(at('count'), list.length)
      gl.uniform4fv(at('rect[0]'), new Float32Array(list.flatMap(b => b.slice(0, 4)))); gl.uniform2fv(at('rise[0]'), new Float32Array(list.flatMap(b => [b[4] * 11, b[5]])))
      set('pull', px, py - 27 * k, 27 * k); set('cord', mx * k, my * k, px, py - 60 * k)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    } else wall.style.background = `rgb(${70 + 185 * day},${70 + 185 * day},${80 + 175 * day})`
  }
  steps.length ? show(0) : stop()
  return { next: forward, stop: () => finish(false), get step() { return at } }
}

function context(canvas, code, alpha) {
  const gl = canvas.getContext('webgl2', { alpha, antialias: false, premultipliedAlpha: true })
  if (!gl) return null
  const set = shader(gl, code), program = gl.getParameter(gl.CURRENT_PROGRAM), at = {}
  return { gl, set, at: name => at[name] ??= gl.getUniformLocation(program, name) }
}


// One full-canvas shader. Returns a function that sets a uniform: set('name', x, y...)
function shader(gl, code) {
  const program = gl.createProgram()
  for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}'], [gl.FRAGMENT_SHADER, code]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, text)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
    gl.attachShader(program, s)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  const at = {}
  return (name, ...v) => gl[Array.isArray(v[0]) ? `uniform${v[1]}fv` : `uniform${v.length}f`](at[name] ??= gl.getUniformLocation(program, name), ...(Array.isArray(v[0]) ? [v[0]] : v))
}
