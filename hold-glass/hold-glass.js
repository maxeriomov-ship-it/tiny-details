/*
  hold-glass.js: a glass button you have to hold. It cracks under the finger, and shatters when time is up.
  No dependencies. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    import { holdToBreak } from './hold-glass.js'

    const glass = holdToBreak(button, {
      time: 1400,                                  // how long to hold, ms
      onBreak: () => deleteProject()               // called once, the moment it breaks
    })
    glass.reset()                                  // whole again
    glass.stop()                                   // take the effect off

  Let go early and the cracks close. Holding Space or Enter works too.
*/
const now = () => performance.now()
const clamp = t => Math.min(1, Math.max(0, t))
const THICK = 8

// Every piece is a solid prism: a front with the picture, a back and cut sides. All of them fly in one draw call.
const SHARD = `#version 300 es
  in vec3 pos, nor; in vec2 mid, rim; in vec4 luck, edge; in float turnedAway;
  uniform vec2 page, hit; uniform vec4 box; uniform float fly, reach;
  out vec3 at, face; out vec2 cut; out float loose, fade; flat out vec4 own, side; flat out vec3 flat_; flat out vec2 heart; flat out float hidden;
  vec3 turn(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
  void main() {
    at = pos; own = luck; side = edge; cut = rim; heart = mid; flat_ = nor; hidden = turnedAway;
    vec2 away = mid - hit; float d = length(away) + 1.; bool dust = luck.x > 1.;
    loose = smoothstep(reach + 6., reach - 70., d);
    vec3 v = vec3(pos.xy - mid, pos.z), n = nor;
    vec3 axis = normalize(vec3(luck.y - .5, fract(luck.x * 7.13) - .5, (luck.z - .5) * .5) + .0001);
    // still in the frame: a cracked piece leans a hair, and its reflections move
    float lean = loose * (luck.w - .5) * .10;
    // flying: pushed from the finger, spun, slowed by air, pulled down
    float t = max(0., fly - d * .00030), drag = (1. - exp(-t * 2.4)) / 2.4;
    float light = dust ? 1.9 : mix(1.25, .62, clamp(edge.w, 0., 1.));
    vec3 way = vec3(away / d * (430. / (1. + d * .006)) * (.45 + fract(luck.x * 3.7)) + vec2((luck.y - .5) * 240., -190. - 300. * luck.z), 60. + 620. * luck.w) * light;
    float spin = lean + (dust ? 9. : 2.2 + 5. * fract(luck.w * 5.1)) * (1. - exp(-t * 1.3)) * 1.6 * sign(luck.y - .5);
    v = turn(v, axis, spin); n = turn(n, axis, spin);
    v += vec3(mid, 0) + way * drag + vec3(0, 760. * t * t, 0);
    if (dust && fly <= 0.) v = vec3(-9999);
    face = n;
    vec2 centre = box.xy + box.zw * .5, p = v.xy + box.xy;
    p = centre + (p - centre) * (1100. / max(260., 1100. - v.z));
    fade = 1. - smoothstep(1.25, 1.75, fly);
    vec2 c = p / page * 2. - 1.;
    gl_Position = vec4(c.x, -c.y, -v.z / 3000., 1);
  }`
