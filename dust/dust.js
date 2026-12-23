/*
  dust.js: turn any element into dust, and put it back together.
  No dependencies. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    import { dust } from './dust.js'

    const gone = dust(row)      // blows it away, the page closes the gap
    await gone.done             // it is gone: delete it from your data here
    gone.undo()                 // or bring it back, grain by grain

  Options: dust(row, { grain: 1, time: 2100, wind: 1, from: 'right' })
*/
const now = () => performance.now()
const mix = (a, b, t) => a + (b - a) * t
const clamp = t => Math.min(1, Math.max(0, t))
const gentle = t => t * t * (3 - 2 * t)

// Every grain knows its whole path from its number and the progress p, so undo is the same path backwards.
const GRAIN = `#version 300 es
  precision highp float;
  uniform vec2 page; uniform vec4 box, look; uniform float seed, p;
  out vec2 at; out float alpha, heat, soft;
  float hash(vec2 v) { v = fract(v * vec2(123.34, 456.21) + seed); v += dot(v, v + 45.32); return fract(v.x * v.y); }
  float noise(vec2 v) {
    vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  // air that swirls and never bunches up: the curl of a noise field
  vec2 swirl(vec2 v) {
    float e = .08;
    return vec2(noise(v + vec2(0, e)) - noise(v - vec2(0, e)), noise(v - vec2(e, 0)) - noise(v + vec2(e, 0))) / (2. * e);
  }
  void main() {
    float grain = look.x, side = look.w, wide = ceil(box.z / grain);
    vec2 spot = (vec2(mod(float(gl_VertexID), wide), floor(float(gl_VertexID) / wide)) + .5) * grain;
    at = spot / box.zw;
    float r = hash(spot * .173), q = hash(spot * .311 + 7.);
    float across = side > 0. ? 1. - at.x : at.x;
    float edge = (noise(spot * .022 + seed) - .5) * .3 + (noise(spot * .09 + seed) - .5) * .12;
    float wait = clamp(across * .8 + edge * .8 + r * r * .1 + .06, 0., 1.) * .54;
    float t = clamp((p - wait) / (.34 + .12 * q), 0., 1.);
    // a gust: grains lift, get caught, stream away in long curls
    float push = t * t * (1.7 - .7 * t), size = box.w;
    vec2 pos = spot;
    pos.x += side * look.z * push * (110. + 330. * r * q + 90. * q);
    pos.y -= abs(look.z) * push * (34. + 170. * q * q);
    vec2 wave = pos * .011 + vec2(-side * p * 1.6, p * .7);
    pos += (swirl(wave) * 46. + swirl(wave * 2.7 + 9.) * 13.) * smoothstep(0., .7, t);
    // some grains come close to the eye, big and out of focus
    float near = step(.985, r) * t;
    pos += (vec2(side * 60., -50.) * q) * near;
    soft = near;
    heat = t > 0. ? exp(-t * 9.) : smoothstep(.035, 0., wait - p) * .75;
    alpha = t > 0. ? (1. - smoothstep(.45, 1., t)) * mix(1., .4, near) : 1.;
    vec2 clip = (box.xy + pos) / page * 2. - 1.;
    gl_Position = vec4(alpha > 0. ? vec2(clip.x, -clip.y) : vec2(9), 0, 1);
    gl_PointSize = ceil(grain * look.y) * (t > 0. ? mix(1.25, .7, t) + near * 7. : 1.);
  }`
const COLOUR = `#version 300 es
  precision highp float;
  uniform sampler2D picture; in vec2 at; in float alpha, heat, soft; out vec4 color;
  void main() {
    vec4 c = texture(picture, at);
    float round = soft > 0. ? smoothstep(.5, .1, length(gl_PointCoord - .5)) : 1.;
    // the rim glows for a moment before it lets go
    c.rgb = mix(c.rgb, (c.rgb * .5 + .62) * c.a, heat);
    color = c * alpha * round;
  }`

export function dust(el, { grain = 1, time = 2100, wind = 1, from = 'right' } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const saved = el.getAttribute('style')
  const parent = getComputedStyle(el.parentNode)
  const gap = parent.display.includes('flex') || parent.display.includes('grid') ? parseFloat(parent.rowGap) || 0 : 0
  const box = el.getBoundingClientRect()
  const css = getComputedStyle(el), margins = [parseFloat(css.marginTop), parseFloat(css.marginBottom)]
  let canvas, gl, progress, count, picture, ratio, goal = 1, at = 0, last, frame, finish
  let done = new Promise(r => finish = r)

  const start = snapshot(el, box).then(shot => {
    ;({ picture, ratio } = shot)
    if (!calm) prepare()
    el.style.pointerEvents = 'none'
    last = now()
    tick()
  })

  function prepare() {
    // the canvas covers the window, one GPU point per grain, so 100 000 of them are no problem
    canvas = document.createElement('canvas')
    canvas.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:2147483647'
    canvas.setAttribute('aria-hidden', 'true')
    const w = innerWidth, h = innerHeight
    canvas.style.width = w + 'px'
    canvas.style.height = h + 'px'
    canvas.width = w * ratio
    canvas.height = h * ratio
    canvas.style.transform = `translate(${scrollX}px, ${scrollY}px)`
    document.body.append(canvas)
    gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true })
    const make = (type, code) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, code)
      gl.compileShader(s)
      return s
    }
    const program = gl.createProgram()
    gl.attachShader(program, make(gl.VERTEX_SHADER, GRAIN))
    gl.attachShader(program, make(gl.FRAGMENT_SHADER, COLOUR))
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const set = (name, ...v) => gl['uniform' + v.length + 'f'](gl.getUniformLocation(program, name), ...v)
    set('page', w, h)
    set('box', box.left, box.top, box.width, box.height)
    set('look', grain, ratio, wind, from === 'left' ? -1 : 1)
    set('seed', Math.random() * 50)
    progress = gl.getUniformLocation(program, 'p')
    count = Math.ceil(box.width / grain) * Math.ceil(box.height / grain)
  }

  function draw(p) {
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(progress, p)
    gl.drawArrays(gl.POINTS, 0, count)
  }

  function tick() {
    const t = now()
    at = clamp(at + (goal ? 1 : -1) * (t - last) / (calm ? 200 : time))
    last = t
    if (calm) el.style.opacity = 1 - at
    else { el.style.opacity = 0; draw(at) }
    // the gap closes while the last grains are still in the air
    const close = gentle(clamp((at - .34) / .3))
    el.style.boxSizing = 'border-box'
    el.style.height = mix(box.height, 0, close) + 'px'
    el.style.minHeight = 0
    el.style.overflow = 'clip'
    el.style.paddingBlock = close ? 0 : ''
    el.style.marginTop = mix(margins[0], 0, close) + 'px'
    el.style.marginBottom = mix(margins[1], -gap, close) + 'px'
    if (at !== goal) return frame = requestAnimationFrame(tick)
    frame = 0
    canvas?.remove()
    if (goal) el.style.display = 'none'
    else saved === null ? el.removeAttribute('style') : el.setAttribute('style', saved)
    finish()
  }

  return {
    get done() { return done },
    async undo() {
      await start
      if (!goal) return done
      goal = 0
      done = new Promise(r => finish = r)
      el.style.display = ''
      if (canvas && !canvas.isConnected) document.body.append(canvas)
      last = now()
      if (!frame) tick()
      return done
    }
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
