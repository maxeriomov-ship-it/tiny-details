/*
  wax-approve.js: hold to approve. Hot wax pours while you hold, let go and it gets a seal.
  No dependencies, no 3D files, no images. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    <script type="module" src="wax-approve.js"></script>
    <wax-approve mark="N" style="height: 170px">Hold to sign</wax-approve>

    const seal = document.querySelector('wax-approve')
    seal.addEventListener('approve', async () => { if (!await sign()) seal.reset() })
    seal.approved = true          // already signed: shows the finished seal

  Attributes: mark (one to three letters, or the address of a black svg/png logo), color="#a00d17", hold="1200" in ms,
  ready="Let go" (the text when there is enough wax), approved. Let go too early and the wax runs back.
  Keyboard: hold Space or Enter.
*/
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const FAR = 6.5, HOVER = 1.15

const CODE = `#version 300 es
  precision highp float;
  uniform vec2 size, mid; uniform float unit, pool, stamp, print, squeeze, pour, time, heat, seen, seed; uniform vec3 wax; uniform sampler2D mark; out vec4 color;
  float hash(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  float layers(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.; a *= .5; } return s; }
  float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
  float id;
  float level(vec2 p) {                    // thickness of the wax
    float r = length(p); if (pool <= 0. || r > 1.1) return 0.;
    vec2 a = p / max(r, .001);
    float E = sqrt(pool) * (.60 + .19 * noise(a * 1.25 + seed) + .07 * noise(a * 3.4 + seed * 2.)) + .045 * squeeze + .03 * print;
    float t = clamp((E - r) / .13, 0., 1.), h = (.135 - .015 * print) * sqrt(1. - (1. - t) * (1. - t)) * min(1., pool * 3.);
    h += (.010 * sin(r * 40. - time * 21.) * exp(-r * 6.) * pour + (noise(p * 4. + time * .6) - .5) * .022 * heat) * t;
    float dent = print * smoothstep(.492, .462, r);
    vec2 m = texture(mark, p / .94 * vec2(1, -1) + .5).rg;
    h = mix(h, .055 + .040 * m.r, dent * step(.001, h));
    h += .050 * exp(-pow((r - .535 - .02 * noise(a * 2.6 + seed)) / .045, 2.)) * max(print, squeeze) * t;
    return h;
  }
  float turned(vec2 q) {                   // the stamp, a turned shape: x radius, y height
    vec2 d = abs(q - vec2(0, .085)) - vec2(.476, .085) + .028; float disc = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .028;
    d = abs(q - vec2(0, .19)) - vec2(.36, .04) + .03; disc = smin(disc, length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .03, .03);
    float neck = q.x - (.085 + .20 * exp(-pow(max(q.y - .18, 0.) * 6.5, 1.3))); neck = max(neck * .8, max(q.y - .56, .15 - q.y));
    float ring = length(q - vec2(.115, .53)) - .042;
    return min(smin(disc, neck, .05), ring);
  }
  float wood(vec2 q) { q.y -= .96; float w = .205 - .06 * smoothstep(.1, -.42, q.y); return (length(q / vec2(w, .44)) - 1.) * w * .8; }
  float map(vec3 p) {
    float h = level(p.xy), d = (p.z - h) * .72; id = h > .002 ? 1. : 0.;
    if (seen > 0.) { vec2 q = vec2(length(p.xy), p.z - stamp); float a = turned(q), b = wood(q); if (a < d) { d = a; id = 2.; } if (b < d) { d = b; id = 3.; } }
    if (pour > .01) { float w = .024 + .004 * sin(p.z * 5. + time * 24.) + .006 * p.z + .05 * exp(-max(p.z - .1, 0.) * 9.); float s = max(length(p.xy - .008 * vec2(sin(p.z * 1.6 + time * 7.), cos(p.z * 1.3 + time * 5.))) - w * pour, .02 - p.z) * .8; if (s < d) { d = s; id = 1.; } }
    return d;
  }
  vec3 normal(vec3 p) { vec2 e = vec2(.0024, -.0024); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
  vec3 room(vec3 r) {
    vec3 c = mix(vec3(.05, .045, .045), vec3(.30, .31, .34), smoothstep(-.3, 1., r.z));
    c += vec3(2.6, 2.55, 2.45) * smoothstep(.09, .0, max(abs(r.x + .34) - .24, abs(r.y - .50) - .16)) * step(0., r.z);
    c += vec3(1.0, 1.0, 1.1) * smoothstep(.08, .0, max(abs(r.x - .72) - .06, abs(r.y - .05) - .42)) * step(-.2, r.z);
    c += vec3(.55, .45, .36) * smoothstep(.2, .0, abs(r.y + .70) - .08);
    return c;
  }
  const vec3 L = vec3(-.40, .52, .755);
  float shadow(vec3 p) { float t = .02, s = 1.; for (int i = 0; i < 26; i++) { float h = map(p + L * t); s = min(s, 7. * h / t); t += clamp(h, .02, .22); if (s < .02 || t > 3.4) break; } return clamp(s, 0., 1.); }
  vec4 look(vec2 px) {
    vec2 uv = (px - mid) / unit;
    vec3 eye = vec3(0, -4.4, 10.4), f = normalize(-eye), r = vec3(1, 0, 0), u = cross(r, f); float far = length(eye);
    vec3 v = normalize(f * far + r * uv.x + u * uv.y);
    float t = (eye.z - max(seen > 0. ? stamp + 1.45 : 0., pour > .01 ? 3.6 : .25)) / -v.z, d = 1.; vec3 p; bool hit = false;
    for (int i = 0; i < 110; i++) { p = eye + v * t; d = map(p); if (d < .0012) { hit = true; break; } if (p.z < 0.) break; t += d * .9; }
    if (!hit) { t = eye.z / -v.z; p = eye + v * t; id = 0.; }
    float who = id;
    if (who < .5) {                        // the page: only shade falls on it
      if (length(p.xy) > 2.6) return vec4(0);
      float s = shadow(vec3(p.xy, .004)), near = 0.; for (int i = 0; i < 6; i++) { float a = float(i) * 1.047; near += smoothstep(0., .1, level(p.xy + .07 * vec2(cos(a), sin(a)))); }
      float fade = seen > 0. ? seen : 1.;
      float k = (1. - s) * mix(.46, .20, step(.01, pour)) * mix(1., fade, step(2., stamp)) + near / 6. * .34; k *= smoothstep(2.6, 1.6, length(p.xy));
      return vec4(vec3(.12, .03, .03) * k, k);
    }
    vec3 n = normal(p), m = reflect(v, n); float sh = shadow(p + n * .01), dif = max(dot(n, L), 0.) * sh, up = .5 + .5 * n.z, fr = pow(1. - clamp(dot(n, -v), 0., 1.), 5.); vec3 c;
    float ao = 1.; if (stamp < 1.2 && who < 1.5) ao = mix(1., smoothstep(-.05, .9, stamp + max(length(p.xy) - .46, 0.) * 2.), seen);
    if (who < 1.5) {
      float h = level(p.xy), thin = exp(-h * 15.), grain = noise(p.xy * 34.) * .5 + noise(p.xy * 90.) * .5;
      vec3 base = mix(wax, wax * vec3(1.25, 2., 1.2) + vec3(.07, .008, .0), heat * .75);
      base *= .74; c = base * (dif * 1.35 + .36 * up * ao + .05) * (1. - .10 * grain * (1. - heat));
      c += base * vec3(1.25, .55, .5) * (thin * .35 + .45 * pow(1. - abs(dot(n, v)), 2.)) * ao;                         // light goes into the wax
      if (print > .0) { float w = texture(mark, p.xy / .94 * vec2(1, -1) + .5).r, wide = textureLod(mark, p.xy / .94 * vec2(1, -1) + .5, 4.).r; c *= 1. - .34 * print * clamp(wide - w, 0., 1.) * step(length(p.xy), .47); }
      vec3 k = room(normalize(m + (grain - .5) * .10 * (1. - heat)));
      c += k * mix(.085, .16, heat) * (.6 + 5. * fr) * ao + pow(max(dot(n, normalize(L - v)), 0.), mix(60., 300., heat)) * mix(.30, .9, heat) * sh;
    } else if (who < 2.5) {
      vec3 k = room(m); float s = .02, h; vec3 q; for (int i = 0; i < 18; i++) { q = p + n * .01 + m * s; h = map(q); if (h < .004 || s > 1.6) break; s += max(h, .012); } if (h < .02) k = id < 1.5 ? wax * .9 : vec3(.30, .19, .07);
      c = k * vec3(1.0, .74, .36) * .95 + vec3(.24, .15, .045) * (.3 + dif);
    } else {
      float g = noise(vec2(atan(p.y, p.x) * 5., (p.z - stamp) * 2.)) * .6 + noise(vec2(atan(p.y, p.x) * 26., (p.z - stamp) * 3.)) * .4;
      c = mix(vec3(.10, .035, .014), vec3(.27, .105, .040), g) * (dif * 1.7 + .5 * up + .1) + room(m) * (.055 + .8 * fr);
    }
    c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
    return vec4(c, 1) * (who > 1.5 ? seen : smoothstep(3.2, 1.5, p.z));
  }
  void main() { vec2 p = gl_FragCoord.xy; color = (look(p + vec2(-.25, .13)) + look(p + vec2(.25, -.13))) * .5; }`

