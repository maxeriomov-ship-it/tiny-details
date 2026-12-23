/*
  paper.js: crumple any element into a paper ball and throw it in the bin.
  No dependencies, WebGL2. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    import { crumple, holdToCrumple } from './paper.js'

    // press and hold: it folds up under the finger, let go and it flies
    holdToCrumple(photo, { into: bin, onDelete: ball => remove(photo) })

    // or from a normal button
    const ball = crumple(photo, { into: bin })
    await ball.done        // it is in the bin
    await ball.undo()      // it jumps out and unfolds

  While the ball is on its way the bin has data-paper="open", then "in" for a moment,
  so you can move the lid with CSS. rim: where the edge of the bin is (0 top, 1 bottom).
*/
const now = () => performance.now()
const clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t))
const mix = (a, b, t) => a + (b - a) * t
const soft = t => t * t * (3 - 2 * t)
const DEPTH = 1100                      // distance from the eye to the page, in px

export function crumple(el, options) {
  const sheet = new Sheet(el, options)
  sheet.goal = 1
  sheet.free = true
  return sheet.handle
}

export function holdToCrumple(el, { onDelete, ...options }) {
  let sheet, x0, y0, timer
  const stop = e => e.preventDefault()
  const down = e => {
    if (e.button || sheet) return
    x0 = e.clientX; y0 = e.clientY
    timer = setTimeout(() => {
      sheet = new Sheet(el, options)
      sheet.goal = 1
      const mine = sheet
      mine.handle.done.then(gone => { if (sheet === mine) sheet = null; if (gone) onDelete?.(mine.handle) })
      addEventListener('touchmove', stop, { passive: false })
    }, 110)
  }
  const move = e => {
    if (!sheet) { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 8) clearTimeout(timer); return }
    if (x0 !== undefined) sheet.finger = [e.clientX - x0, e.clientY - y0]
  }
  const up = () => {
    clearTimeout(timer)
    removeEventListener('touchmove', stop)
    if (!sheet || x0 === undefined) return
    x0 = undefined
    if (sheet.squeeze > .82) sheet.free = true        // small enough: throw it
    else { const s = sheet; sheet = null; s.unfold() } // too early: it straightens out
  }
  const menu = e => e.preventDefault()
  el.style.touchAction = 'pan-y'
  el.style.webkitTouchCallout = 'none'
  el.style.userSelect = 'none'
  el.addEventListener('pointerdown', down)
  el.addEventListener('contextmenu', menu)
  el.addEventListener('dragstart', menu)
  addEventListener('pointermove', move)
  addEventListener('pointerup', up)
  addEventListener('pointercancel', up)
  return () => {
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('contextmenu', menu)
    el.removeEventListener('dragstart', menu)
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', up)
    removeEventListener('pointercancel', up)
  }
}

// ---------------------------------------------------------------- one sheet of paper

class Sheet {
  goal = 0; squeeze = 0; free = false; mode = 'fold'; finger = [0, 0]; shift = [0, 0]; time = 0; size = 1
  constructor(el, { into, rim = .3, speed = 1 } = {}) {
    Object.assign(this, { el, into, rim, speed })
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.measure()
    this.build()
    let done = new Promise(r => this.finish = r)
    this.handle = {
      get done() { return done },
      undo: () => { done = new Promise(r => this.finish = r); this.comeBack(); return done }
    }
    const { width, height } = this.box
    snapshot(el, this.box).then(s => { this.picture = s.picture; world.add(this) })
    this.radius = Math.hypot(width, height) / 2 * 1.02
  }

  measure() {
    const b = this.el.getBoundingClientRect()
    this.box = b
    this.home = [b.left + b.width / 2, b.top + b.height / 2]
    this.corner = parseFloat(getComputedStyle(this.el).borderTopLeftRadius) || 0
  }

