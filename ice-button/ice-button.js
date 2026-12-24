/*
  ice-button.js: a disabled button frozen in ice. It thaws as the form fills up.
  No dependencies, WebGL2. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    import { iceButton } from './ice-button.js'

    const ice = iceButton(document.querySelector('#submit'))
    ice.melt(0.5)          // 0 is frozen, 1 is free. Call it on every input
    ice.stop()             // take the effect off

  Until it reaches 1 the button is disabled for real, so nothing can be sent early.
*/
const clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t))

const ICE = `#version 300 es
  precision highp float;
  out vec4 color;
  uniform vec2 size; uniform vec4 box; uniform float ratio, corner, time, melt, wet, seed, sweep;
  uniform vec3 drops[10];
  uniform sampler2D button;

  float hash(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.53); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  float layers(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.; a *= .5; } return s; }
  float round_(vec2 p, float grow, float r) {
    vec2 h = box.zw * .5 + grow, q = abs(p - box.xy - box.zw * .5) - h + r;
    return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
  }
  float join(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }

  // the block of ice: below zero is inside
  float block(vec2 p) {
    float d = round_(p, 6., corner + 5.) + (noise(p * .045 + seed) - .5) * 9. + (noise(p * .15 + seed) - .5) * 2.5;
    float low = box.y + box.w + 2.;
    if (p.y > low - 12.) for (int i = 0; i < 11; i++) {
      float n = float(i), r = hash(vec2(n, seed)), x = box.x + box.z * (n + .5 + (r - .5) * .8) / 11.;
      float len = (10. + 40. * hash(vec2(seed, n + 3.))) * clamp(1. - melt * 1.7, 0., 1.);
      float k = (p.y - low + 6.) / (len + 6.);
      float cone = abs(p.x - x - sin(p.y * .13 + n) * .9) - mix(7.5, .9, clamp(k, 0., 1.)) * (.65 + r * .5);
      d = join(d, max(cone, (k - 1.) * len), 9.);
    }
    // it goes from the edges first, then breaks into islands
    return d + pow(melt, 1.9) * (box.w * .58 + 8. + box.w * .5 * noise(p * vec2(.021, .034) + seed * 2.));
  }
  vec3 cells(vec2 p) {
    vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; vec2 id;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), o = vec2(hash(i + g), hash(i + g + 41.));
      float d = length(g + o - f);
      if (d < a) { b = a; a = d; id = i + g; } else if (d < b) b = d;
    }
    return vec3(b - a, hash(id), hash(id + 9.));
  }
  float height(vec2 p) {
    float k = 1. - clamp(-block(p) / 13., 0., 1.);
    vec3 c = cells(p * .032 + seed);
    return sqrt(max(0., 1. - k * k)) * 11. + layers(p * .055 + seed) * 7. + (c.y - .5) * 2.6 * smoothstep(0., .12, c.x) + noise(p * .34) * .55;
  }
  vec4 under(vec2 p) {
    vec2 q = (p - box.xy) / box.zw;
    vec4 c = texture(button, clamp(q, .002, .998));
    return c * step(round_(p, 0., corner), 0.);
  }
  void main() {
    vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
    vec4 sum = vec4(0.);
    float body = round_(p, 0., corner), d = block(p);

    // what has melted stays as beads of water
    float gone = smoothstep(-1., 7., d) * wet;
    if (gone > 0. && body < -2.) {
      for (int l = 0; l < 2; l++) {
        float s = l == 0 ? 25. : 13.;
        vec2 g = floor(p / s), o = vec2(hash(g + seed), hash(g + 17.)), at = (g + .25 + .5 * o) * s;
        float r = s * (.10 + .17 * hash(g + 5.)) * step(.45, hash(g + 29.)) * gone, m = length(p - at);
        if (m < r) {
          vec2 v = (p - at) / r;
          vec4 c = under(at - (p - at) * 1.8);
          c.rgb *= .84 + .34 * v.y;
          c.rgb += .95 * smoothstep(.42, .1, length(v - vec2(-.32, -.42)));
          c.a = 1.;
          sum = mix(sum, c, smoothstep(r, r - 1., m));
        }
      }
    }
    // light on the wet button
    if (body < 0.) sum += vec4(vec3(1.), .5) * .5 * exp(-pow((p.x + p.y * .5 - box.x - sweep * (box.z + 160.) + 60.) / 22., 2.)) * step(.001, sweep) * (1. - sum.a);

    // falling water
    float w = 99.;
    for (int i = 0; i < 10; i++) if (drops[i].z > 0.) {
      vec2 v = p - drops[i].xy; v.y *= v.y < 0. ? .55 : 1.;
      w = join(w, length(v) - drops[i].z, 5.);
    }
    float a = smoothstep(.7, -.7, d);
    if (a > 0.) {
      vec2 g = vec2(height(p + vec2(1, 0)) - height(p - vec2(1, 0)), height(p + vec2(0, 1)) - height(p - vec2(0, 1))) * .5;
      vec3 n = normalize(vec3(-g, 1.));
      float thick = clamp(-d / 16., 0., 1.);
      vec4 back = under(p - g * 9. * thick);
      vec4 fringe = under(p - g * 11. * thick);
      back.b = mix(back.b, fringe.b, .7);
      vec3 blue = vec3(.62, .84, .97);
      vec3 c = mix(blue * .86, back.rgb * mix(vec3(1.), vec3(.80, .94, 1.04), thick), back.a);
      float solid = mix(.62, 1., back.a);
      c = mix(c, vec3(.60, .82, .96), (.40 - .26 * melt) * (.35 + .65 * thick));
      // frost: feathers on the surface, thick at first, gone before the ice is
      vec2 q = p * .03 + seed; q += (vec2(noise(q * 2.), noise(q * 2. + 9.)) - .5) * 1.5;
      float feather = 1. - abs(2. * noise(q * vec2(5., 1.6) + noise(q * 7.) * 1.4) - 1.);
      float snow = clamp((layers(p * .04 + seed * 3.) - .22 + .36 * feather * feather) * 1.7, 0., 1.);
      snow = clamp(snow + .55 * smoothstep(9., 0., -d), 0., 1.) * clamp(1. - melt * 1.25, 0., 1.);
      snow *= .80 + .34 * hash(floor(p * ratio * .7));
      c = mix(c, vec3(.90, .965, 1.), snow * .9); solid = max(solid, snow * .95);
      // cracks deep inside
      vec3 k = cells((p - g * 5.) * .019 + seed * 1.7);
      float crack = smoothstep(.055, .0, k.x) * smoothstep(.25, .7, noise(p * .03 + 4.));
      c = mix(c, vec3(.88, .96, 1.), crack * .6 * (1. - snow * .6));
      c += (k.y - .5) * .13;
      // air caught in the block
      vec2 u = (p - g * 3.) / 7.; vec2 iu = floor(u);
      float air = step(.86, hash(iu + 3.)) * smoothstep(.24, .1, length((fract(u) - .5) * vec2(1., .6)));
      c += air * .34;
      // light: a lamp above left, the sky, a dark line where the ice turns away
      vec3 lamp = normalize(vec3(-.45, -.75, .62)), h = normalize(lamp + vec3(0, 0, 1));
      float edge = 1. - n.z;
      c *= 1. - .34 * smoothstep(.25, .75, edge) * step(0., g.y * -1. + .1);
      c += pow(max(dot(n, h), 0.), 70.) * 1.25 + pow(max(dot(n, normalize(vec3(.6, .5, .7))), 0.), 34.) * .22;
      c += vec3(.75, .9, 1.) * smoothstep(3.2, .6, -d) * .42;
      c += smoothstep(.985, 1., hash(floor(p * ratio * .5) + floor(time * 3.))) * .35 * snow;
      sum = sum * (1. - a * solid) + vec4(clamp(c, 0., 1.1), 1.) * a * solid;
    }
    float aw = smoothstep(.6, -.6, w);
    if (aw > 0.) {
      float e = clamp(-w / 4., 0., 1.);
      vec4 c = vec4(mix(vec3(.30, .52, .68), vec3(.82, .94, 1.), e) , 1.) * mix(.9, .55, e);
      c += .9 * smoothstep(.5, 1., noise(p * .6)) * e * .4;
      sum = sum * (1. - aw * c.a) + c * aw;
    }
    color = sum;
  }`

