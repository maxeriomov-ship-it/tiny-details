/*
  string-player.js: a seek bar that is a string. It is played by the sound of your own <audio>.
  No dependencies. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    <audio id="song" src="song.mp3"></audio>
    <script type="module" src="string-player.js"></script>
    <string-player for="song"></string-player>

  The bead is where you are, everything before it vibrates with the music. Drag the bead to seek, pull the string and let go.
  From code: player.audio = myAudioElement
  A song from another site needs <audio crossorigin> and CORS headers there. Without them the string still moves, only calmer.
  Style it with CSS: string-player { --height: 72px; --color: #ff7a45; --tip: #ffd9a8; --rest: #ffffff55 }
  It adds no sound of its own. Keyboard: arrows, 5 seconds a step.
*/
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const MODES = 16, SHOTS = 44, COLS = 256, PI = Math.PI

const CODE = `#version 300 es
  precision highp float; precision highp sampler2D;
  uniform vec2 size; uniform float dpr, pad, at, bead, tall; uniform vec3 hot, tip, rest; uniform float restA; uniform sampler2D string; out vec4 color;
  float place(float x, int s) { float u = clamp(x, 0., 1.) * ${COLS - 1}.; int i = min(int(u), ${COLS - 2}); return mix(texelFetch(string, ivec2(i, s), 0).r, texelFetch(string, ivec2(i + 1, s), 0).r, u - float(i)); }
  void main() {
    vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / dpr; float w = size.x / dpr - 2. * pad, x = (px.x - pad) / w, y = px.y - size.y / dpr * .5;
    float line = 0., glow = 0., shade = 0., far = 0.;
    if (x >= 0. && x <= 1.) for (int s = 0; s < ${SHOTS}; s++) {
      float a = place(x, s), k = (place(x + 1.5 / w, s) - place(x - 1.5 / w, s)) / 3., q = inversesqrt(1. + k * k), d = abs(y - a) * q, f = 1. - float(s) / ${SHOTS}. * .72;
      line += smoothstep(2.3, .5, d) * f; glow += exp(-d * d / 60.) * f; far += exp(-d / 13.) * f; shade += smoothstep(9., 0., abs(y - a * .8 - 13.)) * f; }
    float all = ${SHOTS}. * .64; line /= all; glow /= all; far /= all; shade /= all;
    float played = smoothstep(.8, -.8, (x - at) * w), swing = clamp(abs(y) / (tall * .42), 0., 1.);
    // where the string turns back it stays longer, so it is brighter there: that is what an eye sees on a real one
    float seen = 1. - exp(-line * 8.); seen = max(seen, line);
    vec3 c = mix(hot, tip, clamp(swing * .75 + line * .55, 0., 1.)); vec4 o = vec4(0, 0, 0, 1) * shade * .22;
    o = mix(o, vec4(c, 1), seen * played * .96);
    float soft = played * smoothstep(0., 16., x * w) * smoothstep(0., 16., (at - x) * w + 3.); o.rgb += hot * (glow * .55 + far * .20) * soft; o.a = max(o.a, (glow * .32 + far * .12) * soft);
    o = mix(o, vec4(rest, 1), clamp(line * 1.3, 0., 1.) * (1. - played) * restA);
    // the pegs and the bead
    vec2 b = px - vec2(pad + at * w, size.y / dpr * .5 + bead); float r = length(b), R = clamp(tall * .135, 9., 14.);
    float peg = min(length(px - vec2(pad, size.y / dpr * .5)), length(px - vec2(pad + w, size.y / dpr * .5))); o = mix(o, vec4(mix(rest, vec3(1), .25), 1), smoothstep(3.6, 2.8, peg));
    float sh = smoothstep(R + 9., R - 5., length(b - vec2(0, 7))); o = mix(o, vec4(0, 0, 0, 1), sh * .42 * step(R - .5, r));
    if (r < R + 1.) {
      vec3 n = vec3(b / R, 0.); n.z = sqrt(max(0., 1. - dot(n.xy, n.xy))); vec3 m = reflect(vec3(0, 0, -1), n);
      vec3 k = mix(vec3(.16, .15, .17), vec3(.72, .73, .78), smoothstep(.55, -.75, m.y)); k += vec3(1.4) * smoothstep(.16, .0, max(abs(m.x + .28) - .26, abs(m.y + .62) - .15)); k = mix(k, k * .3, smoothstep(.10, .0, abs(m.y - .12)) * .7);
      k += (hot * .85) * smoothstep(-.1, -.9, m.x) * .55 + vec3(.25) * smoothstep(.5, .95, m.y);
      o = mix(o, vec4(clamp(k, 0., 1.), 1), smoothstep(R + .6, R - .6, r));
    }
    color = vec4(min(o.rgb, vec3(1)), clamp(o.a, 0., 1.));
  }`

