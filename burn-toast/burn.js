/*
  burn.js: an "Undo" toast that burns away while there is still time to undo.
  No dependencies. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    import { burn } from './burn.js'

    const fire = burn(toast, { time: 4000 })      // the fire reaches the far edge exactly in 4 seconds
    undoButton.onclick = () => fire.undo()        // the fire goes back and the toast is whole again
    if (await fire.done) deleteForReal()          // true: burnt to the end, false: undone

  Options: burn(toast, { time: 4000, delay: 0, from: 'left', flame: 1, pauseOnHover: true })
  If the toast slides in, call burn() first, show the toast after await fire.ready, and give the slide its time in delay.
  Put the Undo button on the side the fire reaches last. It stays a real button the whole time.
*/
const now = () => performance.now()
const clamp = t => Math.min(1, Math.max(0, t))

const PAGE = `#version 300 es
  in vec2 a; void main() { gl_Position = vec4(a, 0, 1); }`
const FIRE = `#version 300 es
  precision highp float;
  uniform sampler2D picture;
  uniform vec2 size; uniform vec4 box;              // canvas and toast, in css pixels
  uniform float ratio, front, side, heat, time, seed, flame;
  out vec4 color;
  float hash(vec2 v) { v = fract(v * vec2(123.34, 456.21) + seed); v += dot(v, v + 45.32); return fract(v.x * v.y); }
  float noise(vec2 v) {
    vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  float layers(vec2 v) { return noise(v) * .54 + noise(v * 2.1 + 4.) * .29 + noise(v * 4.7 + 9.) * .17; }
  // how far a point of the paper is from the fire: plus is still paper, minus is gone
  float left(vec2 q) {
    float x = side > 0. ? q.x : box.z - q.x;
    return x + (layers(q * .026) - .5) * 62. + (noise(q * .23) - .5) * 7. - front;
  }
  float inside(vec2 q) {
    vec2 d = abs(q - box.zw * .5) - box.zw * .5 + 14.;
    return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - 14.;
  }
  void main() {
    vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio - box.xy;
    vec4 sum = vec4(0);
    float d = left(p), near = side > 0. ? p.x - front : box.z - p.x - front;

    // the paper: it warps, browns, chars and glows along the edge
    if (inside(p) < 1. && d > -5. && near < 122.) {
      float curl = exp(-max(d, 0.) / 13.) * heat;
      vec2 at = p + vec2(-side * 5., 3.) * curl * (noise(p * .06 + time * .4) - .2);
      vec4 c = texture(picture, clamp(at / box.zw, 0., 1.));
      float grain = noise(p * .9) * .5 + noise(p * .31) * .5;
      float toast = smoothstep(64., 10., d + grain * 22.) * heat;
      c.rgb = mix(c.rgb, c.rgb * vec3(.80, .56, .30), toast);
      c.rgb = mix(c.rgb, c.a * vec3(.09, .05, .035), smoothstep(24., 9., d + grain * 12.) * heat);
      c.rgb += c.a * vec3(1., .5, .2) * exp(-max(d, 0.) / 24.) * .20 * heat * (.8 + .2 * noise(vec2(time * 9., 1)));
      float beat = .55 + .45 * noise(vec2(p.y * .12, time * 3.) + p.x * .05);
      float ember = smoothstep(5.5, 0., abs(d - .5)) * beat;
      c.rgb = mix(c.rgb, mix(vec3(.95, .16, .02), vec3(1., .82, .42), ember * ember) * c.a * (.5 + ember), ember * heat);
      c *= smoothstep(-5., -2.5, d) * smoothstep(122., 98., near);   // further on it is the real toast
      sum = c;
    }

    // everything hot is near the front, the rest of the canvas costs nothing
    if (heat > .001 && abs(near) < 150.) {
      float up = 0., shift = hash(floor(p * ratio));
      for (int i = 0; i < 16; i++) {
        float h = (float(i) + shift) / 16.;
        float sway = (noise(vec2(p.y * .021 + time * 2.9, p.x * .012 + 3.)) - .5) * 44. * h + (noise(vec2(p.y * .06 + time * 5.2, p.x * .04)) - .5) * 20. * h;
        vec2 q = p + vec2(sway + side * 5. * h, h * 74. * flame);
        if (q.y < 1. || q.y > box.w - 1. || q.x < 0. || q.x > box.z) continue;
        float e = left(q);
        up += smoothstep(-11., -1., e) * smoothstep(9., 1., e) * pow(1. - h, 1.25);
      }
      float lick = layers(vec2(p.x * .055, p.y * .030 + time * 3.6));
      float fire = clamp(up * .34 * smoothstep(.22, .72, lick + .12) * 1.5, 0., 1.25) * heat * flame;
      vec3 hot = mix(vec3(.75, .07, .01), vec3(1., .42, .05), smoothstep(.05, .4, fire));
      hot = mix(hot, vec3(1., .84, .42), smoothstep(.35, .85, fire));
      hot = mix(hot, vec3(1., .98, .88), smoothstep(.85, 1.2, fire));
      fire *= 1. - .82 * smoothstep(3., 10., d) * step(inside(p), 0.);      // keep the charred edge in sight
      float a = smoothstep(.02, .5, fire);
      sum = sum * (1. - a * .85) + vec4(hot * a, a * .85);
      // the light it throws on the page around
      vec2 far = vec2(near, max(0., max(-p.y, p.y - box.w)) * 1.2 + max(0., -p.y) * -.2);
      float lamp = exp(-dot(far, far) / 3600.) * (.75 + .25 * noise(vec2(time * 7., 5.))) * heat * smoothstep(-6., 30., front) * smoothstep(box.z + 30., box.z - 20., front);
      sum.rgb += vec3(1., .36, .08) * lamp * .17; sum.a = min(1., sum.a + lamp * .05);
      // sparks
      for (int i = 0; i < 14; i++) {
        float n = float(i), life = .8 + .7 * hash(vec2(n, 3.)), t = time / life + hash(vec2(n, 8.)), k = fract(t), turn = floor(t);
        vec2 r = vec2(hash(vec2(n, turn)), hash(vec2(turn, n + 20.)));
        float at = front - k * life * 20.;
        vec2 s = vec2(side > 0. ? at : box.z - at, box.w * r.x) + vec2((r.y - .5) * 80. * k + sin(k * 9. + n) * 7., -k * (50. + 90. * r.y));
        float glow = smoothstep(2.1, .3, length(p - s)) * (1. - k) * step(.25, r.y);
        sum += vec4(1., .62, .22, .5) * glow * heat;
      }
    }
    color = sum;
  }`