const GLASS = `#version 300 es
  precision highp float;
  uniform sampler2D picture; uniform vec2 hit; uniform vec4 box; uniform float reach, fly, press; uniform vec3 tint;
  in vec3 at, face; in vec2 cut; in float loose, fade; flat in vec4 own, side; flat in vec3 flat_; flat in vec2 heart; flat in float hidden; out vec4 color;
  float hash(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  float layers(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.; a *= .5; } return s; }
  // a photo studio: a big soft window above, a strip on the side, a dim floor
  vec3 studio(vec3 r) {
    float window = smoothstep(.34, .10, max(abs(r.x + .34) * .8, abs(r.y + .62)));
    float strip = smoothstep(.10, .02, abs(r.x - .72 + r.y * .12)) * smoothstep(.85, .2, abs(r.y));
    float sky = smoothstep(.5, -1., r.y);
    return vec3(.05, .055, .07) + vec3(.30, .33, .40) * sky * sky + vec3(1.9, 1.85, 1.75) * window + vec3(1.15, 1.2, 1.35) * strip;
  }
  void main() {
    vec3 n = normalize(face), eye = vec3(0, 0, 1);
    // glass is clear, so every piece is drawn twice: first its far walls, then the near ones
    if (hidden > .5 ? n.z >= 0. : n.z < 0. && own.x <= 1.) discard;
    float air = smoothstep(0., .10, fly - distance(heart, hit) * .00030), d = distance(at.xy, hit);
    vec4 c;
    if (abs(flat_.z) > .5) {
      bool back = n.z < 0.; if (back) n = -n;
      // the picture is painted on the back of the glass, so a tilted piece shows it shifted
      vec2 lens = (own.yw - .5) * 7. * loose + (at.xy - heart) * .02 * loose;
      vec2 uv = (at.xy + lens) / box.zw;
      c = texture(picture, clamp(uv, 0., 1.));
      c.r = mix(c.r, texture(picture, clamp((at.xy + lens * 1.35) / box.zw, 0., 1.)).r, loose);
      c.b = mix(c.b, texture(picture, clamp((at.xy + lens * .65) / box.zw, 0., 1.)).b, loose);
      vec4 calm = texture(picture, at.xy / box.zw);
      c = mix(calm, c, c.a * loose);                      // nothing to see past the rounded corners
      float ink = calm.a;
      // broken glass is never flat: a slow bend over the piece and shell marks near its edges
      vec2 bend = (at.xy - heart) * .0042 + (vec2(noise(at.xy * .035 + own.xy * 40.), noise(at.xy * .035 + 60. + own.zw * 40.)) - .5) * .16;
      vec3 m = normalize(n + vec3(bend, 0) * max(loose, air));
      vec3 r = reflect(-eye, m);
      float fres = .05 + .95 * pow(1. - clamp(m.z, 0., 1.), 4.);
      vec3 seen = studio(r), through = studio(refract(-eye, m, .66) * vec3(1.9, 1.9, 1));
      vec3 body = c.rgb;
      body = mix(body, body * (.86 + through * .50) + tint * .10, air);
      if (back) body = body * .55 + tint * .10;
      body *= 1. + dot(m.xy, vec2(-.6, -.9)) * .9 * max(loose, air);
      body += ink * seen * (fres + .07) * max(loose * .7, air);
      // letters stay solid, the red glass around them turns clear in the air
      float paint = smoothstep(.45, .8, min(c.g, c.b));
      float clear = mix(mix(.50, .72, noise(at.xy * .02 + own.xy * 9.)), .92, max(paint, clamp(dot(seen, vec3(.30)) * (fres * 3. + .25), 0., 1.)));

      // cracks. side: direction of the crack plane, how wide it looks, a number of its own
      float grown = smoothstep(reach + 2., reach - 26., d + (side.z - .5) * 60. * smoothstep(0., 90., d));
      // cross cracks open later than the long ones
      grown *= smoothstep(cut.x > 1.5 ? .15 + side.z * 1.1 : -1., cut.x > 1.5 ? .40 + side.z * 1.1 : 0., pow(clamp((reach - d) / 130., 0., 2.), .7));
      float seam = min(cut.x, 1.) * grown, wide = mix(1.5, 10., side.z * side.z) * smoothstep(0., 34., d + 8.) * smoothstep(reach + 4., reach - 90., d);
      wide *= .55 + .75 * noise(at.xy * .05 + own.xy * 20.);
      // the wall of the crack going down through the glass: bright where it meets the light, dark where it does not
      float wall = seam * smoothstep(wide, wide * .55, cut.y), deep = clamp(cut.y / max(wide, .1), 0., 1.);
      vec2 q = vec2(dot(at.xy, vec2(-side.y, side.x)), cut.y);
      float shell = noise(vec2(q.x * .20 + side.z * 50., q.y * .35)) * .6 + noise(vec2(q.x * .9 + q.y * .5, side.z * 90.)) * .4;
      vec3 wn = normalize(vec3(side.xy * (.75 + .5 * shell), .35 + shell * .5));
      vec3 lit = studio(reflect(-eye, wn)) * .75 + studio(wn * vec3(1, 1, -1)) * .35;
      vec3 crack = mix(tint, vec3(1), .30) * .55 + lit * .9;
      body = mix(body, crack, wall * (1. - deep * .85) * (.30 + .55 * shell));
      // the line itself: light catches the sharp lip, a hair of shadow sits next to it
      float shine = clamp(dot(side.xy, vec2(-.5, -.86)) * .5 + .55, 0., 1.);
      body *= 1. - seam * .22 * smoothstep(3.2, .8, cut.y);
      body = mix(body, vec3(1., .985, .97) * (.75 + .5 * shine), seam * smoothstep(1.0, .2, cut.y) * (.55 + .45 * shine));
      body += tint * seam * exp(-cut.y / 9.) * .22;

      // the crushed spot right under the finger
      float dent = smoothstep(26., 4., d + (noise(at.xy * .22) - .5) * 22.) * smoothstep(0., 40., reach);
      float grit = noise(at.xy * .55) * .55 + noise(at.xy * 1.4 + 9.) * .45;
      body = mix(body, vec3(1., .97, .95) * (.35 + grit * .95), dent * smoothstep(.25, .75, grit) * .80);
      body += ink * tint * exp(-d * d / 3600.) * .35 * press * (1. - air);
      c = vec4(body * (ink > .5 ? 1. : ink), ink);
      c *= mix(1., back ? .35 : clear, air);
    } else {
      // a cut side: thick glass seen along its edge, saturated and bright
      float run = dot(at.xy, vec2(-flat_.y, flat_.x)), z = -at.z / ${THICK}.;
      float shell = noise(vec2(run * .16 + own.x * 30., z * 3.)) * .6 + noise(vec2(run * .5 + z * 4., own.y * 60.)) * .4;
      vec3 m = normalize(n + vec3(shell - .5, .5 - shell, shell - .5) * .7);
      vec3 r = reflect(-eye, m);
      float glow = smoothstep(1., 0., abs(z - .4) * 1.4);
      vec3 wall = tint * (.40 + .95 * glow * shell) + vec3(1., .75, .68) * pow(shell, 3.) * glow * .55 + studio(r) * (.45 + .5 * shell) + studio(m) * tint * .5;
      c = vec4(wall, 1) * (hidden > .5 ? .55 : .86);
    }
    if (own.x > 1.) c = vec4(mix(tint * .9 + .1, vec3(1.), .35) * (.25 + 1.4 * studio(reflect(-eye, n)) + studio(n) * .5), .9);
    color = c * fade;
  }`

