/*
  print-download.js: a download button that prints the file. The paper is the progress bar, tear it off to save.
  No dependencies. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    <script type="module" src="print-download.js"></script>
    <print-download file="/invoices/1042.pdf" name="invoice-1042.pdf" preview="/invoices/1042.png">Download invoice</print-download>

  file      what to download. The paper comes out as fast as the file really loads
  name      the name it is saved under
  preview   a picture of the first page. Can also be a canvas: button.preview = canvas
  width     width of the paper in pixels, 240 by default

  The file is ready on your side or needs a token? Give a function instead of an address:
    button.load = async progress => { progress(.5); return blob }

  Pull the paper to tear it off, or press the button again. Events: ready, save, failed.
  Style it with CSS: print-download { --color: #111; --text: #fff; --radius: 20px; --height: 64px }
*/
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const NX = 13, STEP = 1 / 240, GRAVITY = 2600, FINE = 3

class PrintDownload extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    this.attachShadow({ mode: 'open', delegatesFocus: true }).innerHTML = `
      <style>
        :host { display: block; position: relative; height: var(--height, 64px); -webkit-tap-highlight-color: transparent }
        button { all: unset; box-sizing: border-box; position: absolute; inset: 0; cursor: pointer; border-radius: var(--radius, 20px); overflow: hidden; text-align: center; font: inherit;
          color: var(--text, #fff); background: linear-gradient(#ffffff24, #fff0 40%, #0003), var(--color, #111); box-shadow: inset 0 1px 0 #ffffff30, inset 0 -1px 0 #0006, 0 10px 24px -8px #0007 }
        button:focus-visible { outline: 3px solid color-mix(in srgb, var(--color, #111) 45%, #fff); outline-offset: 3px }
        b { position: absolute; inset: 0 0 18%; display: grid; place-items: center; font: inherit; font-variant-numeric: tabular-nums; transition: opacity .3s, transform .45s cubic-bezier(.3, .7, .2, 1) }
        b.up { transform: translateY(-40%); opacity: 0 } b.down { transform: translateY(40%); opacity: 0 }
        i { position: absolute; left: 50%; bottom: 14%; height: 6px; width: var(--slot); margin-left: calc(var(--slot) / -2); border-radius: 9px; background: #000; box-shadow: inset 0 2px 3px #000, 0 1px 0 #ffffff3d }
        svg { width: 1.25em; vertical-align: -.27em; margin-right: .4em; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round }
      </style>
      <button type="button"><b class="say"><slot></slot></b><b class="wait down"></b><b class="pull down"><span><svg viewBox="0 0 24 24"><path d="M12 4v15M5.500 12.500 12 19l6.500-6.500"/></svg>${this.getAttribute('pull') || 'Pull to save'}</span></b><b class="ok down"><span><svg viewBox="0 0 24 24"><path d="M5 12.500l4.700 4.700L19.500 7"/></svg>${this.getAttribute('saved') || 'Saved'}</span></b><i></i></button>
      <span role="status" style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)"></span>`
    this.$ = q => this.shadowRoot.querySelector(q)
    this.W = +this.getAttribute('width') || 240
    this.style.setProperty('--slot', this.W + 16 + 'px')
    this.preview ??= this.getAttribute('preview')
    this.$('button').addEventListener('click', () => this.state === 'ready' ? this.tear() : this.state ? 0 : this.print())
  }
  disconnectedCallback() { this.clear() }

  show(which) {
    const order = ['say', 'wait', 'pull', 'ok'], at = order.indexOf(which)
    order.forEach((k, i) => this.$('.' + k).className = k + (i < at ? ' up' : i > at ? ' down' : ''))
  }

  // loads the file, the paper follows
  async print() {
    this.state = 'print'; this.goal = 0; this.$('.wait').textContent = '0%'; this.show('wait')
    try {
      this.setup(await page(this.preview, this.W, this.getAttribute('name') || this.textContent))
      const progress = v => { this.goal = clamp(v); this.$('.wait').textContent = Math.round(v * 100) + '%' }
      this.blob = await (this.load || (p => this.fetch(p)))(progress)
      progress(1)
    } catch (error) {
      this.goal = 0; this.state = 'back'; this.show('say')
      this.dispatchEvent(new CustomEvent('failed', { bubbles: true, detail: error }))
    }
  }
  async fetch(progress) {
    const r = await fetch(this.getAttribute('file'))
    if (!r.ok) throw Error(r.status)
    const all = +r.headers.get('content-length'), parts = []
    let got = 0
    if (!r.body) return r.blob()
    for (const reader = r.body.getReader();;) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value); got += value.length
      progress(all ? got / all : 1 - 1 / (1 + got / 4e5))      // no size from the server: slows down, never lies about 100%
    }
    return new Blob(parts, { type: r.headers.get('content-type') || '' })
  }
  // cuts the paper off by itself: for the keyboard and a second press
  tear() { for (let i = 0; i < NX; i++) setTimeout(() => this.pins && (this.pins[i] = 0), i * 14) }
  save() {
    this.state = 'saved'; this.show('ok'); this.$('[role=status]').textContent = this.$('.ok').textContent
    const e = new CustomEvent('save', { bubbles: true, cancelable: true, detail: this.blob })
    if (this.dispatchEvent(e) && this.blob) {
      const a = document.createElement('a'); a.href = URL.createObjectURL(this.blob); a.download = this.getAttribute('name') || 'file'; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2e4)
    }
    setTimeout(() => { if (this.state === 'saved') { this.show('say'); this.state = null } }, 2600)
  }

  // ---------- paper: a grid of points held together by distances, like a real sheet
  setup(picture) {
    this.clear()
    const root = this.root || document.body, W = this.W, s = this.s = W / (NX - 1)
    this.H = W * picture.height / picture.width
    const ny = this.ny = Math.round(this.H / s) + 1, n = NX * ny; this.sy = this.H / (ny - 1)
    Object.assign(this, { P: new Float32Array(n * 3), Q: new Float32Array(n * 3), pins: new Uint8Array(NX).fill(1), out: 0, grip: null, rest: 0, last: null, sway: 0, feed: 0 })
    const L = this.links = [], add = (i, j, a, b, k) => { if (a >= 0 && a < NX && b < ny) L.push([j * NX + i, b * NX + a, Math.hypot((a - i) * s, (b - j) * this.sy), k]) }
    for (let j = 0; j < ny; j++) for (let i = 0; i < NX; i++) {
      add(i, j, i + 1, j, 1); add(i, j, i, j + 1, 1); add(i, j, i + 1, j + 1, .7); add(i, j, i - 1, j + 1, .7)
      add(i, j, i + 2, j, .5); add(i, j, i, j + 2, .5); add(i, j, i + 5, j, .32); add(i, j, i, j + 5, .20)
    }
    this.weak = Float32Array.from({ length: NX }, (_, i) => 1 + .5 * Math.abs(Math.sin(i * 12.9 + 1)))
    const c = this.canvas = document.createElement('canvas'), gl = this.gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true })
    c.style.cssText = `position:${root === document.body ? 'fixed' : 'absolute'};inset:0;width:100%;height:100%;z-index:2147483000;pointer-events:none`
    root.append(c)
    this.bag = root
    const u = this.U = (NX - 1) * FINE + 1, v = this.V = (ny - 1) * FINE + 1, ids = []
    for (let j = 0; j < v - 1; j++) for (let i = 0; i < u - 1; i++) { const a = j * u + i; ids.push(a, a + 1, a + u, a + 1, a + u + 1, a + u) }
    this.count = ids.length; this.mesh = new Float32Array(u * v * 8)
    const p = this.prog = program(gl)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ids), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, this.mesh.byteLength, gl.DYNAMIC_DRAW)
    ;[['at', 3, 0], ['normal', 3, 12], ['uv', 2, 24]].forEach(([k, size, o]) => { const l = gl.getAttribLocation(p, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 32, o) })
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture); gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic'); sharp && gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8)
    this.down = e => this.grab(e); this.move = e => this.pull(e); this.up = () => { this.grip = null }
    addEventListener('pointerdown', this.down, true); addEventListener('pointermove', this.move); addEventListener('pointerup', this.up); addEventListener('pointercancel', this.up)
    this.raf = requestAnimationFrame(t => this.frame(t))
  }
  clear() {
    cancelAnimationFrame(this.raf); this.canvas?.remove(); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas = this.gl = this.pins = null
    removeEventListener('pointerdown', this.down, true); removeEventListener('pointermove', this.move); removeEventListener('pointerup', this.up); removeEventListener('pointercancel', this.up)
  }
  place() {     // where the slot is, inside the canvas
    const a = this.$('i').getBoundingClientRect(), b = this.canvas.getBoundingClientRect()
    this.ox = a.x + a.width / 2 - b.x; this.oy = a.y + a.height / 2 - b.y; this.bx = b.x; this.by = b.y; this.vw = b.width; this.vh = b.height
  }
  spot(e) { return [e.clientX - this.bx - this.ox, e.clientY - this.by - this.oy] }
  grab(e) {
    if (!this.P || this.state === 'back') return
    const [x, y] = this.spot(e); let best = 1e9, at = 0
    for (let k = 0; k < this.P.length / 3; k++) { const d = Math.hypot(this.P[k * 3] - x, this.P[k * 3 + 1] - y); if (d < best && this.P[k * 3 + 1] > 0) { best = d; at = k } }
    if (best > this.s * 1.1) return
    e.preventDefault(); e.stopPropagation()
    const list = []
    for (let k = 0; k < this.P.length / 3; k++) { const dx = this.P[k * 3] - this.P[at * 3], dy = this.P[k * 3 + 1] - this.P[at * 3 + 1], d = Math.hypot(dx, dy); if (d < this.s * 1.7) list.push([k, dx, dy, 1 - d / (this.s * 2)]) }
    this.grip = { x, y, tx: x, ty: y, list }
  }
  pull(e) { if (this.grip) [this.grip.tx, this.grip.ty] = this.spot(e) }

  step(h) {
    const { P, Q, ny, W, H, s, sy, links } = this, n = NX * ny, whole = this.pins.some(Boolean), calm = this.calm
    const target = this.goal * (H + 1), before = this.out
    // the motor pulls the sheet through: it starts and stops, but never runs faster than it can
    this.feed += (clamp((target - this.out) * 9, -W * 4, W * 2.6) - this.feed) * h * 26
    this.out = clamp(this.out + this.feed * h, 0, H)
    this.sway += h
    const free = j => (ny - 1 - j) * sy < 0 ? 0 : j * sy <= this.out
    const air = whole ? 1.1 : .5
    for (let j = 0; j < ny; j++) for (let i = 0; i < NX; i++) {
      const k = (j * NX + i) * 3, top = j === ny - 1
      if (!free(j) || (top && this.pins[i])) {
        Q[k] = P[k]; Q[k + 1] = P[k + 1]; Q[k + 2] = P[k + 2]
        P[k] = i * s - W / 2; P[k + 1] = this.out - j * sy; P[k + 2] = 7
        continue
      }
      let vx = P[k] - Q[k], vy = P[k + 1] - Q[k + 1], vz = P[k + 2] - Q[k + 2]
      Q[k] = P[k]; Q[k + 1] = P[k + 1]; Q[k + 2] = P[k + 2]
      // air pushes against the flat side only, that is why a sheet glides and turns
      const N = this.N, nx = N ? N[k] : 0, nY = N ? N[k + 1] : 0, nz = N ? N[k + 2] : 1, w = (vx * nx + vy * nY + vz * nz) * Math.min(.5, (whole ? 3 : 15) * h)
      vx -= w * nx; vy -= w * nY; vz -= w * nz
      const d = 1 - air * h, breeze = Math.sin(this.sway * 1.7 + i * .16 + j * .1) * 110 + Math.sin(this.sway * 4.3 - j * .3) * (this.feed > 20 ? 240 : 24)
      P[k] += vx * d; P[k + 1] += vy * d + GRAVITY * h * h; P[k + 2] += vz * d + (breeze + (j * sy > this.out - s * 3 ? 900 : 0)) * h * h
    }
    const g = this.grip
    if (g) { const f = Math.min(1, h * 30); g.x += (g.tx - g.x) * f; g.y += (g.ty - g.y) * f }
    for (let q = 0; q < 14; q++) {
      for (const [a, b, len, k] of links) {
        const A = a * 3, B = b * 3, ja = a / NX | 0, jb = b / NX | 0
        const fa = free(ja) && !(ja === ny - 1 && this.pins[a % NX]) ? 1 : 0, fb = free(jb) && !(jb === ny - 1 && this.pins[b % NX]) ? 1 : 0
        if (!(fa + fb)) continue
        const x = P[B] - P[A], y = P[B + 1] - P[A + 1], z = P[B + 2] - P[A + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, f = (d - len) / d * k / (fa + fb)
        P[A] += x * f * fa; P[A + 1] += y * f * fa; P[A + 2] += z * f * fa; P[B] -= x * f * fb; P[B + 1] -= y * f * fb; P[B + 2] -= z * f * fb
      }
      if (g) for (const [k, dx, dy, m] of g.list) { const j = k / NX | 0; if (!free(j) || (j === ny - 1 && this.pins[k % NX])) continue; P[k * 3] += (g.x + dx - P[k * 3]) * m * .5; P[k * 3 + 1] += (g.y + dy - P[k * 3 + 1]) * m * .5; P[k * 3 + 2] += ((whole ? 34 : 70) - P[k * 3 + 2]) * m * .2 }
      if (whole || g) for (let k = 2; k < n * 3; k += 3) if (P[k] < 4) P[k] = 4              // the page behind it
    }
    // the perforation gives way where it is pulled hardest, and the tear runs on from there
    if (this.state === 'ready' && g && whole) for (let i = 0; i < NX; i++) if (this.pins[i]) {
      const a = ((ny - 1) * NX + i) * 3, b = a - NX * 3, strain = Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]) / sy - 1
      const open = (i > 0 && !this.pins[i - 1]) || (i < NX - 1 && !this.pins[i + 1]) || i === 0 || i === NX - 1
      if (strain > (open ? .028 : .16) * this.weak[i]) { this.pins[i] = 0; navigator.vibrate?.(4); if (++this.quick % 2) break }
    }
  }
  frame(now) {
    if (!this.canvas) return
    this.raf = requestAnimationFrame(t => this.frame(t))
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.quick = 0
    this.place()
    let dt = this.last === null ? 0 : Math.min(.034, (now - this.last) / 1000); this.last = now
    this.rest += dt
    for (; this.rest >= STEP; this.rest -= STEP) this.step(STEP)
    if (this.state === 'print' && this.goal === 1 && this.out >= this.H - .5) { this.state = 'ready'; this.show('pull'); this.dispatchEvent(new CustomEvent('ready', { bubbles: true })) }
    if (this.state === 'ready' && !this.pins.some(Boolean)) this.save()
    if (this.state === 'back' && this.out < 1) { this.state = null; return this.clear() }
    this.draw()
    if (!this.pins.some(Boolean) && !this.grip) { let top = 1e9; for (let k = 1; k < this.P.length; k += 3) top = Math.min(top, this.P[k]); if (top + this.oy > this.vh + 60) this.clear() }
  }

  draw() {
    const { gl, P, ny, U, V, mesh, canvas } = this, r = Math.min(2, devicePixelRatio || 1), w = Math.round(this.vw * r), h = Math.round(this.vh * r)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    // a smooth surface through the points
    const cr = (a, b, c, d, t) => b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
    const mid = this.mid ??= new Float32Array(U * ny * 3)
    const g = (i, j, c) => { i = clamp(i, 0, NX - 1); return P[(j * NX + i) * 3 + c] }
    for (let j = 0; j < ny; j++) for (let u = 0; u < U; u++) { const i = Math.min(NX - 2, u / FINE | 0), t = u / FINE - i; for (let c = 0; c < 3; c++) mid[(j * U + u) * 3 + c] = cr(g(i - 1, j, c), g(i, j, c), g(i + 1, j, c), g(i + 2, j, c), t) }
    const m = (u, j, c) => mid[(clamp(j, 0, ny - 1) * U + u) * 3 + c]
    for (let v = 0; v < V; v++) { const j = Math.min(ny - 2, v / FINE | 0), t = v / FINE - j; for (let u = 0; u < U; u++) { const o = (v * U + u) * 8; for (let c = 0; c < 3; c++) mesh[o + c] = cr(m(u, j - 1, c), m(u, j, c), m(u, j + 1, c), m(u, j + 2, c), t); mesh[o + 6] = u / (U - 1); mesh[o + 7] = v / (V - 1) } }
    const N = this.N ??= new Float32Array(P.length)
    for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) {
      const a = (v * U + Math.max(0, u - 1)) * 8, b = (v * U + Math.min(U - 1, u + 1)) * 8, c = (Math.max(0, v - 1) * U + u) * 8, d = (Math.min(V - 1, v + 1) * U + u) * 8
      const x1 = mesh[b] - mesh[a], y1 = mesh[b + 1] - mesh[a + 1], z1 = mesh[b + 2] - mesh[a + 2], x2 = mesh[c] - mesh[d], y2 = mesh[c + 1] - mesh[d + 1], z2 = mesh[c + 2] - mesh[d + 2]
      let x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; const l = Math.hypot(x, y, z) || 1, o = (v * U + u) * 8
      mesh[o + 3] = x /= l; mesh[o + 4] = y /= l; mesh[o + 5] = z /= l
      if (u % FINE === 0 && v % FINE === 0) { const k = (v / FINE * NX + u / FINE) * 3; N[k] = x; N[k + 1] = y; N[k + 2] = z }
    }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh)
    const at = k => gl.getUniformLocation(this.prog, k)
    gl.uniform2f(at('view'), this.vw, this.vh); gl.uniform2f(at('slot'), this.ox, this.oy); gl.uniform1f(at('out_'), this.pins.some(Boolean) ? this.out / this.H : 2)
    gl.uniform1f(at('W'), this.W); gl.uniform1f(at('H'), this.H); gl.uniform1f(at('torn'), +!this.pins.every(Boolean))
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST)
    // soft shadow: the same sheet, many faint copies spread wider where the paper is further from the page
    for (let i = 0; i < 28; i++) { const a = i * 2.4, q = Math.sqrt((i + .5) / 28); gl.uniform3f(at('soft'), Math.cos(a) * q, Math.sin(a) * q, 1); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0) }
    gl.enable(gl.DEPTH_TEST); gl.uniform3f(at('soft'), 0, 0, 0); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0)
  }
}

