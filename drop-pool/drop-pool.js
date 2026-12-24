/*
  drop-pool.js: a file drop zone that is a swimming pool. The right files float in it, the wrong ones are thrown out.
  No dependencies, WebGL2. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    import { dropPool } from './drop-pool.js'

    const pool = dropPool(zone, {
      accept: 'image/*,.pdf',                       // same as on <input type="file">
      onFiles: (good, bad) => upload(good),         // called at once, nothing waits for the animation
      onFloat: file => {},                          // this file is in the water
      onReject: file => {}                          // this one has just been thrown out
    })
    pool.sink()                                     // everything dives and the pool is empty again

  Options: water '#19b8d8', tile 15, max 8 (how many files float at once).
  A click, Enter or Space opens the usual file dialog. Files in the water can be pushed around.
  For your own drag and drop: pool.over(x, y); pool.leave(); pool.drop(files, x, y)   (window coordinates)
*/
const now = () => performance.now()
const clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t))
const CELL = 5, STEP = 1 / 120, MOST = 8, CARD = 320

const WATER = `#version 300 es
  precision highp float; precision highp sampler2DArray;
  uniform sampler2D waves; uniform sampler2DArray cards;
  uniform vec2 size; uniform float ratio, time, tile; uniform vec3 water;
  uniform vec4 spot[8], turn[8];          // x, y, height over the water, half size; angle, how it is lifted, tilt x, tilt y
  out vec4 color;
  float hash(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  float layers(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.; a *= .5; } return s; }
  const vec3 SUN = vec3(-.42, -.55, .72);
  float depth() { return min(size.x, size.y) * .40; }

  // slopes of the calm water: a few long waves that never repeat
  vec2 calm(vec2 p) {
    vec2 s = vec2(0); float t = time;
    p += 9. * vec2(noise(p * .012 + t * .10), noise(p * .012 + 40. - t * .08));
    s += vec2(.80, .60) * cos(dot(p, vec2(.80, .60)) * .045 + t * 1.25) * .040;
    s += vec2(-.45, .89) * cos(dot(p, vec2(-.45, .89)) * .062 - t * 1.05) * .036;
    s += vec2(.97, -.26) * cos(dot(p, vec2(.97, -.26)) * .094 + t * 1.75) * .026;
    s += vec2(.20, .98) * cos(dot(p, vec2(.20, .98)) * .135 + t * 2.05) * .018;
    s += (vec2(noise(p * .06 + t * .5), noise(p * .06 + 90. - t * .45)) - .5) * .060;
    return s;
  }
  vec4 wave(vec2 p) { return texture(waves, clamp(p / size, .002, .998)); }     // height, slope x, slope y, foam
  vec2 slope(vec2 p) { return calm(p) + wave(p).yz; }

  // light bent by the waves gathers into bright lines on the bottom
  float web(vec2 p) {
    float t = time * .55; vec2 q = mod(p * .026, 6.28318) - 250., i = q; float c = 1.;
    for (int n = 0; n < 4; n++) {
      float k = t * (1. - 3.5 / float(n + 1));
      i = q + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x));
      c += 1. / length(vec2(q.x / (sin(i.x + k) / .0052), q.y / (cos(i.y + k) / .0052)));
    }
    return pow(abs(1.17 - pow(c / 4., 1.4)), 8.);
  }
  float light(vec2 p) {
    vec2 q = p + slope(p) * 46.; float e = 5.;
    float bend = (wave(p + vec2(e, 0)).y - wave(p - vec2(e, 0)).y + wave(p + vec2(0, e)).z - wave(p - vec2(0, e)).z) / (2. * e);
    float w = web(q);
    return .98 + min(1.6, w) * .80 + clamp(-bend * 9., -.35, 1.0);
  }

  // mosaic: small glass tiles with grout, every one a bit different
  vec3 mosaic(vec2 p, vec3 a, vec3 b) {
    vec2 g = p / tile, id = floor(g), f = fract(g) - .5;
    float d = max(abs(f.x), abs(f.y)), r = hash(id), px = 1.2 / tile / ratio;
    vec3 c = mix(a, b, r * r) * (.92 + .16 * hash(id + 7.));
    c *= 1. + .10 * (f.x + f.y) * -1.;
    return mix(c, vec3(.80, .90, .91), smoothstep(.435 - px, .435 + px, d) * .75);
  }
  float box(vec2 d, float r) { d = abs(d) - 1. + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
  mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

  // the pool itself, looked at along a ray that starts on the surface
  vec3 pool(vec2 p, vec3 dir, out float deep) {
    float D = depth(), t = D / -dir.z; vec2 far = p + dir.xy * t;
    vec2 edge = mix(vec2(0), size, step(0., dir.xy)), k = (edge - p) / (dir.xy + sign(dir.xy) * 1e-5);
    float wall = min(k.x, k.y); vec3 c; vec2 lit;
    vec3 a = vec3(.42, .70, .78), b = vec3(.66, .86, .90);
    if (wall < t) {
      vec3 q = vec3(p, 0) + dir * wall; deep = -q.z;
      bool sideways = k.x < k.y; vec2 m = vec2(sideways ? q.y : q.x, -q.z);
      c = mosaic(m, a, b);
      c = mix(c, mosaic(m, vec3(.05, .22, .52), vec3(.10, .36, .70)), step(m.y, tile * 2.));     // a dark band at the water line
      float face = sideways ? (dir.x > 0. ? .92 : .62) : (dir.y > 0. ? 1.05 : .55);
      lit = q.xy + (sideways ? vec2(0, 1) : vec2(1, 0)) * q.z * .6 + vec2(q.z * .8);
      c *= face * (.72 + .28 * light(lit));
    } else {
      deep = D; c = mosaic(far, a, b);
      // swimming lanes with a T at both ends
      bool flat_ = size.x > size.y; vec2 u = flat_ ? far.yx : far, z = flat_ ? size.yx : size;     // along the longer side
      float lane = z.x / 2.; vec2 q = vec2(mod(u.x, lane) - lane * .5, u.y), w = vec2(tile * 1.5, tile * 4.);
      float line = step(abs(q.x), w.x) * step(w.y, q.y) * step(q.y, z.y - w.y);
      line = max(line, step(abs(q.x), w.x * 3.) * step(w.y, min(q.y, z.y - q.y)) * step(min(q.y, z.y - q.y), w.y + tile * 2.));
      c = mix(c, mosaic(far, vec3(.03, .17, .46), vec3(.07, .28, .62)), line);
      vec2 rim = min(far, size - far); float ao = smoothstep(-6., D * .55, min(rim.x, rim.y));
      c *= light(far) * mix(.62, 1., ao);
      // shadows of whatever is above
      for (int i = 0; i < 8; i++) if (spot[i].w > 0.) {
        vec2 at = spot[i].xy - SUN.xy / SUN.z * (D + spot[i].z) * .55;
        float soft = .16 + max(0., spot[i].z) * .003, s = box(spin(turn[i].x) * (far - at) / spot[i].w, .3);
        c *= 1. - .46 * smoothstep(soft, -soft, s) * turn[i].y;
      }
    }
    return c;
  }
  vec3 card(int i, vec2 uv) { return texture(cards, vec3(uv * .5 + .5, float(i))).rgb; }

  void main() {
    vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
    float D = depth(); vec4 w = wave(p); vec2 s = calm(p) + w.yz;
    vec3 n = normalize(vec3(-s, 1.)), eye = normalize(vec3(p - size * .5, -max(size.x, size.y) * 1.25));
    vec3 dir = refract(eye, n, .752); dir.z = min(dir.z, -.2);
    float deep; vec3 c = pool(p, dir, deep);

    // files under the water are seen through it
    for (int i = 0; i < 8; i++) if (spot[i].w > 0. && spot[i].z < -1.) {
      float z = -spot[i].z; vec2 q = spin(turn[i].x) * (p + dir.xy / -dir.z * z - spot[i].xy) / spot[i].w;
      float e = box(q, .16), aa = 1.4 / spot[i].w;
      vec3 f = card(i, q) * (.70 + .32 * light(p + dir.xy / -dir.z * z));
      c = mix(c, f, smoothstep(aa, -aa, e) * turn[i].y * clamp(1.15 - z / D, 0., 1.));
      if (deep > z) deep = mix(deep, z, smoothstep(aa, -aa, e) * turn[i].y);
    }
    // water takes the red out of the light, more with depth
    vec3 take = exp(-(1.35 - water) * vec3(1.5, .62, .52) * deep / D * .95);
    c = c * take + water * (1. - take) * vec3(.08, .26, .32);

    // the sky in the surface, sun glitter
    vec3 r = reflect(eye, n); float fres = .02 + .98 * pow(1. - max(dot(-eye, n), 0.), 5.);
    vec3 sky = mix(vec3(.55, .80, 1.), vec3(1.), smoothstep(-.1, .5, dot(r.xy, vec2(-.6, -.8))));
    c += sky * (fres + .035 + .30 * smoothstep(.02, .34, dot(n.xy, vec2(-.6, -.8))) * .7);
    vec3 fine = normalize(vec3(-s * 1.7 - (vec2(noise(p * .16 + time * 1.1), noise(p * .16 + 50. - time)) - .5) * .20, 1.));
    float spark = max(dot(reflect(eye, fine), normalize(SUN + vec3(0, 0, .35))), 0.);
    c += vec3(1., .98, .92) * (pow(spark, 420.) * 1.6 + pow(spark, 60.) * .10);

    // foam where something has just hit the water
    float bubble = noise(p * .22 + s * 6.) * .5 + noise(p * .55 - time * .6) * .5;
    c = mix(c, vec3(.97, 1., 1.), smoothstep(1. - w.w * 1.1, 1.25 - w.w * .7, bubble) * clamp(w.w * 1.8, 0., .92));

    // files on the water and in the air
    for (int i = 0; i < 8; i++) if (spot[i].w > 0. && spot[i].z >= -1.) {
      float z = max(0., spot[i].z), h = spot[i].w * (1. + z / 420.); mat2 m = spin(turn[i].x);
      // shadow on the surface
      vec2 fall = vec2(4.5, 6.) + -SUN.xy / SUN.z * z * .8;
      float soft = .07 + z * .0035, dark = smoothstep(soft, -soft, box(m * (p - fall + s * 10. - spot[i].xy) / spot[i].w, .2));
      c *= 1. - dark * (z > 1. ? .34 : .46) * turn[i].y;
      vec2 q = m * (p - spot[i].xy) / h;
      if (max(abs(q.x), abs(q.y)) > 1.5) continue;
      vec2 lean = m * turn[i].zw; q *= 1. + dot(q, lean) * .40;            // the far side of a tilted card looks smaller
      float aa = 1.3 / h, e = box(q, .16);
      if (e > .35) continue;
      // water climbs a little over the low side
      float over = z > 1. ? 0. : clamp((w.x * .06 + dot(q, lean) * 1.6 + dot(m * s, q) * .5) , 0., .16) * smoothstep(-.16, .02, e);
      vec3 f = card(i, q / .965);
      float rim = smoothstep(-.05 - aa, -.05, e); f = mix(f, vec3(.98), rim);
      // it is a puffy float: rounded near the edge
      vec2 g = normalize(q * q * q + 1e-5); float puff = smoothstep(-.30, 0., e);
      vec3 fn = normalize(vec3((g * m) * puff * .95 + (turn[i].zw + s * .35) * -1., 1.));
      f *= .60 + .52 * max(dot(fn, normalize(SUN + vec3(0, 0, .3))), 0.);
      f += vec3(1) * pow(max(dot(reflect(eye, fn), normalize(SUN + vec3(0, 0, .5))), 0.), 40.) * .42;
      f = mix(f, c * .8 + water * .2, over * 4.5);
      // bright wet line around it
      float wet = z > 1. ? 0. : smoothstep(.055, .0, abs(e - .02)) * (.35 + .5 * noise(p * .10 + time));
      c = mix(c, c * 1.12 + .22, wet * turn[i].y);
      c = mix(c, f, smoothstep(aa, -aa, e) * turn[i].y);
    }

    // the stone edge throws a shadow in
    vec2 rim = p; c *= mix(.62, 1., smoothstep(0., 16., min(rim.x * 1.2, rim.y)));
    c = c / (1. + max(vec3(0), c - .72) * .9);                             // bright places roll off softly, like on film
    c = clamp(c, 0., 1.); c = mix(c, c * c * (3. - 2. * c), .30);
    color = vec4(clamp(c, 0., 1.), 1);
  }`

