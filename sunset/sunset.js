/*
  sunset.js: a dark mode switch. The sun sets, and the light on your whole page goes down with it.
  No dependencies, no image files. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    import { sunset } from './sunset.js'

    const sun = sunset(document.querySelector('#theme'), {      // an empty button, sized with css (about 2:1)
      dark: false,                                              // where to start
      time: 2600,                                               // how long the sunset takes, ms
      onChange: dark => document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    })
    sun.dark = true                                             // set it from code

  onChange is called in the darkest moment, so nobody sees the colors jump.
  Click it, drag the sun, or use Space and the arrow keys.
  Every element with a background throws a shadow. Nothing to mark up.
*/
const BOXES = 56, FLIP = .8
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const NOISE = `
  float hash(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  float layers(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.; a *= .5; } return s; }
`

// The switch: sky, sun, sea, stars and the moon in one small picture
const SKY = `#version 300 es
  precision highp float;
  uniform vec2 size; uniform float t, time; out vec4 color;
  ${NOISE}
  float bell(float x) { return exp(-x * x); }
  void main() {
    vec2 q = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size.y; float wide = size.x / size.y, px = 1. / size.y;
    vec2 e = abs(q - vec2(wide, 1) * .5) - vec2(wide, 1) * .5 + .5;
    float edge = length(max(e, 0.)) - .5, shape = smoothstep(px, -px, edge);
    if (shape <= 0.) { color = vec4(0); return; }
    float gold = bell((t - .48) / .20), dusk = bell((t - .68) / .13), night = smoothstep(.62, .86, t), sea = .70;
    vec2 sun = vec2(mix(.5, wide - .72, smoothstep(0., .85, t)), mix(.46, 1.02, pow(smoothstep(.12, .82, t), 1.35)));
    vec2 moon = vec2(wide - .5, mix(1.25, .46, smoothstep(.80, 1., t)));
    float y = q.y / sea;
    vec3 top = mix(vec3(.13, .47, .93), vec3(.20, .24, .55), max(gold, dusk) * .9), low = mix(vec3(.55, .82, 1.), vec3(1., .60, .26), gold);
    low = mix(low, vec3(.98, .33, .26), dusk); top = mix(top, vec3(.012, .02, .07), night); low = mix(low, vec3(.05, .08, .20), night);
    vec3 sky = mix(top, low, pow(clamp(y, 0., 1.), 1.5));
    float d = distance(q, sun);
    vec3 heat = mix(mix(vec3(1., .97, .80), vec3(1., .72, .28), gold), vec3(1., .36, .16), dusk);
    sky += heat * (.42 * exp(-d * 3.2) + .30 * exp(-d * 9.)) * (1. - night);
    // clouds are lit from below when the sun is low
    float cloud = smoothstep(.50, .78, layers(vec2(q.x * 2.2 - time * .015, q.y * 7.5)) + .10 * bell((q.y - .36) / .2)) * smoothstep(sea, .3, q.y);
    sky = mix(sky, mix(mix(vec3(1.), vec3(1., .62, .42), gold), vec3(.95, .30, .36), dusk) * (1. - night * .93), cloud * (.62 - .34 * night));
    // stars
    vec2 g = q * 15.; vec2 cell = floor(g); float h = hash(cell);
    vec2 s = fract(g) - .5 - (vec2(h, fract(h * 17.)) - .5) * .7;
    sky += vec3(.9, .95, 1.) * step(.62, h) * smoothstep(.13, .0, length(s)) * smoothstep(.72, .95, t) * (.55 + .45 * sin(time * 1.7 + h * 50.)) * smoothstep(sea, sea * .7, q.y);
    // the sun, squashed near the horizon as the real one
    vec2 k = (q - sun) * vec2(1., 1. + .16 * smoothstep(.45, .8, sun.y)); float r = length(k), R = .315;
    float disc = smoothstep(px, -px, r - R);
    vec3 face = heat * (1.05 - .20 * smoothstep(.0, 1., (k.y + R) / (2. * R)) * (gold + dusk));
    face += vec3(1., .95, .8) * .35 * bell(length(k + vec2(.10, .12)) / .17) * (1. - dusk) + .30 * bell((r - R + .02) / .018) * vec3(1., .9, .7);
    sky = mix(sky, face, disc * (1. - night));
    // the moon
    vec2 m = (q - moon) / .315; float mr = length(m), z = sqrt(max(0., 1. - mr * mr));
    float crater = 0.; vec2 at[4] = vec2[4](vec2(-.30, -.28), vec2(.34, .10), vec2(-.12, .44), vec2(.10, -.62)); float cr[4] = float[4](.24, .30, .17, .13);
    for (int i = 0; i < 4; i++) { vec2 c = m - at[i]; float l = length(c) / cr[i]; crater += (smoothstep(1., .82, l) * .20 - bell((l - 1.) / .13) * .13 * dot(normalize(c + .001), vec2(-.6, -.7))); }
    vec3 stone = vec3(.93, .94, .97) * (.44 + .62 * clamp(dot(vec3(m, z), normalize(vec3(-.55, -.5, .65))), 0., 1.)) - crater * .55 - (layers(m * 3.5) - .5) * .13;
    sky += vec3(.55, .66, 1.) * .22 * exp(-max(mr - 1., 0.) * 1.6) * night;
    sky = mix(sky, stone, smoothstep(px * 3., -px * 3., mr - 1.) * night);
    // the sea mirrors all of it, broken into ripples
    if (q.y > sea) {
      float deep = (q.y - sea) / (1. - sea), wave = noise(vec2(q.x * 5., deep * 13. - time * .8) * vec2(1. , 1.)) - .5;
      vec3 water = mix(low * .82, top * .55, pow(deep, .7));
      vec2 lamp = mix(sun, moon, night); vec3 glow = mix(heat, vec3(.75, .82, 1.) * .9, night);
      float path = bell((q.x - lamp.x + wave * .16) / (.10 + deep * .24)), chop = smoothstep(.36, .66, noise(vec2(q.x * 4., q.y * 46. - time * 1.6)));
      water += glow * path * (.25 + chop * .95) * (night > .5 ? smoothstep(.85, 1., t) : 1.);
      sky = mix(water, vec3(1.), .10 * bell(deep / .06) * (1. - night));
    }
    // a glass cover: dark lip on top, light on the bottom edge
    sky *= 1. - .42 * bell((edge + .015) / .035) * smoothstep(.75, 0., q.y);
    sky += vec3(1.) * .28 * bell((edge + .018) / .012) * smoothstep(.55, 1., q.y);
    sky += .10 * smoothstep(-.07, -.10, edge) * smoothstep(.34, .06, q.y) * smoothstep(-.20, -.10, -abs(q.x - wide * .5) / wide + .28);
    color = vec4(clamp(sky, 0., 1.) * shape, shape);
  }`