export function holdToBreak(button, { time = 1400, onBreak } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  let shot, stage, count, frame, last, at = 0, shown = 0, press_ = 0, holding = false, fly = 0, broken = false, wide = 0, small, lit = false
  const saved = { touchAction: button.style.touchAction, userSelect: button.style.userSelect }
  button.style.touchAction = 'manipulation'
  button.style.userSelect = button.style.webkitUserSelect = 'none'
  const ready = () => shot ||= snapshot(button, button.getBoundingClientRect())
  const old = new ResizeObserver(() => { if (!frame) shot = null })
  old.observe(button)
  if (!calm) (self.requestIdleCallback || setTimeout)(() => { stage ||= studio(); ready() })

  async function press(x, y) {
    if (broken || holding) return
    holding = true
    if (frame) return
    frame = -1
    if (!calm) {
      const picture = await ready()
      const b = button.getBoundingClientRect()
      build(picture, b, x ?? b.width / 2, y ?? b.height / 2)
    }
    last = now()
    frame = requestAnimationFrame(tick)
  }
  const free = () => { holding = false }

  const events = {
    pointerdown: e => {
      if (e.button) return
      button.setPointerCapture?.(e.pointerId)
      const b = button.getBoundingClientRect()
      press(e.clientX - b.left, e.clientY - b.top)
    },
    pointerup: free, pointercancel: free, blur: free,
    contextmenu: e => e.preventDefault(),
    keydown: e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press() } },
    keyup: free
  }
  for (const name in events) button.addEventListener(name, events[name])

  function build({ picture, ratio }, b, x, y) {
    const w = b.width, h = b.height, radius = Math.min(parseFloat(getComputedStyle(button).borderTopLeftRadius) || 0, w / 2, h / 2)
    wide = Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y)) + 60
    const data = shatter(w, h, radius, x, y, wide)
    count = data.length / 19
    stage ||= studio()
    const { gl, canvas, set } = stage
    canvas.width = innerWidth * ratio
    canvas.height = innerHeight * ratio
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    // the colour of the glass is the average colour of the button
    small = document.createElement('canvas'); small.width = small.height = 1
    const c = small.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(picture, picture.width * .02, picture.height * .3, picture.width * .1, picture.height * .4, 0, 0, 1, 1)
    set('tint', ...[...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255))
    gl.viewport(0, 0, canvas.width, canvas.height)
    set('page', innerWidth, innerHeight)
    set('hit', x, y)
    lit = true
    document.body.append(canvas)
    draw()                      // the real button stays underneath until it breaks
  }

  function draw() {
    const { gl, set } = stage, b = button.getBoundingClientRect()
    set('box', b.left, b.top, b.width, b.height)
    set('reach', shown > .002 ? 6 + wide * shown : -200)
    set('fly', fly)
    set('press', press_)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, count)
  }

  function tick() {
    const t = now(), dt = Math.min(50, t - last)
    last = t
    if (broken) {
      // a sharp burst, a breath in slow motion, then gravity takes over
      const slow = .34 + .66 * Math.exp(-((fly / .12) ** 2)) + .80 * clamp((fly - .30) / .35) ** 2
      fly += dt / 1000 * slow
    } else at = clamp(at + (holding ? dt / time : -dt / 520))
    press_ += ((holding ? 1 : 0) - press_) * Math.min(1, dt / 90)
    // cracks run fast at first, crawl, and run again just before the end
    const goal = at && (.30 * (1 - Math.exp(-at * 9)) + .30 * at + .40 * at ** 4)
    shown += (goal - shown) * Math.min(1, dt / 45)
    if (at === 1 && !broken) {
      broken = true
      holding = false
      navigator.vibrate?.([14, 30, 26])
      button.style.visibility = 'hidden'
      onBreak?.()
    }
    if (lit) draw()
    else button.style.opacity = 1 - at * .7
    if (broken ? fly < 1.75 && lit : at > 0 || holding || press_ > .02 || shown > .004) return frame = requestAnimationFrame(tick)
    frame = 0
    clear()
  }

  function clear() {
    stage?.canvas.remove()
    lit = false
    shown = press_ = 0
    button.style.opacity = ''
  }

  return {
    reset() {
      cancelAnimationFrame(frame)
      frame = at = fly = 0
      broken = holding = false
      clear()
      button.style.visibility = ''
    },
    stop() {
      this.reset()
      old.disconnect()
      stage?.gl.getExtension('WEBGL_lose_context')?.loseContext()
      Object.assign(button.style, saved)
      for (const name in events) button.removeEventListener(name, events[name])
    }
  }
}

