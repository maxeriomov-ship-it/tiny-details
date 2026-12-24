/*
  gold-stars.js: a star rating that is cast in gold. Drag, and molten metal runs from star to star.
  No dependencies, no images. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    <script type="module" src="gold-stars.js"></script>
    <gold-stars name="rating" value="0" style="width: 320px"></gold-stars>

    const stars = document.querySelector('gold-stars')
    stars.addEventListener('input', () => show(stars.value))     // while the finger moves
    stars.addEventListener('change', () => save(stars.value))    // let go: 0.5, 1, 1.5 ... 5

  Attributes: value, step="0.5" (or 1), readonly, label, name (it is sent with a form like any input).
  Style it with CSS: gold-stars { --ground: #17161a }  the colour the stars are pressed into, dark or light.
  Keyboard: arrows, Home, End.
*/
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

const CODE = `#version 300 es
  precision highp float;
  uniform vec2 size; uniform float fill, push, time, sweep; uniform float heat[5]; uniform vec3 ground; out vec4 color;
  float hash(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  float layers(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.; a *= .5; } return s; }
  // five pointed star with round corners
  float star(vec2 p, float r) {
    const vec2 k1 = vec2(.809016994, -.587785252), k2 = vec2(-.809016994, -.587785252);
    p.x = abs(p.x); p -= 2. * max(dot(k1, p), 0.) * k1; p -= 2. * max(dot(k2, p), 0.) * k2; p.x = abs(p.x); p.y -= r;
    vec2 ba = .50 * vec2(-k1.y, k1.x) - vec2(0, 1); float h = clamp(dot(p, ba) / dot(ba, ba), 0., r);
    return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
  }
  float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
  // the mould: stars and thin channels between them. x runs 0..5, one unit for every star
  float mould(vec2 p) {
    float i = clamp(floor(p.x), 0., 4.), d = 1e3;
    for (float j = -1.; j < 2.; j++) { float n = i + j; if (n < 0. || n > 4.) continue; d = min(d, star(vec2(p.x - n - .5, p.y + .018), .335) - .062); }
    float ch = max(abs(p.y - .062) - .030, max(.5 - p.x, p.x - 4.5));
    return smin(d, ch, .07);
  }
  // where the metal ends: a slow heavy front that bulges forward
  float front(vec2 p) {
    float w = (noise(vec2(p.y * 3.1 + 3., time * .5)) - .5) * .09 * push + (noise(vec2(p.y * 7. - time * .8, 5.)) - .5) * .03;
    return p.x - fill + p.y * p.y * .55 - w;
  }
  float metal(vec2 p) { float a = mould(p) + .012, b = front(p) - .03; float k = .085, h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }
  float height(vec2 p) {                                   // the surface stands up at the edges, like mercury
    float d = -metal(p); if (d <= 0.) return 0.;
    float r = .115, h = sqrt(max(0., 1. - pow(1. - min(d / r, 1.), 2.))) * .068;
    float i = clamp(floor(p.x), 0., 4.), hot = 0.; for (int n = 0; n < 5; n++) if (float(n) == i) hot = heat[n];
    h += ((noise(p * 6. + vec2(-time * .9 * push, time * .3)) - .5) * .020 * hot + (noise(p * 13. + time * .5) - .5) * .004 * hot) * smoothstep(0., .1, d);
    return h;
  }
  vec3 room(vec3 r) {                                      // what the polished metal sees
    float y = r.y * .5 + .5; vec3 c = mix(vec3(.05, .035, .03), vec3(.42, .40, .42), smoothstep(.25, 1., y));
    c += vec3(2.9, 2.7, 2.4) * smoothstep(.10, .02, abs(r.y - .42 - r.x * .18) - .10) * smoothstep(1., .6, abs(r.x));
    c += vec3(1.3, 1.25, 1.3) * smoothstep(.07, .0, abs(r.x + .55) - .05) * smoothstep(-.7, -.2, r.y);
    c += vec3(.8, .55, .35) * smoothstep(.12, .0, abs(r.y + .52) - .07);
    c += 3.2 * exp(-pow((r.x * .8 + r.y * .35 - sweep) * 7., 2.));
    return c;
  }
  vec3 fire(float t) { return vec3(2.1, .34, .02) * pow(t, 1.2) + vec3(1.0, 1.15, .26) * pow(t, 5.) ; }
  vec4 look(vec2 px) {
    vec2 p = vec2((px.x / size.x - .037037) * 5.4, (px.y - size.y * .5) / size.x * 5.4);
    float e = .004, d = mould(p), m = metal(p);
    float light = dot(ground, vec3(.3, .6, .1));
    float i = clamp(floor(p.x), 0., 4.), hot = 0.; for (int n = 0; n < 5; n++) if (float(n) == i) hot = heat[n];
    float aa = fwidth(p.x) * .9;
    vec4 o = vec4(0);
    // the pressed empty star: shade under the top edge, light on the bottom edge
    vec2 g = vec2(mould(p + vec2(e, 0)) - mould(p - vec2(e, 0)), mould(p + vec2(0, e)) - mould(p - vec2(0, e))) / (2. * e);
    float inside = smoothstep(aa, -aa, d), wall = smoothstep(-.055, 0., d);
    vec3 pit = ground * mix(.52, .86, light) * (.86 + .14 * noise(p * 60.));
    pit *= 1. - .62 * wall * clamp(g.y * .8 + g.x * -.5 + .25, 0., 1.);
    pit += (.05 + .22 * light) * wall * clamp(-g.y * .9 + g.x * .3, 0., 1.);
    float drop = metal(p + vec2(-.012, .030)); pit *= mix(1., .45, smoothstep(.05, -.02, drop));
    o = vec4(pit, 1) * inside;
    // rim light on the outer lip
    float lip = smoothstep(.030, .0, abs(d - .012)); vec4 lit = vec4(vec3(1), 1) * lip * clamp(-g.y, 0., 1.) * mix(.16, .75, light); o = o + lit * (1. - o.a);
    // glow of hot metal on everything around it
    float around = 0.; for (int n = 0; n < 5; n++) { float c = float(n) + .5, in_ = clamp(fill - float(n), 0., 1.); around += heat[n] * in_ * exp(-pow(length(p - vec2(float(n) + .5 * in_ + .02, 0.)), 2.) * 6.); }
    vec3 glow = vec3(1., .33, .06) * around * .95; o.rgb += glow * (o.a * .5 + .30); o.a = max(o.a, min(around * .05, 1.));
    float on = smoothstep(aa, -aa, m);
    if (on > 0.) {
      float s = .0065; vec3 n = normalize(vec3(height(p - vec2(s, 0)) - height(p + vec2(s, 0)), height(p - vec2(0, s)) - height(p + vec2(0, s)), 2. * s * .80));
      vec3 v = vec3((p.x - 2.5) * -.05, .06, -1), r = reflect(normalize(v), n); r = vec3(r.x, r.y, r.z);
      vec3 gold = mix(vec3(1.0, .655, .205), vec3(1., .88, .58), pow(1. - n.z, 3.));
      vec3 c = room(r) * gold * 1.02 + vec3(.20, .115, .018);
      c *= .72 + .28 * smoothstep(0., .05, -m);
      // while it is hot it glows from inside, a darker skin floats on top
      float skin = noise(p * 9. + vec2(-time * 1.4 * push, time * .4)) * .6 + noise(p * 21. - time * .3) * .4;
      vec3 f = fire(clamp(hot * (1.06 - .42 * smoothstep(.40, .78, skin)) + .1 * hot, 0., 1.)) * (.62 + .55 * smoothstep(.0, .13, -m));
      c = mix(c, c * .30 + f, smoothstep(0., .55, hot));
      c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 1.9));
      o = mix(o, vec4(c, 1), on);
    }
    return o;
  }
  void main() { vec2 p = gl_FragCoord.xy; color = look(p); color.rgb = min(color.rgb, vec3(1)); }`