// The light on the page. This layer is multiplied with everything under it.
const PAGE = `#version 300 es
  precision highp float;
  uniform vec2 size, sun; uniform float t, dpr; uniform vec4 hole; uniform int count; uniform vec4 rect[${BOXES}]; uniform vec2 rise[${BOXES}]; out vec4 color;
  ${NOISE}
  float bell(float x) { return exp(-x * x); }
  float box(vec2 p, vec4 r, float round) { vec2 d = abs(p - r.xy) - r.zw + round; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - round; }
  void main() {
    vec2 p = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
    float low = smoothstep(0., .74, t), d = distance(p, sun), far = d / length(size);
    // the lower the sun, the longer the shadows
    float slope = mix(.5, 30., pow(low, 3.4));
    vec2 way = normalize(sun - p + .001), side = vec2(-way.y, way.x);
    float mine = 0.;
    for (int i = 0; i < count; i++) if (box(p, rect[i], rise[i].y) < 0.) mine = max(mine, rise[i].x);
    float shade = 0., sky = 1., lip = 0.;
    for (int i = 0; i < count; i++) {
      float h = rise[i].x - mine; vec4 r = rect[i];
      if (h <= .5) { if (abs(rise[i].x - mine) < .5) { float b = box(p, r, rise[i].y); vec2 n = vec2(box(p + vec2(1, 0), r, rise[i].y) - b, box(p + vec2(0, 1), r, rise[i].y) - b); lip = max(lip, step(b, 0.) * smoothstep(-2.2, -.4, b) * max(0., dot(n, way))); } continue; }
      // walk towards the sun: does this plate stand in the way, and is it tall enough?
      vec2 c = r.xy - p, core = r.zw - rise[i].y; float reach = h * slope;
      float across = dot(c, side), out_ = abs(across) - dot(core, abs(side)) - rise[i].y;
      float close = box(p, r, rise[i].y);
      sky *= 1. - .25 * smoothstep(h, -h * .5, close);
      if (dot(c, way) + dot(core, abs(way)) + rise[i].y < 0. || close > reach * 1.15 + 3. || out_ > .8 + reach * .1) continue;
      // the shadow is the plate dragged along the light: find where on that way we are deepest inside it
      float a = 0., z = min(reach, d);
      for (int k = 0; k < 9; k++) { float u = mix(a, z, .36), v = mix(a, z, .64); if (box(p + way * u, r, rise[i].y) < box(p + way * v, r, rise[i].y)) z = v; else a = u; }
      float near = (a + z) * .5, deep = box(p + way * near, r, rise[i].y), soft = .7 + near * .10;
      shade = max(shade, smoothstep(soft, -soft, deep) * smoothstep(.5, 3., near));
    }
    vec3 day = vec3(1.), gold = vec3(1.06, .84, .56), red = vec3(.98, .47, .27), blue = vec3(.20, .17, .34);
    vec3 lit = mix(day, gold, smoothstep(.08, .42, t)); lit = mix(lit, red, smoothstep(.40, .60, t)); lit = mix(lit, blue, smoothstep(.58, .71, t));
    vec3 dim = mix(vec3(.80, .82, .87), vec3(.52, .44, .50), smoothstep(.08, .42, t)); dim = mix(dim, vec3(.36, .22, .36), smoothstep(.40, .60, t)); dim = mix(dim, blue * .86, smoothstep(.58, .71, t));
    // near the sun the page is brighter, the far corner falls into dusk first
    lit *= 1. + (vec3(.34, .16, .02) * exp(-far * 3.4) - .34 * far) * bell((t - .5) / .26);
    vec3 c = mix(lit, dim, shade * smoothstep(0., .06, t)) * mix(1., sky, .75 * smoothstep(0., .1, t));
    c += lit * lip * .22 * low * (1. - shade);
    c *= mix(1., .06, smoothstep(.66, ${FLIP}, t));
    // after the change the page is dark by itself, and the light comes back from the moon outwards
    if (t > ${FLIP}) c = vec3(.80, .86, 1.) * smoothstep(0., .075, t - ${FLIP} - .11 * far) , c = mix(c, vec3(1), smoothstep(.10, .19, t - ${FLIP}));
    c = mix(c, vec3(1), smoothstep(1., -1., box(p, vec4(hole.xy, hole.zw), min(hole.z, hole.w))));
    color = vec4(clamp(c + (hash(gl_FragCoord.xy) - .5) / 160., 0., 1.), 1);
  }`

