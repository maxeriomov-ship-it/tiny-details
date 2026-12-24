/*
  fluid-slider.js: a range input that works like a piston in a glass tube full of liquid.
  No dependencies, WebGL2. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    <input type="range" min="0" max="100" value="40">

    import { fluidSlider } from './fluid-slider.js'

    const slider = fluidSlider(document.querySelector('input'), { color: '#ff3d5a' })
    slider.stop()          // take the effect off

  Options: color, height 56 (px). It stays a normal input: listen to "input" and "change",
  set .value and send an "input" event from code. Keyboard and screen readers work as before.
*/
const LIQUID = `#version 300 es
  precision highp float;
  out vec4 color;
  uniform vec2 size; uniform float ratio, tall, knob, left_, right_, time, stir, held; uniform vec3 tint;
  uniform float waves[7];

  float hash(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  float layers(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.; a *= .5; } return s; }
  float bar(vec2 p, float a, float b, float mid, float r) { return length(vec2(max(max(a - p.x, p.x - b), 0.), p.y - mid)) - r; }
  float bell(float x) { return exp(-x * x); }
  void main() {
    vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
    float mid = size.y * .5, R = tall * .5, r = R - 5.;
    float a = left_ + R, b = right_ - R;
    float glass = bar(p, a, b, mid, R), hole = bar(p, a, b, mid, r);
    vec4 sum = vec4(0.);

    // shadow under the tube, with some colour coming through the liquid
    float sh = bar(p - vec2(0., 11.), a, b, mid, R - 5.);
    float lit = smoothstep(knob + 20., knob - 30., p.x);
    vec3 glow = mix(vec3(.16, .15, .2), tint * .8, lit * .75);
    float soft = .30 * smoothstep(19., -8., sh);
    sum = vec4(glow, 1.) * soft;

    float in_ = smoothstep(.7, -.7, glass);
    if (in_ > 0.) {
      // the wall: light in the middle, dark where the glass turns away
      float v = (p.y - mid) / R;
      vec3 c = mix(vec3(.985), vec3(.86, .875, .90), smoothstep(-.9, 1., v));
      c -= .16 * smoothstep(-6., 0., glass) * (.4 + .6 * abs(v));
      if (hole < 0.) {
        // the empty part
        float w = (p.y - mid) / r;
        c = mix(vec3(.80, .815, .85), vec3(.955, .96, .975), smoothstep(-1., .9, w));
        c -= .20 * smoothstep(-7., 0., hole) * smoothstep(.6, -1., w);
        // a round tube bends what is inside
        float q = asin(clamp(w, -1., 1.)) / 1.5708, L = knob - left_ - 5.;
        float x = p.x + (noise(vec2(p.x * .02, 2.)) - .5) * 2.;
        float u = clamp((x - left_ - 5.) / L, 0., 1.), top = 0.;
        for (int i = 0; i < 7; i++) top += waves[i] * cos(3.14159 * float(i + 1) * u);
        top += stir * (sin(x * .11 - time * 9.) + .6 * sin(x * .19 + time * 12.)) * 1.3;
        float rise = 1.5 * exp(-(knob - 11. - p.x) / 6.) + 1.5 * exp(-(p.x - left_ - 5.) / 5.);   // it climbs the walls a little
        float level = mid - r * .52 + top * r * .02 - rise, back = level - 5.5 - .06 * abs(top) ;
        float y = p.y;
        float wet = smoothstep(-.7, .7, y - back) * smoothstep(.7, -.7, p.x - knob + 6.);
        if (wet > 0.) {
          float deep = clamp((y - level) / (r * 1.5), 0., 1.);
          vec3 k = mix(tint * 1.12 + .10, tint * .62, pow(deep, 1.2));
          // light goes through and gathers at the bottom
          float swirl = layers(vec2(p.x * .022 - time * .12, q * 1.4 + time * .1) + layers(vec2(p.x * .015, q + time * .13)) * 1.6);
          k += tint * max(swirl - .40, 0.) * .85;
          k += (tint * .7 + .25) * bell((w - .70 + (swirl - .5) * .25) * 5.) * .8;
          k += (tint * .5 + .12) * exp(-(knob - p.x) / 40.) * .35;
          k *= 1. - .42 * smoothstep(-5., 0., hole);
          // the surface, seen a bit from above
          float face = smoothstep(.8, -.8, y - level);
          vec3 lid = tint * .86 + vec3(.34, .32, .33) + .22 * sin(x * .09 + top * .9 - time * 1.5);
          k = mix(k, lid, face * .85);
          k += .55 * bell((y - level) * .9) * (.45 + .55 * noise(vec2(x * .05 - time, 3.)));
          k += .30 * bell((y - back) * 1.1);
          // bubbles, more of them when it is stirred
          for (int i = 0; i < 16; i++) {
            float n = float(i), h = hash(vec2(n, 3.)), l = 1.1 + 2.4 * hash(vec2(n, 7.));
            float go = fract(h + time / l), at = left_ + 14. + (L - 30.) * hash(vec2(n, floor(h + time / l)));
            float s = (1. + 2.9 * hash(vec2(n, 5.))) * smoothstep(0., .2, go) * step(hash(vec2(n, 11.)), .22 + stir * 1.2);
            vec2 m = vec2(at + sin(go * 9. + n) * 3., mix(mid + r * .86, level + s, go));
            float o = length(p - m) - s;
            k += .34 * bell(o * 1.4) * step(.4, s) + .8 * bell(length(p - m + s * .4) * 1.3) * step(1.2, s);
          }
          c = mix(c, k, wet);
        }
      }
      // reflections on the front of the glass
      float ends = smoothstep(0., 26., p.x - left_) * smoothstep(0., 26., right_ - p.x);
      c += .80 * bell((v + .66) * 13.) * ends * (.75 + .25 * noise(vec2(p.x * .01, 1.)));
      c += .16 * smoothstep(-.60, -.48, v) * smoothstep(-.12, -.42, v) * ends;
      c += .30 * bell((v - .82) * 14.) * ends;
      c += .6 * bell((glass + 1.6) * .9) * smoothstep(.2, -.9, v);
      sum = sum * (1. - in_) + vec4(clamp(c, 0., 1.), 1.) * in_;
    }

    // the piston
    float kw = 13. + held * 1.2, kh = R + 7. + held * 1.5;
    vec2 kp = p - vec2(knob, mid);
    float ks = length(max(abs(kp - vec2(0., 7.)) - vec2(kw - 11., kh - 11.), 0.)) - 11.;
    sum = sum * (1. - .30 * smoothstep(13., -4., ks)) + vec4(.08, .07, .12, 1.) * .30 * smoothstep(13., -4., ks);
    float kd = length(max(abs(kp) - vec2(kw - 11., kh - 11.), 0.)) - 11., ka = smoothstep(.7, -.7, kd);
    if (ka > 0.) {
      float x = kp.x / kw, y = kp.y / kh;
      vec3 c = mix(vec3(1.), vec3(.86, .87, .90), smoothstep(-1., 1., y));
      c -= .22 * pow(abs(x), 5.) + .10 * smoothstep(.2, 1., x);
      c -= .22 * smoothstep(-2.2, 0., kd);
      c += .3 * bell((kd + 3.) * .8) * smoothstep(.3, -.8, y);
      // the liquid shines on its side
      c = mix(c, tint * 1.05 + .12, .38 * smoothstep(-.35, -1., x) * smoothstep(-.75, .1, y));
      float grip = min(abs(kp.x), abs(abs(kp.x) - 4.6));
      float in2 = smoothstep(8.5, 7.5, abs(kp.y));
      c = mix(c, vec3(.60, .61, .66), smoothstep(1.3, .5, grip) * in2);
      c = mix(c, vec3(1.), smoothstep(.9, .2, abs(min(abs(kp.x - 1.4), abs(abs(kp.x - 1.4) - 4.6)))) * in2 * .8);
      sum = sum * (1. - ka) + vec4(clamp(c, 0., 1.), 1.) * ka;
    }
    color = sum;
  }`