export function dropPool(zone, { accept = '', water = '#19b8d8', tile = 15, max = MOST, onFiles, onFloat, onReject } = {}) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, PAD = 150
  max = Math.min(max, MOST)
  const canvas = document.createElement('canvas'), air = document.createElement('canvas'), input = document.createElement('input')
  for (const c of [canvas, air]) c.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;pointer-events:none;z-index:0'
  air.style.cssText = `position:absolute;inset:-${PAD}px;width:calc(100% + ${PAD * 2}px);height:calc(100% + ${PAD * 2}px);max-width:none;pointer-events:none;z-index:3`
  Object.assign(input, { type: 'file', multiple: true, accept, tabIndex: -1 })
  input.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none'
  if (getComputedStyle(zone).position === 'static') zone.style.position = 'relative'
  if (!zone.matches('button,a,[tabindex]')) { zone.tabIndex = 0; zone.setAttribute('role', 'button') }
  zone.prepend(canvas)
  zone.append(air, input)

  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })
  const set = shader(gl, WATER)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture())
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, CARD, CARD, MOST)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  const current = gl.getParameter(gl.CURRENT_PROGRAM)
  gl.uniform1i(gl.getUniformLocation(current, 'waves'), 0)
  gl.uniform1i(gl.getUniformLocation(current, 'cards'), 1)
  set('water', ...rgb(water))
  set('tile', tile)

  // drops and thrown files live on a second canvas that reaches over the edge of the pool
  const sky = air.getContext('2d')

  let w = 0, h = 0, nx = 0, ny = 0, high, speed, foam, out, ratio = 1, frame = 0, last = 0, spare = 0, seen = true, began = now()
  let hover = null, wake = null, things = [], drops = [], grabbed = null
  const size = () => {
    w = zone.clientWidth; h = zone.clientHeight
    if (!w || !h) return
    ratio = Math.min(2, devicePixelRatio || 1)
    canvas.width = w * ratio; canvas.height = h * ratio
    air.width = (w + PAD * 2) * ratio; air.height = (h + PAD * 2) * ratio
    nx = Math.round(w / CELL) + 1; ny = Math.round(h / CELL) + 1
    high = new Float32Array(nx * ny); speed = new Float32Array(nx * ny); foam = new Float32Array(nx * ny); out = new Float32Array(nx * ny * 4)
    gl.viewport(0, 0, canvas.width, canvas.height)
    set('size', w, h)
    set('ratio', ratio)
    for (const t of things) { t.x = clamp(t.x, t.r, w - t.r); t.y = clamp(t.y, t.r, h - t.r) }
    draw()
  }
  const watch = new ResizeObserver(size)
  watch.observe(zone)
  const look = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) run() })
  look.observe(zone)
  size()

  function draw() {
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * nx + x, l = x ? i - 1 : i, r = x < nx - 1 ? i + 1 : i, u = y ? i - nx : i, d = y < ny - 1 ? i + nx : i
      out[i * 4] = high[i]
      out[i * 4 + 1] = (high[r] - high[l]) / (CELL * 2)
      out[i * 4 + 2] = (high[d] - high[u]) / (CELL * 2)
      out[i * 4 + 3] = foam[i]
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, nx, ny, 0, gl.RGBA, gl.FLOAT, out)
    const spot = new Float32Array(MOST * 4), turn = new Float32Array(MOST * 4)
    for (const t of things) if (!t.wait && !t.away) { spot.set([t.x, t.y, t.z, t.r], t.slot * 4); turn.set([t.a, t.show, t.tx, t.ty], t.slot * 4) }
    set('spot', [...spot], 4)
    set('turn', [...turn], 4)
    set('time', (still ? 3000 : now() - began) / 1000)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    over()
  }

  // what is above the water: splashes, and files on their way out
  function over() {
    sky.setTransform(ratio, 0, 0, ratio, PAD * ratio, PAD * ratio)
    sky.clearRect(-PAD, -PAD, w + PAD * 2, h + PAD * 2)
    for (const t of things) if (t.away && !t.wait) {
      const k = 1 + t.z / 420, r = t.r * k
      sky.save()
      sky.globalAlpha = t.show
      sky.translate(t.x, t.y - t.z * .1)
      sky.rotate(-t.a)
      sky.shadowColor = 'rgb(0 30 60 / .35)'; sky.shadowBlur = (10 + t.z * .2) * ratio; sky.shadowOffsetX = t.z * .25 * ratio; sky.shadowOffsetY = (6 + t.z * .32) * ratio
      sky.beginPath(); sky.roundRect(-r, -r, r * 2, r * 2, r * .17); sky.fillStyle = '#fff'; sky.fill()
      sky.shadowColor = 'transparent'; sky.clip()
      sky.drawImage(t.picture, -r, -r, r * 2, r * 2)
      sky.restore()
    }
    for (const d of drops) {
      const k = 1 + d.z / 420, r = d.r * k * clamp(d.life * 6), x = d.x, y = d.y - d.z * .12
      if (r < .4) continue
      const long = clamp(Math.hypot(d.vx, d.vy) / 420, 0, .8), a = Math.atan2(d.vy, d.vx)
      sky.save()
      sky.translate(x, y); sky.rotate(a); sky.scale(1 + long, 1 - long * .3); sky.rotate(-a)
      const g = sky.createRadialGradient(-r * .1, -r * .15, r * .1, 0, 0, r)
      g.addColorStop(0, 'rgb(190 240 250 / .28)'); g.addColorStop(.62, 'rgb(150 225 242 / .42)'); g.addColorStop(.88, 'rgb(236 253 255 / .95)'); g.addColorStop(1, 'rgb(120 205 228 / .15)')
      sky.fillStyle = g
      sky.beginPath(); sky.arc(0, 0, r, 0, 7); sky.fill()
      if (r > 1.6) { sky.fillStyle = 'rgb(255 255 255 / .95)'; sky.beginPath(); sky.arc(-r * .34, -r * .38, r * .24, 0, 7); sky.fill() }
      sky.restore()
    }
  }

  // one step of the water: every point is pulled by its neighbours
  function simulate() {
    if (hover) { hover.k += (hover.goal - hover.k) * .05; press(hover.x, hover.y, 46, -hover.k * .55, .02); if (!hover.goal && hover.k < .02) hover = null }
    if (wake) { press(wake.x, wake.y, 17, -Math.min(2.4, wake.v * .0032), 0); wake.v *= .86; if (wake.v < 4) wake = null }
    for (const t of things) move(t)
    for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) meet(things[i], things[j])
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * nx + x, l = x ? high[i - 1] : high[i], r = x < nx - 1 ? high[i + 1] : high[i], u = y ? high[i - nx] : high[i], d = y < ny - 1 ? high[i + nx] : high[i]
      speed[i] = (speed[i] + (l + r + u + d - high[i] * 4) * .235 - high[i] * .0012) * .9885
      foam[i] *= .9905
    }
    for (let i = 0; i < high.length; i++) high[i] += speed[i]
    for (const d of drops) {
      d.vz -= 1500 * STEP
      d.x += d.vx * STEP; d.y += d.vy * STEP; d.z += d.vz * STEP
      if (d.z < 0) { d.life = 0; if (d.r > 2.4) press(d.x, d.y, 8, -d.r * .55, .10) }
    }
    drops = drops.filter(d => d.life > 0)
  }

  // push the surface down (or up) in a round place, and leave foam there
  function press(px, py, r, force, white) {
    const x0 = Math.max(0, Math.floor((px - r) / CELL)), x1 = Math.min(nx - 1, Math.ceil((px + r) / CELL)), y0 = Math.max(0, Math.floor((py - r) / CELL)), y1 = Math.min(ny - 1, Math.ceil((py + r) / CELL))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x * CELL - px, y * CELL - py) / r
      if (d >= 1) continue
      const k = (1 + Math.cos(d * Math.PI)) / 2
      speed[y * nx + x] += force * k
      foam[y * nx + x] = Math.min(1.1, foam[y * nx + x] + white * k)
    }
  }
  function ring(px, py, r, force, white) {
    const far = r * 1.5
    for (let y = Math.max(0, Math.floor((py - far) / CELL)); y <= Math.min(ny - 1, (py + far) / CELL); y++) for (let x = Math.max(0, Math.floor((px - far) / CELL)); x <= Math.min(nx - 1, (px + far) / CELL); x++) {
      const k = Math.exp(-(((Math.hypot(x * CELL - px, y * CELL - py) - r) / (r * .22)) ** 2))
      speed[y * nx + x] += force * k
      foam[y * nx + x] = Math.min(1.1, foam[y * nx + x] + white * k)
    }
  }
  function splash(t, power) {
    press(t.x, t.y, t.r * 1.15, -9 * power, .5 * power)
    ring(t.x, t.y, t.r * 1.25, 6.5 * power, .95 * power)
    for (let i = 0; i < 54 * power; i++) {
      const a = Math.random() * Math.PI * 2, s = .35 + Math.random() ** 2 * .9
      drops.push({ x: t.x + Math.cos(a) * t.r * 1.05, y: t.y + Math.sin(a) * t.r * 1.05, z: 2, vx: Math.cos(a) * 250 * s * power, vy: Math.sin(a) * 250 * s * power, vz: (230 + Math.random() * 330) * power, r: 1.4 + Math.random() ** 3 * 6.5, life: 1 })
    }
  }
  const sample = (x, y) => {
    const i = clamp(Math.round(y / CELL), 1, ny - 2) * nx + clamp(Math.round(x / CELL), 1, nx - 2)
    return [high[i], (high[i + 1] - high[i - 1]) / (CELL * 2), (high[i + nx] - high[i - nx]) / (CELL * 2)]
  }

  function move(t) {
    if (t.wait > 0) return void (t.wait = Math.max(0, t.wait - STEP))
    t.age += STEP
    if (t.state === 'fall') {
      t.show = clamp(t.age / .06)
      t.vz -= 2100 * STEP
      t.z += t.vz * STEP
      if (t.z <= 0) { t.state = 'dive'; t.vz = -330; t.age = 0; splash(t, t.good ? 1 : .85); t.good && onFloat && queueMicrotask(() => onFloat(t.file)) }
      return
    }
    if (t.state === 'dive') {                                 // under for a moment, then the water pushes it up
      const deep = Math.min(w, h) * .40
      t.vz += (-t.z * 26 - t.vz * 2.6 + (t.good ? 60 : 420)) * STEP
      t.z = Math.max(-deep * .8, t.z + t.vz * STEP)
      if (t.z >= -1 && t.age > .1) {
        if (t.good) { t.state = 'float'; t.z = 0; t.age = 0; ring(t.x, t.y, t.r * 1.1, 3.2, .45); press(t.x, t.y, t.r, 2.6, .12) }
        else {
          t.state = 'out'; t.away = true; t.z = 1; t.vz = 860; t.age = 0; splash(t, 1.1)
          const side = t.x > w / 2 ? 1 : -1; t.vx = side * (320 + 60 * Math.random()); t.vy = -210; t.spin = -side * 7
        }
      }
      return
    }
    if (t.state === 'out') {
      t.vz -= 1500 * STEP
      t.x += t.vx * STEP; t.y += t.vy * STEP; t.z += t.vz * STEP; t.a += t.spin * STEP
      t.show = clamp((.85 - t.age) / .25)
      if (Math.random() < .35) drops.push({ x: t.x + (Math.random() - .5) * t.r, y: t.y + (Math.random() - .5) * t.r, z: t.z, vx: t.vx * .4, vy: t.vy * .4, vz: 0, r: 1 + Math.random() * 3, life: 1 })
      if (t.age > .85) { t.over = true; onReject?.(t.file) }
      return
    }
    if (t.state === 'sink') {
      t.vz -= 260 * STEP; t.z += t.vz * STEP; t.a += t.spin * STEP
      const deep = Math.min(w, h) * .40
      t.show = clamp(1.25 + t.z / deep)
      if (t.z < -deep) t.over = true
      return
    }
    // floating: it drifts, turns, leans with the waves, and makes small waves itself
    const [, sx, sy] = sample(t.x, t.y), time = now() / 1000, q = t.seed
    if (grabbed?.t === t) {
      t.vx += ((grabbed.x - t.x) * 60 - t.vx * 9) * STEP; t.vy += ((grabbed.y - t.y) * 60 - t.vy * 9) * STEP
    } else {
      t.vx += (-sx * 900 + Math.sin(time * .5 + q) * 9 - t.vx * .75) * STEP
      t.vy += (-sy * 900 + Math.cos(time * .43 + q * 2) * 9 - t.vy * .75) * STEP
    }
    t.spin += (Math.sin(time * .37 + q * 3) * .10 - (t.a - t.rest) * .12 + (t.vx * sy - t.vy * sx) * .02 - t.spin * .9) * STEP
    t.x += t.vx * STEP; t.y += t.vy * STEP; t.a += t.spin * STEP
    const edge = t.r * 1.24
    if (t.x < edge) { t.x = edge; t.vx = Math.abs(t.vx) * .5 } if (t.x > w - edge) { t.x = w - edge; t.vx = -Math.abs(t.vx) * .5 }
    if (t.y < edge) { t.y = edge; t.vy = Math.abs(t.vy) * .5 } if (t.y > h - edge) { t.y = h - edge; t.vy = -Math.abs(t.vy) * .5 }
    const lean = (s, v, i) => clamp(s * 2.2 + Math.sin(time * 1.35 + q * 5 + i) * .055 - v * .0006, -.3, .3)
    t.tx += (lean(sx, t.vx, 0) - t.tx) * .07; t.ty += (lean(sy, t.vy, 2) - t.ty) * .07
    const v = Math.hypot(t.vx, t.vy)
    if (v > 14) press(t.x + t.vx / v * t.r * .8, t.y + t.vy / v * t.r * .8, t.r * .5, v * .0010, 0)
    if (Math.random() < .02) ring(t.x, t.y, t.r * 1.05, .28, 0)
  }
  function meet(a, b) {
    if (a.state !== 'float' || b.state !== 'float') return
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, gap = (a.r + b.r) * 1.13 - d
    if (gap <= 0) return
    const k = gap * 14 * STEP; a.vx -= dx / d * k; a.vy -= dy / d * k; b.vx += dx / d * k; b.vy += dy / d * k
  }

  function tick() {
    const t = now()
    spare = Math.min(.05, spare + (t - last) / 1000)
    last = t
    while (spare >= STEP) { simulate(); spare -= STEP }
    things = things.filter(t => !t.over)
    draw()
    frame = seen ? requestAnimationFrame(tick) : 0
  }
  const run = () => { if (frame || still) return; last = now(); frame = requestAnimationFrame(tick) }

  const fits = file => !accept.trim() || accept.split(',').some(rule => {
    rule = rule.trim().toLowerCase()
    return rule[0] === '.' ? file.name.toLowerCase().endsWith(rule) : rule.endsWith('/*') ? file.type.startsWith(rule.slice(0, -1)) : file.type === rule
  })
  const inside = (x, y, m = 0) => { const b = zone.getBoundingClientRect(), k = w / b.width; return [clamp((x - b.left) * k, m, w - m), clamp((y - b.top) * k, m, h - m)] }

  const pool = {
    over(x, y) { const [px, py] = inside(x, y); hover = { k: hover?.k || 0, x: px, y: py, goal: 1 }; zone.toggleAttribute('data-over', true) },
    leave() { if (hover) hover.goal = 0; zone.removeAttribute('data-over') },
    async drop(files, x, y) {
      files = [...files]
      const good = files.filter(fits), bad = files.filter(f => !fits(f)), b = zone.getBoundingClientRect()
      pool.leave()
      onFiles?.(good, bad)
      const r = clamp(Math.min(w, h) * .19, 34, 96), show = files.slice(0, max)
      const [px, py] = inside(x ?? b.left + b.width / 2, y ?? b.top + b.height / 2)
      const pictures = await Promise.all(show.map(face))
      // the oldest ones make room
      const live = things.filter(t => t.state !== 'out'), extra = live.length + show.length - max
      live.slice(0, Math.max(0, extra)).forEach(t => t.over = true)
      things = things.filter(t => !t.over)
      const cols = Math.ceil(Math.sqrt(show.length * w / h)), rows = Math.ceil(show.length / cols), step = r * 2.5
      const mx = clamp(px, (cols * step) / 2, w - (cols * step) / 2), my = clamp(py, (rows * step) / 2, h - (rows * step) / 2)
      show.forEach((file, i) => {
        const slot = [...Array(MOST).keys()].find(k => !things.some(t => t.slot === k))
        if (slot === undefined) return
        gl.activeTexture(gl.TEXTURE1)
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, slot, CARD, CARD, 1, gl.RGBA, gl.UNSIGNED_BYTE, pictures[i])
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
        gl.activeTexture(gl.TEXTURE0)
        const cx = i % cols - (cols - 1) / 2, cy = Math.floor(i / cols) - (rows - 1) / 2, a = (Math.random() - .5) * .7
        const t = { file, slot, picture: pictures[i], good: fits(file), r, x: clamp(mx + cx * step + (Math.random() - .5) * r * .5, r, w - r), y: clamp(my + cy * step + (Math.random() - .5) * r * .5, r, h - r),
          z: 210, vz: 0, vx: cx * 34, vy: cy * 34, a, rest: a * .6, spin: 0, tx: 0, ty: 0, wait: i * .15, age: 0, show: 0, seed: Math.random() * 9, state: 'fall' }
        if (still) { Object.assign(t, { z: 0, wait: 0, show: 1, state: 'float' }); t.good ? onFloat?.(file) : onReject?.(file); if (!t.good) return }
        things.push(t)
      })
      still && draw()
    },
    sink() {
      if (still) { things = []; return draw() }
      things.filter(t => t.state === 'float').forEach((t, i) => setTimeout(() => { t.state = 'sink'; t.z = -1.5; t.vz = -40; t.spin = (Math.random() - .5) * 1.2; press(t.x, t.y, t.r * 1.1, -4, .3) }, i * 110))
    },
    stop() {
      cancelAnimationFrame(frame)
      seen = false
      watch.disconnect(); look.disconnect()
      for (const name in events) zone.removeEventListener(name, events[name])
      canvas.remove(); air.remove(); input.remove()
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }

  let pushed = false
  const events = {
    dragenter: e => e.preventDefault(),
    dragover: e => { e.preventDefault(); pool.over(e.clientX, e.clientY) },
    dragleave: e => { if (!zone.contains(e.relatedTarget)) pool.leave() },
    drop: e => { e.preventDefault(); pool.drop(e.dataTransfer.files, e.clientX, e.clientY) },
    pointerdown: e => {
      const [x, y] = inside(e.clientX, e.clientY)
      pushed = false
      const t = things.findLast(t => t.state === 'float' && Math.hypot(t.x - x, t.y - y) < t.r * 1.15)
      if (t) { grabbed = { t, x, y }; pushed = true; zone.setPointerCapture?.(e.pointerId) }
    },
    pointermove: e => {
      const [x, y] = inside(e.clientX, e.clientY)
      if (grabbed) { grabbed.x = x; grabbed.y = y }
      const v = Math.min(900, Math.hypot(e.movementX, e.movementY) * 45)
      if (v > 20) wake = { x, y, v: Math.max(v, wake?.v || 0) }
    },
    pointerup: () => { grabbed = null }, pointercancel: () => { grabbed = null },
    click: e => { if (e.target !== input && !pushed) input.click() },
    keydown: e => { if (e.target === zone && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); input.click() } }
  }
  for (const name in events) zone.addEventListener(name, events[name])
  input.onchange = () => { pool.drop(input.files); input.value = '' }
  run()
  return pool
}

// a square picture of a file: the photo itself, or its extension
async function face(file) {
  const c = document.createElement('canvas'), x = c.getContext('2d')
  c.width = c.height = CARD
  x.fillStyle = '#fff'
  x.fillRect(0, 0, CARD, CARD)
  if (file.type.startsWith('image/')) try {
    const url = URL.createObjectURL(file), i = new Image
    i.src = url
    await i.decode()
    const s = Math.min(i.naturalWidth, i.naturalHeight)
    x.imageSmoothingQuality = 'high'
    x.drawImage(i, (i.naturalWidth - s) / 2, (i.naturalHeight - s) / 2, s, s, 0, 0, CARD, CARD)
    URL.revokeObjectURL(url)
    return c
  } catch {}
  x.fillStyle = '#15161a'
  x.font = `680 ${CARD * .27}px system-ui,sans-serif`
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText((file.name.split('.').pop() || 'file').slice(0, 4).toUpperCase(), CARD / 2, CARD / 2)
  return c
}

function rgb(color) {
  const c = document.createElement('canvas').getContext('2d')
  c.fillStyle = color
  c.fillRect(0, 0, 1, 1)
  return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255)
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