export function sunset(el, { dark = false, time = 2600, onChange, root = document.body } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, page = root === document.body
  const small = document.createElement('canvas'), wall = document.createElement('canvas')
  small.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none'
  wall.style.cssText = `position:${page ? 'fixed' : 'absolute'};inset:0;width:100%;height:100%;pointer-events:none;mix-blend-mode:multiply;z-index:2147483000;display:none`
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative'
  el.style.touchAction = 'none'
  el.setAttribute('role', 'switch')
  if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', 'Dark mode')
  el.append(small); root.append(wall)
  const S = context(small, SKY, true), P = context(wall, PAGE, false)
  let t = +dark, goal = t, now_ = dark, raf = 0, last = null, clock = 0, list = [], hold = null, moved = false, speed = 0, shown = false, dead = false

  const tell = () => el.setAttribute('aria-checked', goal > .5)
  tell()
  const go = to => { goal = to; tell(); if (calm) { t = to; flip() } wake() }
  function flip() { const d = t >= FLIP; if (d !== now_) { now_ = d; onChange?.(d); if (shown) measure() } }

  function measure() {
    const f = wall.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1)
    wall.width = Math.round(f.width * dpr); wall.height = Math.round(f.height * dpr)
    list = plates(root, e => e === wall || e === el, f, BOXES)
  }
  function size() { const b = el.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1); small.width = Math.round(b.width * dpr); small.height = Math.round(b.height * dpr); draw() }

  const down = e => { if (e.button) return; el.setPointerCapture?.(e.pointerId); hold = { x: e.clientX, t }; moved = false }
  const move = e => {
    if (!hold) return
    const w = el.getBoundingClientRect().width * .62, dx = e.clientX - hold.x
    if (Math.abs(dx) > 4) moved = true
    if (moved) { goal = clamp(hold.t + dx / w); wake() }
  }
  const up = () => { if (!hold) return; const was = moved; hold = null; if (was) go(goal > .5 ? 1 : 0) }
  const click = e => { if (moved && e.detail) { moved = false; return } go(goal > .5 ? 0 : 1) }
  const key = e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(0) }
  const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, click, keydown: key }
  for (const n in events) el.addEventListener(n, events[n])
  const resizer = new ResizeObserver(size); resizer.observe(el)

  function wake() { if (!raf && !dead) { last = null; raf = requestAnimationFrame(frame) } }
  function frame(now) {
    raf = 0
    const dt = last === null ? 1 / 60 : Math.min(.05, (now - last) / 1000)
    last = now; clock += dt
    if (hold && moved) t += (goal - t) * (1 - Math.exp(-dt * 16))
    else {
      // starts softly, stops softly, never slower than it has to be
      const full = 1000 / time * 1.35, want = Math.sign(goal - t) * Math.min(full, .06 + Math.abs(goal - t) * 5)
      speed += (want - speed) * (1 - Math.exp(-dt * 7)); const next = t + speed * dt
      t = goal > t ? Math.min(goal, next) : Math.max(goal, next)
      if (Math.abs(goal - t) < .0015) { t = goal; speed = 0 }
    }
    const busy = t > .001 && t < .999
    if (busy && !shown) { shown = true; wall.style.display = 'block'; measure() }
    flip()
    if (!busy && shown) { shown = false; wall.style.display = 'none' }
    draw()
    if (busy || t !== goal || hold) raf = requestAnimationFrame(frame)
  }
  function draw() {
    if (S && small.width) { const { gl, set } = S; gl.viewport(0, 0, small.width, small.height); set('size', small.width, small.height); set('t', t); set('time', clock + 3); gl.drawArrays(gl.TRIANGLES, 0, 3) }
    if (P && shown) {
      const { gl, set, at } = P, f = wall.getBoundingClientRect(), b = el.getBoundingClientRect(), x = b.left - f.left, y = b.top - f.top
      gl.viewport(0, 0, wall.width, wall.height)
      set('size', f.width, f.height); set('dpr', wall.width / f.width); set('t', t); set('sun', x + b.width * (.25 + .4 * clamp(t / .85)), y + b.height * (.4 + .4 * t))
      set('hole', x + b.width / 2, y + b.height / 2, b.width / 2, b.height / 2)
      gl.uniform1i(at('count'), list.length); gl.uniform4fv(at('rect[0]'), new Float32Array(list.flatMap(r => r.slice(0, 4)))); gl.uniform2fv(at('rise[0]'), new Float32Array(list.flatMap(r => [r[4] * 9, r[5]])))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
  }
  function stop() { dead = true; cancelAnimationFrame(raf); resizer.disconnect(); for (const n in events) el.removeEventListener(n, events[n]); small.remove(); wall.remove() }
  return { get dark() { return goal > .5 }, set dark(v) { go(+v) }, stop }
}