export function iceButton(button) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, SIDE = 26, TOP = 22, LOW = 96
  const canvas = document.createElement('canvas'), seed = 3 + Math.random() * 9
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true })
  const set = gl && shader(gl, ICE)
  let goal = 0, melt = 0, wet = 0, sweep = 0, frame = 0, last = 0, box, ratio, born = performance.now(), next = 0, stopped, stuck
  const drops = []
  const parent = document.createElement('span')
  parent.setAttribute('aria-hidden', 'true')
  parent.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:2'
  canvas.style.position = 'absolute'
  parent.append(canvas)
  button.after(parent)
  button.disabled = true

  async function measure() {
    const b = button.getBoundingClientRect()
    if (!b.width || stopped) return
    const off = button.disabled
    button.disabled = false                         // the picture shows the button as it will be
    const shot = snapshot(button, b)
    button.disabled = off
    const { picture } = await shot
    if (stopped || !gl) return
    box = b
    ratio = Math.min(2.5, Math.max(1, devicePixelRatio))
    const w = b.width + SIDE * 2, h = b.height + TOP + LOW
    canvas.width = w * ratio
    canvas.height = h * ratio
    canvas.style.width = w + 'px'
    canvas.style.height = h + 'px'
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    set('size', w, h)
    set('ratio', ratio)
    set('box', SIDE, TOP, b.width, b.height)
    set('corner', Math.min(parseFloat(getComputedStyle(button).borderTopLeftRadius) || 0, b.height / 2))
    set('seed', seed)
    const p = parent.getBoundingClientRect()
    canvas.style.left = b.left - p.left - SIDE + 'px'
    canvas.style.top = b.top - p.top - TOP + 'px'
    wake()
  }

  function tick(t) {
    const dt = Math.min(.05, (t - last) / 1000)
    last = t
    const before = melt
    melt += (goal - melt) * (1 - Math.exp(-dt * (goal > melt ? 2.6 : 1.7)))
    if (Math.abs(goal - melt) < .004) melt = goal
    const speed = Math.max(0, melt - before) / (dt || 1)
    const done = goal === 1 && melt > .93
    wet += ((done ? 0 : melt > .02 ? 1 : 0) - wet) * Math.min(1, dt * (done ? 1.9 : 4))
    if (done) { sweep = Math.min(1, sweep + dt / 1.1); if (button.disabled) button.disabled = false } else sweep = 0
    // water runs off the lower edge while the ice shrinks
    next -= dt * (speed * 26 + (melt > .02 && !done ? .5 : 0))
    if (next < 0 && drops.length < 10 && box) {
      next = .35 + Math.random() * .6
      drops.push({ x: SIDE + box.width * (.05 + .9 * Math.random()), y: TOP + box.height + 5, r: 0, max: 2.2 + Math.random() * 2.2, v: 0 })
    }
    for (let i = drops.length; i--;) {
      const d = drops[i]
      if (d.r < d.max) { d.r += dt * 9; d.y += dt * 9 } else { d.v += 900 * dt; d.y += d.v * dt }
      if (d.y > TOP + box.height + LOW - 6) drops.splice(i, 1)
    }
    draw(t)
    if (melt !== goal || drops.length || (goal === 1 ? wet > .004 || sweep < 1 : melt > 0)) frame = requestAnimationFrame(tick)
    else frame = 0
    if (goal === 1 && !frame) canvas.style.visibility = 'hidden'
  }

  function draw(t) {
    if (!gl || !box) return
    set('time', (t - born) / 1000)
    set('melt', melt * 1.06)
    set('wet', wet)
    set('sweep', sweep < 1 ? 1 - (1 - sweep) ** 2 : 0)
    set('drops', Array.from({ length: 30 }, (_, i) => { const d = drops[i / 3 | 0]; return d ? [d.x, d.y, d.r * clamp((TOP + box.height + LOW - 6 - d.y) / 26)][i % 3] : 0 }), 3)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const wake = () => { canvas.style.visibility = ''; if (!frame && !stopped) { last = performance.now(); frame = requestAnimationFrame(tick) } }
  const watch = new ResizeObserver(() => { clearTimeout(stuck); stuck = setTimeout(measure, 60) })
  watch.observe(button)
  document.fonts?.ready.then(measure)

  return {
    melt(to) {
      goal = clamp(to)
      if (goal < 1) button.disabled = true
      if (calm || !gl) { melt = goal; button.disabled = goal < 1 }
      wake()
    },
    get melted() { return goal === 1 },
    stop() {
      stopped = true
      cancelAnimationFrame(frame)
      watch.disconnect()
      parent.remove()
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      button.disabled = goal < 1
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