export function burn(el, { time = 4000, delay = 0, from = 'left', flame = 1, pauseOnHover = true } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const saved = el.getAttribute('style'), PAD = 92
  let stage, canvas, gl, uniform, at = 0, heat = 0, goal = 1, held = false, last, began, frame, finish, stopped = false, wide
  const done = new Promise(r => finish = r)

  // fonts and the shader are made ready first; the picture is taken when the toast has stopped moving
  const ready = calm ? Promise.resolve() : fontFaces(families(el)).then(() => { hearths.length || hearths.push(hearth()) })
  ready.then(() => { began = now(); wait() })
  function wait() {
    if (stopped) return
    if (now() - began < delay && goal) return frame = requestAnimationFrame(wait)
    const go = () => { last = began = now(); tick() }
    calm || !goal ? go() : snapshot(el, el.getBoundingClientRect()).then(prepare).then(go)
  }

  const hover = on => () => { if (pauseOnHover) held = on }
  const events = { pointerenter: hover(true), pointerleave: hover(false), focusin: hover(true), focusout: hover(false) }
  for (const name in events) el.addEventListener(name, events[name])

  function prepare({ picture, ratio, width, height }) {
    if (stopped) return
    stage = hearths.pop() || hearth()
    ;({ canvas, gl, uniform } = stage)
    // whole css pixels, so the picture lands on the same pixels as the real toast
    const w = Math.ceil(width) + PAD * 2, h = Math.ceil(height) + PAD * 2
    canvas.width = w * ratio
    canvas.height = h * ratio
    canvas.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;pointer-events:none;z-index:2147483646`
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(uniform.size, w, h)
    gl.uniform1f(uniform.ratio, ratio)
    gl.uniform1f(uniform.side, from === 'right' ? -1 : 1)
    gl.uniform1f(uniform.seed, Math.random() * 40)
    gl.uniform1f(uniform.flame, flame)
    wide = width
    document.body.append(canvas)
  }

  function tick() {
    const t = now(), dt = Math.min(64, t - last)
    last = t
    if (stopped) return
    const age = t - began
    if (!goal) at = Math.max(0, at - dt / 420 * Math.max(.3, at))
    else if (!held) at = clamp(at + dt / time)
    heat += ((goal ? held ? .55 : 1 : clamp(at * 3)) - heat) * Math.min(1, dt / (goal ? 260 : 120))
    if (canvas) {
      const b = el.getBoundingClientRect(), x = Math.floor(b.left), y = Math.floor(b.top)
      canvas.style.transform = `translate(${x - PAD}px, ${y - PAD}px)`
      // only the burning part is a picture: the rest stays the real toast, so nothing jumps
      const front = -36 + at * (wide + 72), cut = `${Math.round(front + 98)}px`
      mask(front > -98 ? `linear-gradient(${from === 'right' ? 270 : 90}deg, #0000 ${cut}, #000 ${cut})` : 'none')
      gl.uniform4f(uniform.box, PAD + b.left - x, PAD + b.top - y, b.width, b.height)
      gl.uniform1f(uniform.front, front)
      gl.uniform1f(uniform.heat, heat * (at > .97 ? (1 - at) / .03 : 1))
      gl.uniform1f(uniform.time, age / 1000)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    } else el.style.opacity = goal ? 1 - Math.max(0, at - .97) / .03 : 1
    if (goal ? at < 1 : at > .002) return frame = requestAnimationFrame(tick)
      end(!!goal)
  }

  function mask(image) {
    for (const name of ['mask', 'webkitMask']) if (name + 'Image' in el.style) { el.style[name + 'Image'] = image; el.style[name + 'Clip'] = 'no-clip' }
  }

  function end(burnt) {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    canvas?.remove()
    if (stage) hearths.push(stage)            // the next toast takes the same one
    for (const name in events) el.removeEventListener(name, events[name])
    saved === null ? el.removeAttribute('style') : el.setAttribute('style', saved)
    if (burnt) el.style.visibility = 'hidden'
    finish(burnt)
  }

  return {
    done,
    ready,
    end: () => end(true),                       // burn it at once, for example when the next toast is coming
    undo() { goal = 0; return done },
    pause() { held = true },
    resume() { held = false }
  }
}

// One canvas with the shader ready. It is made while the page is idle, so the first toast does not stutter.
const hearths = []
function hearth() {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true })
  const program = gl.createProgram(), uniform = {}
  for (const [type, code] of [[gl.VERTEX_SHADER, PAGE], [gl.FRAGMENT_SHADER, FIRE]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, code)
    gl.compileShader(s)
    gl.attachShader(program, s)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const a = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(a)
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  for (const n of ['size', 'box', 'ratio', 'front', 'side', 'heat', 'time', 'seed', 'flame']) uniform[n] = gl.getUniformLocation(program, n)
  return { canvas, gl, uniform }
}
if (typeof document !== 'undefined') (self.requestIdleCallback || setTimeout)(() => hearths.length || hearths.push(hearth()))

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
  return { picture, ratio, width: box.width, height: box.height }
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

const families = el => [el, ...el.querySelectorAll('*')].map(e => getComputedStyle(e).fontFamily).join()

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