  // a grid of points held together by threads, slightly irregular like real paper
  build() {
    const { width: w, height: h } = this.box
    let seed = 7 + Math.round(w * 3 + this.home[0] + this.home[1] * 5)
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const step = Math.max(w, h) / 34, nx = Math.max(6, Math.round(w / step)), ny = Math.max(6, Math.round(h / step))
    const n = (nx + 1) * (ny + 1), rest = new Float32Array(n * 3), uv = new Float32Array(n * 2), bump = new Float32Array(n), dome = new Float32Array(n)
    const waves = Array.from({ length: 9 }, () => { const a = rnd() * 6.3, f = 2 + rnd() * 7; return [Math.cos(a) * f, Math.sin(a) * f, rnd() * 6.3, 1 / Math.sqrt(f)] })
    for (let j = 0, i = 0; j <= ny; j++) for (let k = 0; k <= nx; k++, i++) {
      const u = (k + (k && k < nx ? rnd() - .5 : 0) * .6) / nx, v = (j + (j && j < ny ? rnd() - .5 : 0) * .6) / ny
      uv[i * 2] = u; uv[i * 2 + 1] = v
      rest[i * 3] = (u - .5) * w; rest[i * 3 + 1] = (v - .5) * h
      dome[i] = .5 - Math.hypot(u - .5, v - .5) * 1.7            // the middle bulges out, corners tuck behind
      for (const [a, b, c, d] of waves) bump[i] += Math.sin(u * a + v * b + c) * d
    }
    const link = [], face = [], at = (k, j) => j * (nx + 1) + k
    const tie = (a, b, s) => link.push(a, b, Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1]), s)
    for (let j = 0; j <= ny; j++) for (let k = 0; k <= nx; k++) {
      if (k < nx) tie(at(k, j), at(k + 1, j), 1)
      if (j < ny) tie(at(k, j), at(k, j + 1), 1)
      if (k < nx - 2) tie(at(k, j), at(k + 3, j), .16)
      if (j < ny - 2) tie(at(k, j), at(k, j + 3), .16)
      if (k < nx && j < ny) {
        const a = at(k, j), b = at(k + 1, j), c = at(k, j + 1), d = at(k + 1, j + 1)
        tie(a, d, .8); tie(b, c, .8)
        rnd() < .5 ? face.push(a, b, d, a, d, c) : face.push(a, b, c, b, d, c)
      }
    }
    Object.assign(this, { n, nx, ny, rest, uv, bump, dome, link: new Float32Array(link), face: new Uint16Array(face), pos: rest.slice(), old: rest.slice(), worn: new Float32Array(n), normal: new Float32Array(n * 3) })
    this.ball = Math.min(w, h) * .235 + Math.max(w, h) * .035
  }

  fold(dt) {
    const { n, pos, old, rest, link, bump, worn } = this
    this.squeeze = clamp(this.squeeze + (this.goal ? dt / .72 : -dt / .3) * this.speed)
    const s = this.squeeze, open = Math.hypot(this.box.width, this.box.height) / 2 * 1.02
    const grip = 1 - Math.pow(1 - s, 1.7)
    this.radius = mix(open, this.ball, grip)
    const back = this.goal ? 0 : clamp(this.time * 2.2) ** 2 * .3
    for (let sub = 0; sub < 2; sub++) {
      for (let i = 0; i < n; i++) {
        const a = i * 3
        for (let k = 0; k < 3; k++) {
          const p = pos[a + k], v = (p - old[a + k]) * .86
          old[a + k] = p
          pos[a + k] = p + v + (k === 2 && this.goal ? (bump[i] * .42 + this.dome[i] * .72) * Math.min(1, s * 5) * (1 - s) : 0) + (rest[a + k] - p) * back
        }
      }
      for (let it = 0; it < 7; it++) {
        const R = this.radius
        for (let l = 0; l < link.length; l += 4) {
          const a = link[l] * 3, b = link[l + 1] * 3, x = pos[b] - pos[a], y = pos[b + 1] - pos[a + 1], z = pos[b + 2] - pos[a + 2]
          const d = Math.sqrt(x * x + y * y + z * z) || 1, f = (d - link[l + 2]) / d * .5 * link[l + 3]
          pos[a] += x * f; pos[a + 1] += y * f; pos[a + 2] += z * f
          pos[b] -= x * f; pos[b + 1] -= y * f; pos[b + 2] -= z * f
        }
        if (this.goal) for (let i = 0; i < n * 3; i += 3) {
          const d = Math.hypot(pos[i], pos[i + 1], pos[i + 2])
          if (d > R) { const f = R / d; pos[i] *= f; pos[i + 1] *= f; pos[i + 2] *= f }
        }
      }
    }
    // folds leave white marks on the print
    const { nx } = this
    for (let i = 0; i < n; i++) {
      const k = i % (nx + 1), up = i - nx - 1, dn = i + nx + 1
      const bend = (a, b) => Math.hypot(pos[a * 3] + pos[b * 3] - 2 * pos[i * 3], pos[a * 3 + 1] + pos[b * 3 + 1] - 2 * pos[i * 3 + 1], pos[a * 3 + 2] + pos[b * 3 + 2] - 2 * pos[i * 3 + 2])
      const c = (k && k < nx ? bend(i - 1, i + 1) : 0) + (up >= 0 && dn < n ? bend(up, dn) : 0)
      worn[i] = this.goal ? Math.max(worn[i], clamp(c / (this.box.width / nx) - .35)) : worn[i] * (1 - dt * 3)
    }
  }

  frame(dt) {
    this.time += dt
    if (this.calm) return this.quick()
    if (this.mode === 'fold') {
      this.fold(dt)
      const follow = 1 - Math.exp(-dt * 22)
      for (const k of [0, 1]) this.shift[k] += (this.finger[k] * soft(this.squeeze) - this.shift[k]) * follow
      if (this.goal && this.squeeze === 1) this.held = (this.held || 0) + dt
      if (this.free && this.held > .1) this.fly(1)
      if (!this.goal) {
        let far = 0
        for (let i = 0; i < this.n * 3; i++) far = Math.max(far, Math.abs(this.pos[i] - this.rest[i]))
        if (far < .35 && this.time > .3) this.end(false)
      }
    } else {
      this.trip = clamp(this.trip + dt / .74 * this.way * this.speed)
      if (this.way > 0 && this.trip > .86) this.lid('in')
      if (this.way > 0 && this.trip === 1) this.end(true)
      if (this.way < 0 && this.trip === 0) { this.mode = 'fold'; this.goal = 0; this.time = 0; this.free = false; this.held = 0; this.shift = [0, 0]; this.finger = [0, 0]; this.lid() }
    }
  }

  quick() {                                             // reduced motion: a plain fade
    this.el.style.transition = 'opacity .2s'
    this.el.style.opacity = this.goal && this.mode !== 'back' ? 0 : ''
    if (this.free || !this.goal) this.end(this.goal === 1)
  }

  fly(way) {
    const b = this.into.getBoundingClientRect(), y = b.top + b.height * this.rim
    this.mode = 'fly'
    this.way = way
    this.trip = way > 0 ? 0 : 1
    this.from = [this.home[0] + this.shift[0], this.home[1] + this.shift[1]]
    this.to = [b.left + b.width / 2, y]
    this.fit = b.width * .56 / (this.ball * 2)
    this.lid('open')
  }

  // where the ball is on its way: up in an arc, down into the bin and under its edge
  place() {
    if (this.mode === 'fold') return { x: this.home[0] + this.shift[0], y: this.home[1] + this.shift[1], size: 1, spin: 0, cut: 1e5 }
    const t = this.trip, [x0, y0] = this.from, [x1, y1] = this.to, drop = this.ball * this.fit * 2.6
    const rise = Math.min(y0, y1) - Math.max(70, Math.abs(y1 - y0) * .22) - y0          // top of the arc
    const y2 = y1 + drop - y0, a = 2 * (y2 - 2 * rise + 2 * Math.sqrt(rise * (rise - y2))), v = -Math.sqrt(-2 * a * rise)
    const s = Math.pow(t, .94)
    return { x: mix(x0, x1, Math.min(1, s * 1.09)), y: y0 + v * s + a * s * s / 2, size: mix(1, this.fit, soft(clamp(s * 1.12))), spin: s * 7.5, cut: t > .5 ? y1 : 1e5 }
  }

  unfold() { this.goal = 0; this.time = 0; this.finger = [0, 0] }
  lid(state) { if (this.into) state ? this.into.dataset.paper = state : delete this.into.dataset.paper }

  end(gone) {
    world.remove(this)
    this.el.style.visibility = gone ? 'hidden' : ''
    if (gone) setTimeout(() => this.into?.dataset.paper === 'in' && this.lid(), 260)
    else { this.el.style.opacity = ''; this.pos.set(this.rest); this.old.set(this.rest); this.held = 0 }
    this.finish(gone)
  }

  comeBack() {
    this.measure()
    this.shift = [0, 0]
    if (this.calm) { this.goal = 0; this.el.style.visibility = ''; world.add(this); return }
    this.fly(-1)
    world.add(this)
  }
}