class GoldStars extends HTMLElement {
  static formAssociated = true
  static observedAttributes = ['value']
  constructor() {
    super()
    this.form_ = this.attachInternals?.()
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>
      :host{display:inline-block;position:relative;width:320px;aspect-ratio:5;touch-action:none;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;outline:none;border-radius:16px}
      :host([readonly]){pointer-events:none} :host(:focus-visible){outline:2px solid currentColor;outline-offset:6px}
      canvas{position:absolute;left:-4%;top:-20%;width:108%;height:140%;pointer-events:none}</style><canvas></canvas>`
    this.canvas = this.shadowRoot.querySelector('canvas')
    Object.assign(this, { v: 0, at: 0, speed: 0, heat: new Float32Array(5), push: 0, sweep: -3, time: 0 })
    this.addEventListener('pointerdown', e => { if (this.hasAttribute('readonly')) return; this.setPointerCapture(e.pointerId); this.held = true; this.drag(e) })
    this.addEventListener('pointermove', e => this.held && this.drag(e))
    const up = () => { if (!this.held) return; this.held = false; this.finish() }
    this.addEventListener('pointerup', up); this.addEventListener('pointercancel', up)
    this.addEventListener('keydown', e => {
      const s = this.step, to = { ArrowRight: this.v + s, ArrowUp: this.v + s, ArrowLeft: this.v - s, ArrowDown: this.v - s, Home: 0, End: 5 }[e.key]
      if (to === undefined || this.hasAttribute('readonly')) return
      e.preventDefault(); this.set(clamp(to, 0, 5)); this.fire('input'); this.fire('change')
    })
  }
  get step() { return +this.getAttribute('step') || .5 }
  get value() { return this.v }
  set value(v) { this.set(clamp(+v || 0, 0, 5)) }
  attributeChangedCallback(_, a, b) { if (+b !== this.v) this.value = b }
  connectedCallback() {
    this.tabIndex = this.hasAttribute('readonly') ? -1 : 0
    this.setAttribute('role', 'slider'); this.setAttribute('aria-valuemin', 0); this.setAttribute('aria-valuemax', 5); this.setAttribute('aria-label', this.getAttribute('label') || 'Rating')
    this.at = this.v; this.set(this.v)
    const gl = this.gl ??= this.canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false }); if (!gl) return
    this.u ??= shader(gl, CODE)
    this.sizer = new ResizeObserver(() => { const b = this.canvas.getBoundingClientRect(), r = Math.min(2, devicePixelRatio || 1); this.canvas.width = Math.round(b.width * r); this.canvas.height = Math.round(b.height * r); this.draw() }); this.sizer.observe(this)
  }
  disconnectedCallback() { this.sizer?.disconnect(); cancelAnimationFrame(this.raf); this.raf = 0 }
  fire(name) { this.dispatchEvent(new Event(name, { bubbles: true })) }
  set(v) {
    this.v = v; this.goal = this.hold = null
    this.setAttribute('aria-valuenow', v); this.setAttribute('aria-valuetext', `${v} of 5`); this.form_?.setFormValue?.(String(v)); this.wake()
  }
  drag(e) {
    const b = this.getBoundingClientRect(), x = clamp((e.clientX - b.x) / b.width * 5, 0, 5), v = clamp(Math.ceil(x / this.step - .15) * this.step, 0, 5)
    const changed = v !== this.v
    if (changed) { this.set(v); navigator.vibrate?.(5) }
    this.hold = clamp(x + .12, 0, 5); this.wake()
    if (changed) this.fire('input')
  }
  finish() { this.hold = null; this.set(this.v); this.fire('change') }
  wake() { if (!this.raf && this.gl) { this.last = null; this.raf = requestAnimationFrame(t => this.frame(t)) } }
  frame(now) {
    this.raf = 0
    const dt = this.last === null ? 1 / 60 : Math.min(.04, (now - this.last) / 1000); this.last = now; this.time += dt
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, goal = this.hold ?? this.v
    // thick metal: it starts slowly, keeps running, and settles without a bounce
    const pull = (goal - this.at) * 46 - this.speed * 11
    this.speed = clamp(this.speed + pull * dt, -7, 7); this.at += this.speed * dt
    if (calm) { this.at = this.v; this.speed = 0 }
    if (Math.abs(goal - this.at) < .0008 && Math.abs(this.speed) < .004) { this.at = goal; this.speed = 0 }
    const run = clamp(Math.abs(this.speed) / 1.6); this.push += (Math.max(run, this.held ? .35 : 0) - this.push) * (1 - Math.exp(-dt * 7))
    let warm = 0
    for (let i = 0; i < 5; i++) {
      const wet = this.at > i + .02, near = clamp(1.25 - Math.abs(this.at - i - .5) * .62), want = calm || !wet ? 0 : this.held ? .55 + near * .5 : run * near
      const h = this.heat[i], up = want > h
      this.heat[i] = clamp(h + (want - h) * (1 - Math.exp(-dt * (up ? 9 : wet ? 1.9 + i * .10 : 9)))); warm = Math.max(warm, this.heat[i])
    }
    // set and polished: one light runs over it
    if (warm > .3) this.sweep = -1.5; else if (this.v && this.sweep < 1.8 && this.sweep > -3) this.sweep += dt * 2.3
    this.draw()
    if (this.held || this.speed || warm > .003 || this.push > .003 || (this.v && this.sweep > -3 && this.sweep < 1.8)) this.raf = requestAnimationFrame(t => this.frame(t))
  }
  draw() {
    const { gl, u, canvas } = this
    if (!gl || !canvas.width) return
    const g = getComputedStyle(this).getPropertyValue('--ground').trim() || '#17161a'
    if (g !== this.was) { this.was = g; const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.canvas.width = c.canvas.height = 1; c.fillStyle = g; c.fillRect(0, 0, 1, 1); this.rgb = [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255) }
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT)
    u('size', canvas.width, canvas.height); u('fill', this.at <= 0 ? -1 : this.at + (this.at >= 5 ? .3 : 0)); u('push', this.push); u('time', this.time); u('sweep', this.sweep); u('ground', ...this.rgb)
    gl.uniform1fv(gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'heat'), this.heat)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}
customElements.get('gold-stars') || customElements.define('gold-stars', GoldStars)
export { GoldStars }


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