function program(gl) {
  const p = gl.createProgram()
  const add = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s) }
  add(gl.VERTEX_SHADER, `#version 300 es
    in vec3 at, normal; in vec2 uv; uniform vec2 view, slot; uniform vec3 soft; out vec3 n, w; out vec2 t;
    void main() {
      vec3 p = at; float eye = 1100.;
      if (soft.z > .5) { float lift = max(p.z, 0.) + 3.; p.xy += lift * vec2(.32, .62) + soft.xy * (2. + lift * .55); p.z = 0.; }
      vec2 s = slot + p.xy * eye / (eye - p.z);
      gl_Position = vec4(s.x / view.x * 2. - 1., 1. - s.y / view.y * 2., -p.z / 2000., 1); n = normal; w = at; t = uv;
    }`)
  add(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float; in vec3 n, w; in vec2 t; uniform sampler2D page; uniform float out_, W, H, torn; uniform vec3 soft; out vec4 color;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
    void main() {
      if (t.y > out_) discard;
      vec2 px = vec2(t.x * W, (1. - t.y) * H);
      // perforated edge: little teeth and loose fibres
      float edge = 1.2 + torn * (1.6 + 1.5 * abs(fract(px.x / 4.6) * 2. - 1.) + 1.6 * noise(px * vec2(.7, .1)));
      float cut = torn > .5 ? smoothstep(edge - .6, edge + .5, px.y) : 1.;
      if (cut < .02) discard;
      if (soft.z > .5) { color = vec4(.02, .02, .05, 1) * .012 * cut; return; }
      vec3 m = normalize(n); bool back = m.z < 0.; if (back) m = -m;
      vec3 paint = back ? vec3(.955, .95, .94) : texture(page, vec2(t.x, t.y)).rgb;
      if (back) paint = mix(paint, paint * texture(page, vec2(t.x, t.y), 3.5).rgb, .10);      // print shines through
      float fibre = noise(px * 1.7) * .5 + noise(px * vec2(.5, 4.)) * .5;
      vec3 l = normalize(vec3(-.42, -.62, .86)); float d = dot(m, l), flat_ = l.z;
      float light = 1. + (d - flat_) * 1.1; light = min(light, 1. + .05 * (1. - exp(-max(light - 1., 0.) * 9.))) * .955;
      vec3 c = paint * light * (.985 + .02 * fibre);
      c += pow(max(dot(m, normalize(l + vec3(0, 0, 1))), 0.), 40.) * .02;
      c *= mix(.62, 1., smoothstep(0., 16., px.y + (out_ < 1.5 ? (out_ * H - H) : 20.)));   // shade right under the slot
      vec2 e = min(t, 1. - t) * vec2(W, H); c *= .93 + .07 * smoothstep(0., 1.4, min(e.x, e.y));
      color = vec4(min(c, 1.), 1) * cut;
    }`)
  gl.linkProgram(p); gl.useProgram(p)
  return p
}

// the picture that goes on the paper
async function page(preview, W, name) {
  if (preview && typeof preview !== 'string') return preview
  if (preview) { const i = new Image; i.crossOrigin = 'anonymous'; i.src = preview; try { await i.decode(); const c = document.createElement('canvas'); c.width = W * 3; c.height = c.width * i.naturalHeight / i.naturalWidth; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c } catch {} }
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 720; c.height = 1018
  g.fillStyle = '#fff'; g.fillRect(0, 0, 720, 1018); g.fillStyle = '#16171b'; g.font = '700 46px system-ui, sans-serif'; g.fillText(name.trim().slice(0, 24), 64, 128)
  g.fillStyle = '#d9dbe0'; for (let i = 0; i < 17; i++) g.fillRect(64, 210 + i * 42, 592 - (i % 5 === 4 ? 260 : i * 53 % 60), 13)
  return c
}
customElements.get('print-download') || customElements.define('print-download', PrintDownload)
export { PrintDownload }