// ---------------------------------------------------------------- one canvas for all sheets

const VERT = `#version 300 es
in vec3 p; in vec3 nrm; in vec2 uv; in float worn;
uniform vec2 view, at; uniform vec3 shade; uniform float size; uniform mat3 turn;
out vec3 q, n; out vec2 t; out float w; out float depth;
void main() {
  q = turn * p; n = turn * nrm; t = uv; w = worn; depth = length(p);
  vec3 s = q * size;
  float k = ${DEPTH}. / (${DEPTH}. - s.z);
  vec2 xy = at + s.xy * k;
  if (shade.z > 0.) xy = at + s.xy + shade.xy + vec2(.18, .3) * (s.z + shade.z);
  gl_Position = vec4(xy / view * vec2(2, -2) + vec2(-1, 1), shade.z > 0. ? .99 - shade.x * .0001 : -s.z / 2000., 1);
}`
const FRAG = `#version 300 es
precision highp float;
in vec3 q, n; in vec2 t; in float w; in float depth;
uniform sampler2D img; uniform vec3 shade; uniform vec2 box, dpr; uniform float corner, bent, radius, cut, dim;
out vec4 color;
void main() {
  bool front = !gl_FrontFacing;
  if (gl_FragCoord.y < dpr.y - cut * dpr.x) discard;
  vec2 c = abs(t - .5) * box - box * .5 + corner;
  if (length(max(c, 0.)) + min(max(c.x, c.y), 0.) - corner > 0.) discard;
  if (shade.z > 0.) { color = vec4(0, 0, 0, dim); return; }
  vec3 flatN = normalize(cross(dFdx(q), dFdy(q)));
  if (flatN.z < 0.) flatN = -flatN;
  vec3 sm = normalize(n); if (sm.z < 0.) sm = -sm;
  vec3 N = normalize(mix(sm, flatN, .8)), L = normalize(vec3(-.42, -.62, .72));
  float lit = max(dot(N, L), 0.) / L.z;
  float light = .3 + .7 * lit;
  light = mix(light, light * mix(.38, 1.08, smoothstep(.35, 1., depth / radius)), bent);
  vec4 photo = texture(img, t);
  vec3 col = front ? photo.rgb / max(photo.a, .001) : vec3(.93, .925, .91);
  col = mix(col, vec3(.95), w * w * .24 * (front ? 1. : 0.));
  float gloss = pow(max(dot(N, normalize(L + vec3(0, 0, 1))), 0.), 26.) * .22 * bent;
  col = col * mix(1., light, min(1., bent * 6.)) + gloss;
  float a = front ? photo.a : 1.;
  color = vec4(col * a, a);
}`