class StringPlayer extends HTMLElement {
  constructor() {
    super()
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:block;position:relative;height:var(--height,72px);touch-action:none;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
      canvas{position:absolute;pointer-events:none} input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;pointer-events:none}
      :host(:focus-within) input:focus-visible+i{position:absolute;inset:0;border-radius:12px;outline:2px solid var(--color,#ff7a45)}</style>
      <canvas></canvas><input type="range" min="0" max="1000" step="1" aria-label="${this.getAttribute('label') || 'Seek'}"><i></i>`
    this.canvas = this.shadowRoot.querySelector('canvas'); this.input = this.shadowRoot.querySelector('input')
    this.amp = new Float32Array(MODES); this.phase = Float32Array.from({ length: MODES }, (_, i) => i * 2.4); this.avg = new Float32Array(MODES)
    this.twang = new Float32Array(MODES); this.beat = new Float32Array(MODES)                          // the whole string after a pull
    this.shots = new Float32Array(COLS * SHOTS); this.at = 0; this.lift = 0
    this.addEventListener('pointerdown', e => { if (!this.length) return; this.setPointerCapture(e.pointerId); this.input.focus({ preventScroll: true }); this.held = true; this.move(e) })
    this.addEventListener('pointermove', e => this.held && this.move(e))
    const up = () => { if (!this.held) return; this.held = false; this.go(this.want * this.length); this.pluck() }
    this.addEventListener('pointerup', up); this.addEventListener('pointercancel', up)
    this.input.addEventListener('keydown', e => { const s = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]; if (s && this.length) { e.preventDefault(); this.go(clamp(this.song.currentTime + s, 0, this.length)); this.wake() } })
  }
  connectedCallback() {
    const id = this.getAttribute('for'); if (id && !this.song) this.audio = this.getRootNode().getElementById?.(id) || document.getElementById(id)
    const gl = this.gl ??= this.canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false }); if (!gl) return
    this.set ??= shader(gl, CODE); this.tex ??= gl.createTexture()
    this.sizer = new ResizeObserver(() => this.resize()); this.sizer.observe(this)
  }
  disconnectedCallback() { this.sizer?.disconnect(); cancelAnimationFrame(this.raf); this.raf = 0 }
  get audio() { return this.song }
  set audio(a) { this.song = a; for (const k of ['play', 'pause', 'seeked', 'timeupdate', 'loadedmetadata']) a?.addEventListener?.(k, () => { if (k === 'play') this.listen(); this.wake() }); this.wake() }
  get length() { const d = this.song?.duration; return d > 0 && isFinite(d) ? d : 0 }
  go(t) { this.song.currentTime = t; this.dispatchEvent(new CustomEvent('seek', { bubbles: true, detail: t })) }

  // taps the sound on its way to the speakers, does not change it
  listen() {
    if (this.ear || this.deaf) { this.ear?.context.resume(); return }
    try {
      const c = new AudioContext, a = c.createAnalyser(); a.fftSize = 2048; a.smoothingTimeConstant = 0; a.minDecibels = -85; a.maxDecibels = -25
      c.createMediaElementSource(this.song).connect(a); a.connect(c.destination); c.resume(); this.ear = a; this.bins = new Uint8Array(a.frequencyBinCount)
      this.edges = Array.from({ length: MODES + 1 }, (_, i) => 45 * Math.pow(7000 / 45, i / MODES) / (c.sampleRate / 2048))
    } catch { this.deaf = true }
  }
  levels() {
    if (!this.ear) return Array.from({ length: MODES }, (_, i) => .5 + .3 * Math.sin(performance.now() / 300 + i * 2))
    this.ear.getByteFrequencyData(this.bins)
    return Array.from({ length: MODES }, (_, i) => { let v = 0; const a = Math.round(this.edges[i]), b = Math.max(a + 1, Math.round(this.edges[i + 1])); for (let k = a; k < b; k++) v = Math.max(v, this.bins[k]); return v / 255 })
  }

  move(e) {
    const b = this.getBoundingClientRect(), h = b.height
    this.want = clamp((e.clientX - b.x) / b.width); const y = e.clientY - b.y - h / 2
    this.goal = Math.tanh(y / h) * h * .72; this.wake()
    this.dispatchEvent(new CustomEvent('scrub', { bubbles: true, detail: this.want * this.length }))
  }
  pluck() {        // a pulled string is a triangle, and a triangle is a sum of waves
    const s = clamp(this.at, .03, .97), h = this.lift
    for (let k = 1; k <= MODES; k++) { this.twang[k - 1] = 1.3 * h * Math.sin(k * PI * s) / (k * k * PI * PI * s * (1 - s)); this.beat[k - 1] = 0 }
    this.lift = this.goal = 0; if (Math.abs(h) > 6) navigator.vibrate?.(10); this.wake()
  }
  resize() {
    const w = this.clientWidth, h = this.clientHeight, r = this.dpr = Math.min(2, devicePixelRatio || 1); if (!w) return
    this.pad = 30; const H = h * 2.8; this.canvas.style.cssText = `left:-30px;top:${(h - H) / 2}px;width:${w + 60}px;height:${H}px`
    this.canvas.width = Math.round((w + 60) * r); this.canvas.height = Math.round(H * r); this.wake()
  }
  wake() { if (!this.raf && this.gl) { this.last = null; this.raf = requestAnimationFrame(t => this.frame(t)) } }
  frame(now) {
    this.raf = 0
    const dt = this.last === null ? 1 / 60 : Math.min(.05, (now - this.last) / 1000); this.last = now
    const live = this.song && !this.song.paused, h = this.clientHeight, here = this.length ? this.song.currentTime / this.length : 0, calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const ease = s => 1 - Math.exp(-dt * s)
    this.at += ((this.held ? this.want : here) - this.at) * (this.held ? ease(26) : Math.abs(here - this.at) > .004 ? ease(14) : 1)
    if (this.held) this.lift += (this.goal - this.lift) * ease(24)
    const v = live && !calm ? this.levels() : null, room = Math.sqrt(clamp(this.at * 3.2, .04, 1)) * (this.held ? .35 : 1); let loud = 0
    for (let k = 0; k < MODES; k++) {
      const s = v ? v[k] : 0; if (v && !this.warm) this.avg[k] = s; this.avg[k] += (s - this.avg[k]) * ease(1.6)
      const hit = clamp((s - this.avg[k]) * 2.6), want = h * room * (s * s * .26 + hit * .34) / Math.pow(k + 1, 1.15)
      this.amp[k] += (want - this.amp[k]) * ease(want > this.amp[k] ? 14 : 3.6)
      this.twang[k] *= Math.exp(-dt * (2.4 + k * .8)); loud = Math.max(loud, this.amp[k], Math.abs(this.twang[k]))
    }
    this.warm = !!v; this.shape(dt); this.draw()
    if (live || this.held || loud > .05 || Math.abs(here - this.at) > .0005) this.raf = requestAnimationFrame(t => this.frame(t))
  }
  // several positions within the last moment: together they are the blur you see
  shape(dt) {
    const { shots, amp, phase, twang, beat, at, lift } = this, span = .06, turn = k => 2 * PI * (3.1 + k * 2.3 + (k * k % 5) * .21)
    for (let k = 0; k < MODES; k++) { phase[k] = (phase[k] + turn(k) * dt) % (2 * PI); beat[k] += 2 * PI * 6 * (k + 1) * dt }
    const p = Math.max(.012, at), last = COLS - 1, top = this.clientHeight * 1.05; let ride = 0
    for (let s = 0; s < SHOTS; s++) {
      const ago = s / SHOTS * span, a = new Float32Array(MODES), b = new Float32Array(MODES)
      for (let k = 0; k < MODES; k++) { a[k] = amp[k] * Math.cos(phase[k] - turn(k) * ago); b[k] = twang[k] * Math.cos(beat[k] - 2 * PI * 6 * (k + 1) * ago) }
      for (let i = 0; i <= last; i++) {
        const x = i / last; let y = this.held || lift ? lift * (x < p ? x / p : (1 - x) / Math.max(.004, 1 - p)) : 0
        if (x < p) y += sines(a, PI * x / p); else y += sines(a, PI * (1 - x) / (1 - p + 1e-4)) * .07
        y += sines(b, PI * x); shots[s * COLS + i] = Math.tanh(y / top) * top
      }
      if (!s) ride = shots[Math.round(p * last)]
    }
    this.bead = ride
  }
  draw() {
    const { gl, set, canvas: c } = this; if (!c.width) return
    const css = getComputedStyle(this), key = ['--color', '--tip', '--rest'].map(k => css.getPropertyValue(k).trim()).join()
    if (key !== this.key) { this.key = key; const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); this.rgb = [['--color', '#ff7a45'], ['--tip', '#ffd9a8'], ['--rest', '#ffffff55']].map(([k, d]) => { x.clearRect(0, 0, 1, 1); x.fillStyle = css.getPropertyValue(k).trim() || d; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].map(v => v / 255) }) }
    gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, COLS, SHOTS, 0, gl.RED, gl.FLOAT, this.shots); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.viewport(0, 0, c.width, c.height); set('size', c.width, c.height); set('dpr', this.dpr); set('pad', this.pad); set('at', this.at); set('bead', this.bead || 0); set('tall', this.clientHeight)
    set('hot', ...this.rgb[0].slice(0, 3)); set('tip', ...this.rgb[1].slice(0, 3)); set('rest', ...this.rgb[2].slice(0, 3)); set('restA', this.rgb[2][3])
    this.input.value = Math.round(this.at * 1000); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
// a sum of sines without calling Math.sin for every one of them
function sines(a, t) { const c = 2 * Math.cos(t); let s0 = 0, s1 = Math.sin(t), y = 0; for (let k = 0; k < a.length; k++) { y += a[k] * s1; const n = c * s1 - s0; s0 = s1; s1 = n } return y }
customElements.get('string-player') || customElements.define('string-player', StringPlayer)
export { StringPlayer }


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