// The canvas is made while the page is idle, so the first press does not stutter.
function studio() {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483646'
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true })
  const program = gl.createProgram()
  for (const [type, code] of [[gl.VERTEX_SHADER, SHARD], [gl.FRAGMENT_SHADER, GLASS]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, code)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
    gl.attachShader(program, s)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  let from = 0
  for (const [name, n] of [['pos', 3], ['nor', 3], ['mid', 2], ['rim', 2], ['luck', 4], ['edge', 4], ['turnedAway', 1]]) {
    const a = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, n, gl.FLOAT, false, 76, from)
    from += n * 4
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const at = {}
  return { canvas, gl, set: (name, ...v) => gl[`uniform${v.length}f`](at[name] ??= gl.getUniformLocation(program, name), ...v) }
}

// Cuts the button the way a point hit cuts glass: long rays from the finger that fork, with short cracks across.
// 19 numbers per corner: place, normal, centre of the piece, [is this edge a crack, distance to it], four random numbers, the edge, far wall or near.
function shatter(w, h, radius, x, y, wide) {
  const out = [], solids = [], R = Math.random, rays = 13
  const shape = []
  for (const [cx, cy, from] of [[w - radius, h - radius, 0], [radius, h - radius, 1], [radius, radius, 2], [w - radius, radius, 3]])
    for (let i = 0; i <= 10; i++) {
      const a = (from + i / 10) * Math.PI / 2
      shape.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius])
    }
  // a ray: its angle drifts a little on the way out, both neighbours use the same line
  const ray = angle => { const f = 40 + R() * 60, k = (R() - .5) * .22, p = R() * 6; return r => angle + k * Math.min(1, r / 260) + Math.sin(r / f + p) * .035 * Math.min(1, r / 40) }
  const place = (line, r) => { const a = line(r); return [x + Math.cos(a) * r, y + Math.sin(a) * r] }
  const main = Array.from({ length: rays }, (_, i) => ray((i + (R() - .5) * .62) / rays * Math.PI * 2 + .2))
  const end = wide * 1.6
  const slice = (a, b, from, to) => {
    // short cracks between two rays, each a bit skewed
    let r = from, low = [r, r]
    while (r < to) {
      r = Math.max(r * (1.30 + R() * .55), r + 16 + R() * 22)
      const high = r >= to * .92 ? [to, to] : [r * (1 + (R() - .5) * .22), r * (1 + (R() - .5) * .22)]
      const cell = [], n = Math.max(1, Math.min(5, Math.round((high[0] - low[0]) / 45)))
      for (let i = 0; i <= n; i++) cell.push(place(a, low[0] + (high[0] - low[0]) * i / n))
      for (let i = n; i >= 0; i--) cell.push(place(b, low[1] + (high[1] - low[1]) * i / n))
      cell[n][2] = cell[2 * n + 1][2] = 2                     // 2: a crack across
      piece(cell)
      low = high
      if (high[0] === to) break
    }
  }
  main.forEach((line, i) => {
    const next = i + 1 < rays ? main[i + 1] : (first => r => first(r) + Math.PI * 2)(main[0])
    const fork = 30 + R() * 60
    slice(line, next, .6, fork)
    const p = .36 + R() * .28, own = ray(0), half = r => line(r) + (next(r) - line(r)) * p + (own(r) - own(fork)) * .7
    if (R() < .7) {
      const q = p * .5, more = r => line(r) + (next(r) - line(r)) * q
      const far = Math.max(fork * 1.8, 110 + R() * 60)
      slice(line, half, fork, far); slice(line, more, far, end); slice(more, half, far, end)
    } else slice(line, half, fork, end)
    slice(half, next, fork, end)
  })

  function piece(cell) {
    // the part of the cell that is inside the button
    cell = cell.map(p => [p[0], p[1], p[2] ?? 1])
    for (let i = 0; i < shape.length && cell.length; i++) {
      const a = shape[i], b = shape[(i + 1) % shape.length], nx = b[1] - a[1], ny = a[0] - b[0]
      if (Math.hypot(nx, ny) < .01) continue
      const side = p => (p[0] - a[0]) * nx + (p[1] - a[1]) * ny, cut = []
      for (let j = 0; j < cell.length; j++) {
        const p = cell[j], q = cell[(j + 1) % cell.length], dp = side(p), dq = side(q)
        if (dp <= 0) cut.push(p)
        if (dp <= 0 !== dq <= 0) {
          const t = dp / (dp - dq)
          // the third number belongs to the edge that starts here: 1 when it is a crack, 0 on the rim of the button
          cut.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, dp <= 0 ? 0 : p[2]])
        }
      }
      cell = cut
    }
    if (cell.length > 2) solid(cell, [R(), R(), R(), R()])
  }

  function solid(cell, luck) {
    let area = 0, mx = 0, my = 0
    cell.forEach((a, i) => { const b = cell[(i + 1) % cell.length], k = a[0] * b[1] - b[0] * a[1]; area += k; mx += (a[0] + b[0]) * k; my += (a[1] + b[1]) * k })
    if (Math.abs(area) < .6) return
    mx /= area * 3; my /= area * 3
    const mine = [], size = clamp(Math.sqrt(Math.abs(area) / 2) / 60)
    cell.forEach((a, i) => {
      const b = cell[(i + 1) % cell.length], long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (long < .01) return
      const nx = (b[1] - a[1]) / long * Math.sign(area), ny = (a[0] - b[0]) / long * Math.sign(area)
      const tall = Math.abs((b[0] - a[0]) * (a[1] - my) - (a[0] - mx) * (b[1] - a[1])) / long
      // a number both neighbours agree on, so the crack looks the same from its two sides
      const own = Math.abs(Math.sin((a[0] + b[0]) * 12.9 + (a[1] + b[1]) * 78.2) * 4375.5) % 1, edge = [nx, ny, own, size]
      const put = (p, z, n, d) => mine.push([p[0], p[1], z, ...n, mx, my, a[2], d, ...luck, ...edge])
      const m = [mx, my]
      put(m, 0, [0, 0, 1], tall); put(a, 0, [0, 0, 1], 0); put(b, 0, [0, 0, 1], 0)
      put(m, -THICK, [0, 0, -1], tall); put(b, -THICK, [0, 0, -1], 0); put(a, -THICK, [0, 0, -1], 0)
      const s = [nx, ny, 0]
      put(a, 0, s, 0); put(a, -THICK, s, 0); put(b, 0, s, 0)
      put(b, 0, s, 0); put(a, -THICK, s, 0); put(b, -THICK, s, 0)
    })
    solids.push([(60 + 620 * luck[3]) * (1.25 - .63 * size), mine])
  }
  // pieces that fly closer to you are drawn later
  solids.sort((a, b) => a[0] - b[0])
  for (const [, mine] of solids) for (const far of [1, 0]) for (const v of mine) out.push(...v, far)

  // glass dust: small flat splinters along the cracks
  for (let i = 0; i < 420; i++) {
    const a = R() * Math.PI * 2, r = wide * R() ** 1.7, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r
    if (px < 4 || py < 4 || px > w - 4 || py > h - 4) continue
    const luck = [1 + R(), R(), R(), R()], s = .8 + R() ** 4 * 5, turn = R() * 6
    for (let k = 0; k < 3; k++) out.push(px + Math.cos(turn + k * 2.1) * s, py + Math.sin(turn + k * 2.1) * s * .6, 0, 0, 0, 1, px, py, 0, 9, ...luck, 0, 0, 0, 0, 0)
  }
  return out
}