class WaxApprove extends HTMLElement {
  static observedAttributes = ['approved', 'mark', 'color']
  constructor() {
    super()
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:block;position:relative;height:170px;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
      button{all:unset;position:absolute;inset:0;display:grid;place-items:center;cursor:pointer;touch-action:none;text-align:center;font:inherit}
      button:before{content:'';position:absolute;height:74%;aspect-ratio:1;border-radius:50%;border:2px dashed currentColor;opacity:.28;transition:opacity .4s}
      button:focus-visible:before{border-style:solid;opacity:1} span{transition:opacity .25s,transform .4s} .hot span,.hot:before{opacity:0!important}
      em{position:absolute;left:0;right:0;bottom:-.4em;text-align:center;font-style:normal;opacity:0;transition:opacity .25s;pointer-events:none} em.show{opacity:1}
      canvas{position:absolute;pointer-events:none;z-index:1}</style>
      <button type="button"><span><slot></slot></span></button><canvas></canvas><em role="status"></em>`
    this.$ = q => this.shadowRoot.querySelector(q)
    Object.assign(this, { pool: 0, stamp: FAR, speed: 0, seen: 0, print: 0, squeeze: 0, sv: 0, heat: 0, pour: 0, time: 0, seed: 3.7, phase: 'idle' })
    const b = this.$('button'), up = () => this.release()
    b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); this.press() }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault())
    b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); this.press() } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); up() } })
    b.addEventListener('blur', () => this.phase === 'pour' && up())
  }
  connectedCallback() {
    if (this.hasAttribute('approved')) this.finish()
    const c = this.canvas = this.$('canvas'), gl = this.gl ??= c.getContext('webgl2', { premultipliedAlpha: true, antialias: false })
    if (!gl) return
    this.set ??= shader(gl, CODE); this.engrave()
    this.sizer = new ResizeObserver(() => this.resize()); this.sizer.observe(this)
  }
  disconnectedCallback() { this.sizer?.disconnect(); cancelAnimationFrame(this.raf); this.raf = 0 }
  attributeChangedCallback(k) { if (!this.gl) return; if (k === 'approved') { this.hasAttribute('approved') ? this.phase === 'idle' && this.finish() : this.phase === 'done' && this.reset() } else this.engrave() }
  get approved() { return this.hasAttribute('approved') }
  set approved(v) { this.toggleAttribute('approved', !!v) }

  press() { if (this.phase !== 'idle' && this.phase !== 'back') return; this.phase = 'pour'; this.held = true; this.wake() }
  release() {
    if (!this.held) return
    this.held = false
    if (this.phase === 'ready') { this.phase = 'fall'; this.say('') } else if (this.phase === 'pour') this.phase = 'back'
    this.wake()
  }
  reset() { this.phase = 'back'; this.removeAttribute('approved'); this.say(''); this.wake() }
  finish() { this.pool = this.print = 1; this.heat = 0; this.stamp = FAR; this.seen = 0; this.phase = 'done'; this.wake() }
  say(t) { const e = this.$('em'); if (t) e.textContent = t; e.classList.toggle('show', !!t) }

  // letters or a logo, softened, so the relief has slopes
  async engrave() {
    const c = document.createElement('canvas'), g = c.getContext('2d'), gl = this.gl, n = c.width = c.height = 512, m = this.getAttribute('mark') || '✓'
    const put = () => {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.wake()
    }
    this.tex ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex)
    g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.filter = 'blur(3.2px)'; g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 9
    g.beginPath(); g.arc(n / 2, n / 2, n * .385, 0, 7); g.stroke()
    for (let i = 0; i < 52; i++) { const a = i / 52 * Math.PI * 2; g.beginPath(); g.arc(n / 2 + Math.cos(a) * n * .438, n / 2 + Math.sin(a) * n * .438, 7, 0, 7); g.fill() }
    if (/[./]/.test(m)) { const i = new Image; i.crossOrigin = 'anonymous'; i.src = m; try { await i.decode() } catch { return put() } const s = n * .5 / Math.max(i.width, i.height), l = document.createElement('canvas'), k = l.getContext('2d'); l.width = l.height = n; k.drawImage(i, (n - i.width * s) / 2, (n - i.height * s) / 2, i.width * s, i.height * s); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#fff'; k.fillRect(0, 0, n, n); g.drawImage(l, 0, 0) }
    else { g.textAlign = 'center'; g.font = `600 ${n * [.54, .42, .30][Math.min(2, m.length - 1)]}px Georgia, 'Times New Roman', serif`; const b = g.measureText(m); g.fillText(m, n / 2, n / 2 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2) }
    put()
  }
  resize() {
    const h = this.clientHeight, w = this.clientWidth, U = this.U = h / 1.72, r = Math.min(2, devicePixelRatio || 1), W = Math.min(U * 4.2, w + U * 1.6), up = U * 2.7, down = U * 1.35, c = this.canvas
    if (!h) return
    c.style.cssText = `width:${W}px;height:${up + down}px;left:${(w - W) / 2}px;top:${h / 2 - up}px`
    c.width = Math.round(W * r); c.height = Math.round((up + down) * r); this.r = r; this.down = down; this.draw()
  }
  wake() { if (!this.raf && this.gl) { this.last = null; this.raf = requestAnimationFrame(t => this.frame(t)) } }
  frame(now) {
    this.raf = 0
    const dt = this.last === null ? 1 / 60 : Math.min(.034, (now - this.last) / 1000); this.last = now; this.time += dt
    const to = (k, v, s) => { this[k] += (v - this[k]) * (1 - Math.exp(-dt * s)); if (Math.abs(this[k] - v) < .002) this[k] = v }, P = this.phase, hold = (+this.getAttribute('hold') || 1200) / 1000
    if (P === 'pour') { this.pool = clamp(this.pool + dt / hold); this.heat = 1; if (this.pool === 1) { this.phase = 'ready'; this.stamp = 3.4; this.say(this.getAttribute('ready') || 'Let go'); navigator.vibrate?.(8) } }
    to('pour', P === 'pour' ? 1 : 0, P === 'pour' ? 16 : 26)
    if (P === 'ready') { to('stamp', HOVER + .03 * Math.sin(this.time * 5), 7); to('seen', 1, 12) }
    if (P === 'fall') {
      this.speed += dt * 34; this.stamp -= this.speed * dt; this.seen = 1
      if (this.stamp <= .055) { this.stamp = .055; this.speed = 0; this.print = 1; this.squeeze = 1.15; this.phase = 'press'; this.rest = .52; navigator.vibrate?.(30); this.toggleAttribute('approved', true); this.dispatchEvent(new CustomEvent('approve', { bubbles: true })) }
    }
    if (P === 'press') { to('squeeze', .8, 5); this.stamp = .055 - .012 * Math.sin(Math.min(1, (.52 - this.rest) * 5) * Math.PI); if ((this.rest -= dt) < 0) { this.phase = 'lift'; this.speed = 0 } }
    if (P === 'lift') { this.speed += dt * 9; this.stamp += this.speed * dt; to('squeeze', .35, 4); if (this.stamp > 1.6) to('seen', 0, 9); if (this.seen === 0) { this.phase = 'done'; this.stamp = FAR } }
    if (P === 'lift' || P === 'done') { to('heat', 0, 1.25); to('squeeze', .35, 3) }
    if (P === 'back') { this.pool = Math.max(0, this.pool - dt * 2.4); to('print', 0, 14); to('squeeze', 0, 14); to('seen', 0, 14); if (!this.pool) { this.phase = 'idle'; this.print = this.squeeze = this.heat = 0; this.stamp = FAR } }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches && ['fall', 'press', 'lift'].includes(this.phase)) { if (!this.approved) { this.approved = true; this.dispatchEvent(new CustomEvent('approve', { bubbles: true })) } this.finish() }
    this.draw()
    if (!(this.phase === 'idle' || (this.phase === 'done' && !this.heat && this.squeeze === .35))) this.raf = requestAnimationFrame(t => this.frame(t))
  }
  draw() {
    const { gl, set, canvas: c, r } = this
    if (!gl || !this.U) return
    const x = document.createElement('canvas').getContext('2d'); x.fillStyle = this.getAttribute('color') || '#a00d17'; const h = parseInt(x.fillStyle.slice(1), 16), lin = v => Math.pow((v & 255) / 255, 2.2)
    this.$('button').classList.toggle('hot', this.phase !== 'idle')
    gl.viewport(0, 0, c.width, c.height); set('size', c.width, c.height); set('mid', c.width / 2, this.down * r); set('unit', this.U * r)
    for (const k of ['pool', 'stamp', 'print', 'squeeze', 'pour', 'time', 'heat', 'seen', 'seed']) set(k, this[k])
    set('wax', lin(h >> 16), lin(h >> 8), lin(h)); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
customElements.get('wax-approve') || customElements.define('wax-approve', WaxApprove)
export { WaxApprove }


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