const world = {
  sheets: new Set(),
  add(sheet) {
    this.start()
    const gl = this.gl
    if (!sheet.tex && !sheet.calm) {
      sheet.tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, sheet.tex)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet.picture)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    }
    this.sheets.add(sheet)
    if (this.raf) return
    this.last = now()
    this.raf = requestAnimationFrame(() => this.tick())
  },
  remove(sheet) { this.sheets.delete(sheet) },
  start() {
    if (!this.gl) {
      const c = this.canvas = document.createElement('canvas')
      c.setAttribute('aria-hidden', 'true')
      c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483646'
      const gl = this.gl = c.getContext('webgl2', { antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true })
      const prog = this.prog = gl.createProgram()
      for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const s = gl.createShader(type)
        gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(prog, s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
      }
      gl.linkProgram(prog); gl.useProgram(prog)
      this.at = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(prog, k) })
      this.buf = Object.fromEntries([['p', 3], ['nrm', 3], ['uv', 2], ['worn', 1]].map(([k, size]) => {
        const loc = gl.getAttribLocation(prog, k), b = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0)
        return [k, b]
      }))
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    }
    if (!this.canvas.isConnected) document.body.append(this.canvas)
  },
  tick() {
    const t = now(), dt = Math.min(.034, (t - this.last) / 1000)
    this.last = t
    this.rest = Math.min(.05, (this.rest || 0) + dt)          // the same fold on 60 and 120 Hz screens
    while (this.rest > .008) { for (const s of this.sheets) s.frame(1 / 60); this.rest -= 1 / 60 }
    this.draw()
    if (this.sheets.size) this.raf = requestAnimationFrame(() => this.tick())
    else { this.raf = 0; this.canvas.remove() }
  },
  draw() {
    const { gl, canvas, at, buf } = this, r = Math.min(3, devicePixelRatio || 1), W = innerWidth, H = innerHeight
    if (canvas.width !== Math.round(W * r) || canvas.height !== Math.round(H * r)) { canvas.width = W * r; canvas.height = H * r }
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform2f(at.view, W, H)
    gl.uniform2f(at.dpr, r, canvas.height)
    for (const s of this.sheets) {
      if (s.calm) continue
      s.el.style.visibility = 'hidden'
      normals(s)
      const { x, y, size, spin, cut } = s.place(), ax = [.62, -.5, .6], c = Math.cos(spin), n = Math.sin(spin), o = 1 - c, [a, b, d] = ax
      gl.uniformMatrix3fv(at.turn, false, [c + a * a * o, b * a * o + d * n, d * a * o - b * n, a * b * o - d * n, c + b * b * o, d * b * o + a * n, a * d * o + b * n, b * d * o - a * n, c + d * d * o])
      gl.uniform2f(at.view, W, H); gl.uniform2f(at.at, x, y); gl.uniform2f(at.box, s.box.width, s.box.height)
      gl.uniform1f(at.size, size); gl.uniform1f(at.corner, s.corner); gl.uniform1f(at.radius, s.radius)
      gl.uniform1f(at.cut, cut)
      gl.uniform1f(at.bent, s.mode === 'fold' && !s.goal ? s.squeeze : clamp(s.squeeze * 1.6))
      for (const [k, data] of [['p', s.pos], ['nrm', s.normal], ['uv', s.uv], ['worn', s.worn]]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf[k]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
      }
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.face, gl.DYNAMIC_DRAW)
      gl.bindTexture(gl.TEXTURE_2D, s.tex)
      // a soft shadow: the same sheet drawn a few times on the page, each time a little aside
      const lift = s.mode === 'fold' ? s.ball * soft(s.squeeze) : s.ball * size + 60 * Math.sin(Math.PI * s.trip), blur = 1 + lift * .22
      gl.uniform1f(at.dim, .032 * clamp(s.squeeze * 3) * (s.mode === 'fly' ? 1 - soft(clamp(s.trip * 1.6 - .5)) : 1))
      for (let i = 0; i < 14; i++) {
        const q = i * 2.4, m = blur * Math.sqrt((i + .5) / 14)
        gl.clear(gl.DEPTH_BUFFER_BIT)
        gl.uniform3f(at.shade, Math.cos(q) * m, Math.sin(q) * m, lift + .01)
        gl.drawElements(gl.TRIANGLES, s.face.length, gl.UNSIGNED_SHORT, 0)
      }
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.uniform3f(at.shade, 0, 0, 0)
      gl.drawElements(gl.TRIANGLES, s.face.length, gl.UNSIGNED_SHORT, 0)
    }
  }
}

function normals({ face, pos, normal }) {
  normal.fill(0)
  for (let f = 0; f < face.length; f += 3) {
    const a = face[f] * 3, b = face[f + 1] * 3, c = face[f + 2] * 3
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const i of [a, b, c]) { normal[i] += x; normal[i + 1] += y; normal[i + 2] += z }
  }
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