function context(canvas, code, alpha) {
  const gl = canvas.getContext('webgl2', { alpha, antialias: false, premultipliedAlpha: true })
  if (!gl) return null
  const set = shader(gl, code), program = gl.getParameter(gl.CURRENT_PROGRAM), at = {}
  return { gl, set, at: name => at[name] ??= gl.getUniformLocation(program, name) }
}

// Everything on the page that has its own background: [centre x, centre y, half width, half height, level, radius]
function plates(scope, skip, frame, limit) {
  const out = [], walk = (el, level) => {
    if (skip(el) || el.tagName === 'STYLE' || el.tagName === 'SCRIPT') return
    const css = getComputedStyle(el), b = el.getBoundingClientRect()
    if (css.visibility === 'hidden' || css.display === 'none' || +css.opacity < .05) return
    const solid = el.tagName === 'IMG' || el.tagName === 'VIDEO' || css.backgroundImage !== 'none' || !/, 0\)$|transparent/.test(css.backgroundColor)
    if (solid && b.width > 8 && b.height > 8 && b.width * b.height < frame.width * frame.height * .6 && b.bottom > frame.top && b.top < frame.bottom) {
      level++
      out.push([b.left - frame.left + b.width / 2, b.top - frame.top + b.height / 2, b.width / 2, b.height / 2, level, Math.min(parseFloat(css.borderTopLeftRadius) || 0, b.height / 2, b.width / 2)])
    }
    if (el.tagName !== 'svg') for (const c of el.children) walk(c, level)
  }
  for (const c of scope.children) walk(c, 0)
  return out.sort((a, b) => b[2] * b[3] - a[2] * a[3]).slice(0, limit)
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