export function fluidSlider(input, { color = '#ff3d5a', height = 56 } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, SIDE = 14, PAD = 30
  const canvas = document.createElement('canvas'), wrap = document.createElement('span')
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true })
  if (!gl) return { stop() {} }                       // the plain input stays
  const set = shader(gl, LIQUID), saved = input.getAttribute('style')
  let width, frame = 0, last = 0, x, v = 0, held = 0, down = false, stir = 0
  const born = performance.now()
  // the surface is a sum of seven standing waves, the piston pushes them
  const waves = Array.from({ length: 7 }, () => ({ a: 0, v: 0 }))

  wrap.style.cssText = `position:relative;display:block;height:${height}px`
  input.before(wrap)
  wrap.append(canvas, input)
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = `position:absolute;left:${-SIDE}px;top:${-PAD}px;pointer-events:none;border-radius:${height}px`
  input.style.cssText += `;position:absolute;top:0;left:${height / 2 - 8}px;width:calc(100% - ${height - 16}px);height:100%;margin:0;opacity:0;cursor:pointer;touch-action:pan-y`

  const part = () => { const lo = +input.min || 0, hi = input.max === '' ? 100 : +input.max; return (input.value - lo) / (hi - lo || 1) }
  const place = () => SIDE + height * .5 + part() * (width - height)

  function measure() {
    width = wrap.offsetWidth
    const ratio = Math.min(3, Math.max(1, devicePixelRatio)), w = width + SIDE * 2, h = height + PAD * 2
    canvas.width = w * ratio
    canvas.height = h * ratio
    canvas.style.width = w + 'px'
    canvas.style.height = h + 'px'
    gl.viewport(0, 0, canvas.width, canvas.height)
    const dot = document.createElement('canvas').getContext('2d')
    dot.fillStyle = color
    dot.fillRect(0, 0, 1, 1)
    set('tint', ...[...dot.getImageData(0, 0, 1, 1).data].slice(0, 3).map(c => c / 255))
    set('size', w, h)
    set('ratio', ratio)
    set('tall', height)
    set('left_', SIDE)
    set('right_', SIDE + width)
    x = place()
    wake()
  }

  function tick(t) {
    const dt = Math.min(.05, (t - last) / 1000)
    last = t
    const goal = place(), n = Math.max(1, Math.ceil(dt / .004)), k = dt / n
    for (let i = 0; i < n && k > 0; i++) {
      const old = v
      v += ((goal - x) * 2600 - v * 98) * k
      x += v * k
      const push = calm ? 0 : (v - old) / k, L = Math.max(60, x - SIDE)
      waves.forEach((w, m) => {
        const q = (m + 1) * Math.PI / L, speed = 5200 * q * Math.tanh(q * height * .7)
        // moving the wall raises the liquid in front of it and drags it behind
        w.v += (-speed * w.a - (1.7 + m * .7) * w.v + (m % 2 ? .16 : -.3) / (m + 1) * push * .035 + (m % 2 ? .5 : -.9) / (m + 1) * v * .13) * k
        w.a += w.v * k
        w.a = Math.max(-16, Math.min(16, w.a))
      })
    }
    held += ((down ? 1 : 0) - held) * Math.min(1, dt * 16)
    const busy = waves.reduce((s, w) => s + Math.abs(w.a), 0)
    stir += (Math.min(1, Math.abs(v) / 900 + busy / 40) - stir) * Math.min(1, dt * (Math.abs(v) > 60 ? 9 : 1.5))
    set('time', (t - born) / 1000)
    set('knob', x)
    set('held', held)
    set('stir', calm ? 0 : stir)
    set('waves', waves.map(w => w.a), 1)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    frame = seen && (!calm || Math.abs(goal - x) > .1) ? requestAnimationFrame(tick) : 0   // bubbles never stop, but only on screen
  }

  let seen = true
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick) } }
  const press = () => { down = true; wake() }, free = () => { down = false; wake() }
  input.addEventListener('input', wake)
  input.addEventListener('pointerdown', press)
  addEventListener('pointerup', free)
  addEventListener('pointercancel', free)
  const watch = new ResizeObserver(measure), eye = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; if (seen) wake() })
  watch.observe(wrap)
  eye.observe(wrap)
  measure()

  return {
    stop() {
      cancelAnimationFrame(frame)
      watch.disconnect()
      eye.disconnect()
      removeEventListener('pointerup', free)
      removeEventListener('pointercancel', free)
      input.removeEventListener('input', wake)
      input.removeEventListener('pointerdown', press)
      saved === null ? input.removeAttribute('style') : input.setAttribute('style', saved)
      wrap.replaceWith(input)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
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