// Draws a live element into a picture: styles, fonts and images are copied into one SVG.
async function snapshot(el, box) {
  const ratio = Math.min(3, Math.max(1, Math.round(devicePixelRatio)))
  const fonts = new Set(), jobs = []
  const copy = node => {
    if (node.nodeType !== 1) return node.cloneNode()
    const twin = node.cloneNode(false), css = getComputedStyle(node)
    paint(twin, css)
    if (node.tagName === 'IMG') jobs.push(inline(node.currentSrc || node.src).then(u => { twin.removeAttribute('srcset'); twin.src = u }))
    if (node.tagName === 'INPUT') twin.setAttribute('value', node.value)
    if (node.tagName === 'CANVAS') { const i = new Image; i.src = node.toDataURL(); paint(i, css); return i }
    pseudo(node, twin, '::before')
    for (const child of node.childNodes) twin.append(copy(child))
    pseudo(node, twin, '::after')
    return twin
  }
  const paint = (twin, css) => {
    let text = ''
    for (const name of css) text += `${name}:${css.getPropertyValue(name)};`
    twin.setAttribute('style', text + 'transition:none;animation:none;')
    fonts.add(css.fontFamily)
  }
  const pseudo = (node, twin, which) => {
    const css = getComputedStyle(node, which)
    if (css.content === 'none' || css.content === 'normal') return
    const span = document.createElement('span')
    paint(span, css)
    span.textContent = css.content.replace(/^"|"$/g, '')
    twin.append(span)
  }
  const twin = copy(el)
  twin.style.margin = 0
  twin.style.position = 'relative'
  twin.style.inset = 'auto'
  twin.style.translate = 'none'
  twin.style.opacity = 1
  twin.style.width = box.width + 'px'
  twin.style.height = box.height + 'px'
  twin.style.boxSizing = 'border-box'
  twin.style.transform = 'none'
  const faces = await fontFaces([...fonts].join())
  await Promise.all(jobs)
  const style = document.createElement('style')
  style.textContent = faces
  twin.prepend(style)
  const w = box.width, h = box.height
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * ratio}" height="${h * ratio}" viewBox="0 0 ${w} ${h}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(twin)}</foreignObject></svg>`
  const image = new Image
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  await image.decode()
  const picture = document.createElement('canvas')
  picture.width = Math.ceil(w * ratio)
  picture.height = Math.ceil(h * ratio)
  picture.getContext('2d').drawImage(image, 0, 0)
  return { picture, ratio }
}

const files = new Map()
const inline = url => {
  if (!url || url.startsWith('data:')) return Promise.resolve(url)
  if (!files.has(url)) files.set(url, fetch(url).then(r => r.blob()).then(b => new Promise(ok => {
    const f = new FileReader
    f.onload = () => ok(f.result)
    f.readAsDataURL(b)
  })).catch(() => url))
  return files.get(url)
}

async function fontFaces(used) {
  const out = []
  for (const sheet of document.styleSheets) {
    let rules
    try { rules = sheet.cssRules } catch { continue }   // a stylesheet from another site
    for (const rule of rules) {
      if (!(rule instanceof CSSFontFaceRule)) continue
      if (!used.includes(rule.style.getPropertyValue('font-family').replace(/["']/g, ''))) continue
      const url = rule.cssText.match(/url\("?([^")]+)"?\)/)?.[1]
      if (url) out.push(rule.cssText.replace(url, await inline(new URL(url, sheet.href || location.href).href)))
    }
  }
  return out.join('')
}
