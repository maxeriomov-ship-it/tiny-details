/*
  peel-row.js: swipe a row and it peels off like a sticker.
  No dependencies, WebGL2. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    import { peelRow } from './peel-row.js'

    const peel = peelRow(row, {
      label: 'Remove', color: '#ff3b30',     // what is under the sticker
      onPeel: () => remove(row.id)           // the row is off and its place has closed
    })
    peel.off()                               // peel it from code, for a button or a key
    peel.stop()                              // take the effect off

  Options: back '#ffffff' (paper on the other side), part 0.42 (how far to pull before it lets go).
  Pull to the left with a finger or a mouse. Let go early and it sticks back. Delete key works too.
*/
const clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t))

const STICKER = `#version 300 es
  precision highp float;
  out vec4 color;
  uniform vec2 size, dir, lift; uniform vec4 box; uniform float ratio, corner, fold, bend, alpha; uniform vec3 back;
  uniform sampler2D row;

  float inside(vec2 m) {
    vec2 q = abs(m - box.zw * .5) - box.zw * .5 + corner;
    return smoothstep(.6, -.6, length(max(q, 0.)) + min(max(q.x, q.y), 0.) - corner);
  }
  float bell(float x) { return exp(-x * x); }
  // where the back of the sticker covers the point. Returns the place on the paper and how much is there
  vec4 over(vec2 p) {
    float u = dot(p - box.zw * .5, dir) - fold, run, turn = 3.14159;
    if (u > bend) return vec4(0.);
    if (u > 0.) { turn = 3.14159 - asin(u / bend); run = bend * turn; } else run = bend * 3.14159 - u;
    vec2 m = p + dir * (run - u);
    return vec4(m, turn, inside(m));
  }
  void main() {
    vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio - box.xy - lift;
    float u = dot(p - box.zw * .5, dir) - fold;
    vec4 sum = vec4(0.);

    // the part still glued down, and the first half of the curl
    float turn = u > 0. ? asin(min(u / bend, 1.)) : 0.;
    vec2 m = p + dir * (u > 0. ? bend * turn - u : 0.);
    float here = u < bend ? inside(m) : 0.;
    if (here > 0.) {
      vec4 t = texture(row, m / box.zw);
      vec3 c = t.rgb;
      c *= 1. - .62 * pow(turn / 1.5708, 1.6);
      c += .16 * bell((turn - .5) * 4.) * step(.001, turn);
      sum = vec4(c, 1.) * t.a * here;
    }
    // shadow of what hangs above: on the row and on the place it left
    float dark = 0.;
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 2.4, r = 3. + 2.1 * float(i);
      vec2 o = vec2(cos(a), sin(a)) * r + vec2(4., -10.) * clamp(bend / 20., 0., 1.);
      dark += over(p + o).w;
    }
    dark = dark / 12. * .42 * clamp(bend / 14., 0., 1.);
    float ground = step(0., p.x) * step(p.x, box.z) * step(0., p.y) * step(p.y, box.w);
    dark *= mix(.55, 1., max(here, ground));
    sum = vec4(sum.rgb * (1. - dark), sum.a + (1. - sum.a) * dark);
    // a dark line right where the paper leaves the surface
    float seam = .34 * bell((u - bend * .9) / 7.) * ground * step(bend * .75, u) * clamp(bend / 10., 0., 1.);
    sum = vec4(sum.rgb * (1. - seam), sum.a + (1. - sum.a) * seam);

    vec4 o = over(p);
    if (o.w > 0.) {
      float t = (o.z - 1.5708) / 1.5708;                 // 0 at the top of the curl, 1 when flat again
      vec3 c = back * mix(.60, .965, smoothstep(0., .75, t));
      c += .16 * bell((t - .46) * 5.) ;                   // light along the roll
      c -= .06 * smoothstep(-40., -240., u);
      vec4 ink = texture(row, o.xy / box.zw);            // the print shows through a little
      c *= mix(vec3(1.), ink.rgb, .085);
      float gloss = bell((u + 46. + (p.y - box.w * .5) * .35) / 26.);
      c += gloss * .05;
      vec2 e = abs(o.xy - box.zw * .5) - box.zw * .5 + corner;
      float rim = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - corner;
      c = mix(c, vec3(1.), .8 * smoothstep(-1.8, -.6, rim));     // cut edge
      sum = sum * (1. - o.w) + vec4(min(c, 1.), 1.) * o.w;
    }
    color = sum * alpha;
  }`

const BIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:1.5em;height:1.5em"><path d="M4 6.500h16M9.500 6.500V4.200h5v2.300M6.200 6.500l.9 13h9.800l.9-13M10 10.500v5.500M14 10.500v5.500"/></svg>'

export function peelRow(row, { label = 'Remove', icon = BIN, color = '#ff3b30', back = '#ffffff', part = .42, onPeel } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  let PAD = 90
  const saved = row.getAttribute('style')
  let shot, layer, canvas, under, gl, set, box, frame = 0, last, start = null, active = false, gone = false
  let pull = 0, speed = 0, goal = null, tilt = .16, free = 0, stopped

  row.style.touchAction = 'pan-y'
  // the picture is taken before the first touch, so the swipe starts at once
  const take = async () => { try { shot = await snapshot(row, row.getBoundingClientRect()) } catch { shot = null } }
  let soon
  const refresh = () => { clearTimeout(soon); soon = setTimeout(() => !active && take(), 80) }

  function open() {
    if (active || !shot) return
    active = true
    box = row.getBoundingClientRect()
    PAD = Math.max(90, Math.round(box.width * .26))
    const radius = getComputedStyle(row).borderRadius, ratio = Math.min(3, Math.max(1, devicePixelRatio))
    layer = document.createElement('div')
    layer.setAttribute('aria-hidden', 'true')
    layer.style.cssText = `position:fixed;left:0;top:0;width:${box.width}px;height:${box.height}px;pointer-events:none;z-index:2147483645`
    under = document.createElement('div')
    under.style.cssText = `position:absolute;inset:1px;box-sizing:border-box;border-radius:${radius};background:${color};color:#fff;display:flex;align-items:center;justify-content:flex-end;gap:.5em;padding:0 ${box.height * .3}px;font:600 ${clamp(box.height * .22, 14, 32)}px/1 ${getComputedStyle(row).fontFamily};letter-spacing:-.02em;box-shadow:inset 0 2px 7px #0004,inset 0 0 0 1px #0000001a`
    under.innerHTML = `<span style="display:flex;align-items:center;gap:.5em">${icon}<span></span></span>`
    under.firstChild.lastChild.textContent = label
    canvas = document.createElement('canvas')
    const w = box.width + PAD * 2, h = box.height + PAD * 2
    canvas.width = w * ratio
    canvas.height = h * ratio
    canvas.style.cssText = `position:absolute;left:${-PAD}px;top:${-PAD}px;width:${w}px;height:${h}px`
    layer.append(under, canvas)
    gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true })
    if (gl) {
      set = shader(gl, STICKER)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shot.picture)
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      const dot = document.createElement('canvas').getContext('2d')
      dot.fillStyle = back
      dot.fillRect(0, 0, 1, 1)
      set('back', ...[...dot.getImageData(0, 0, 1, 1).data].slice(0, 3).map(c => c / 255))
      set('size', w, h)
      set('ratio', ratio)
      set('box', PAD, PAD, box.width, box.height)
      set('corner', Math.min(parseFloat(radius) || 0, box.height / 2))
    }
    document.body.append(layer)
    draw()
    row.style.opacity = 0
  }

  function draw() {
    const b = row.getBoundingClientRect(), w = box.width
    layer.style.transform = `translate(${b.left}px, ${b.top}px)`
    const near = clamp(pull / (w * part)), hot = near >= 1
    under.firstChild.style.cssText += `;transform:scale(${.72 + .28 * near + (hot ? .08 : 0)});opacity:${clamp(near * 1.6)};transform-origin:100% 50%;transition:transform .18s cubic-bezier(.2,1.6,.4,1)`
    if (!gl) return
    const a = -tilt * clamp(pull / 90), dir = [Math.cos(a), Math.sin(a)]
    const reach = Math.abs(dir[0]) * w / 2 + Math.abs(dir[1]) * box.height / 2
    const bend = clamp(pull * .22, .5, Math.min(26, box.height * .3))
    // the free edge stays under the finger
    set('dir', ...dir)
    set('bend', bend)
    set('fold', pull < 1 ? reach + 2 : reach - (pull + Math.PI * bend) / 2)
    set('lift', -free * w * .5, -free * 46)
    set('alpha', 1 - clamp((free - .25) / .75))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  function tick(t) {
    const dt = Math.min(.032, (t - last) / 1000)
    last = t
    if (goal === 0) {                                  // the glue wins
      for (let i = 0; i < 8; i++) { speed += (-pull * 230 - speed * 25) * dt / 8; pull = Math.max(0, pull + speed * dt / 8) }
      if (pull < .6 && Math.abs(speed) < 30) return close()
    } else if (goal === 1) {                           // off it goes
      speed += box.width * 7 * dt
      pull += speed * dt
      if (pull > box.width * 1.25) free = Math.min(1, free + dt / .32)
      if (free === 1) return leave()
    }
    draw()
    frame = goal === null ? 0 : requestAnimationFrame(tick)
  }

  const run = () => { last = performance.now(); cancelAnimationFrame(frame); frame = requestAnimationFrame(tick) }

  function close() {
    cancelAnimationFrame(frame)
    frame = 0
    layer?.remove()
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    layer = gl = null
    active = false
    pull = speed = free = 0
    goal = null
    if (!gone) row.style.opacity = saved?.includes('opacity') ? '' : 1
  }

  // the coloured strip closes and the list moves up
  function leave() {
    gone = true
    const css = getComputedStyle(row), time = calm ? 1 : 340, ease = 'cubic-bezier(.3,.9,.3,1)'
    const gapless = -(parseFloat(getComputedStyle(row.parentElement).rowGap) || 0)
    under.animate([{ clipPath: 'inset(0 0 0 0)', opacity: 1 }, { clipPath: 'inset(0 0 100% 0)', opacity: .6 }], { duration: time, easing: ease, fill: 'forwards' })
    canvas.style.visibility = 'hidden'
    row.style.overflow = 'hidden'
    row.style.boxSizing = 'border-box'
    row.style.minHeight = 0
    const shut = row.animate([{ height: box.height + 'px', marginBottom: css.marginBottom, paddingBlock: css.paddingBlock }, { height: 0, marginBottom: gapless + 'px', paddingBlock: 0 }], { duration: time, easing: ease, fill: 'forwards' })
    shut.onfinish = () => { stop(); row.style.display = 'none'; onPeel?.(row) }
  }

  const events = {
    pointerdown(e) { if (!e.button && !gone) { start = { x: e.clientX + pull, y: e.clientY, id: e.pointerId, far: 0 } ; if (goal === 0) { goal = null; cancelAnimationFrame(frame) } } },
    pointermove(e) {
      if (!start) return
      const dx = start.x - e.clientX, dy = e.clientY - start.y
      if (!active) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > dx) { start = null; return }     // it is a scroll
        if (dx < 6) return
        open()
        if (!active) return
        row.setPointerCapture(start.id)
      }
      start.far = Math.max(start.far, dx)
      const now = Math.max(0, dx), b = row.getBoundingClientRect()
      speed = (now - pull) * 40
      pull = now
      tilt += (clamp(.12 - (e.clientY - b.top - b.height / 2) / b.height * .5, -.3, .42) - tilt) * .12
      goal = null
      draw()
    },
    pointerup() {
      if (!start) return
      start = null
      if (!active) return
      goal = pull > box.width * part ? 1 : 0
      speed = goal ? Math.max(speed, box.width * .8) : 0
      run()
    },
    pointercancel() { start = null; if (active && goal === null) { goal = 0; run() } },
    click(e) { if (active || gone) { e.preventDefault(); e.stopPropagation() } },
    dragstart(e) { e.preventDefault() },
    keydown(e) { if (e.key === 'Delete' && e.target === row) off() }
  }
  for (const n in events) row.addEventListener(n, events[n])
  const watch = new ResizeObserver(refresh)
  watch.observe(row)

  async function off() {
    if (gone || goal === 1) return
    if (!shot) await take()
    open()
    if (!active) return onPeel?.(row)
    goal = 1
    speed = box.width * .4
    run()
  }

  function stop() {
    if (stopped) return
    stopped = true
    if (active) close()
    watch.disconnect()
    clearTimeout(soon)
    for (const n in events) row.removeEventListener(n, events[n])
    if (!gone) saved === null ? row.removeAttribute('style') : row.setAttribute('style', saved)
  }

  return { off, stop, refresh }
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
