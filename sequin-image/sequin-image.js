/*
  sequin-image.js: images load behind a sheet of sequins. They shimmer while the file is on its way,
  then flip over and turn into the picture. Stroke the picture and they flip back under the finger.
  No dependencies, WebGL2. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    <img src="photo.jpg" alt="" width="400" height="300">

    import { sequinImage } from './sequin-image.js'

    document.querySelectorAll('img').forEach(img => sequinImage(img))

  Options: color '#dfe0ea' (the other side), size (one sequin in px, picked for you), time 1700,
  stroke true (let people play with it). Returns { done, stop() }.
  Give the image a size in CSS or in attributes. Images from another domain need crossorigin="anonymous",
  without it they simply appear. All images share one WebGL context, so a long gallery is fine.
*/
const SEQUINS = `#version 300 es
  precision highp float;
  out vec4 color;
  uniform vec2 size, grid, origin; uniform vec4 crop; uniform float ratio, step_, corner, ready;
  uniform vec3 metal;
  uniform sampler2D photo, state;          // state: angle, how much of it is picture already, two random numbers

  // the room the sequins reflect: a soft window, a dark wall, a few lamps
  vec3 room(vec3 r, float hue) {
    float y = r.y + r.x * .3;
    float v = .62 + .42 * smoothstep(-.3, .45, y) - .5 * smoothstep(.66, 1., y) - .34 * smoothstep(-.45, -.8, y);
    v += 1.1 * exp(-pow((y - .42) * 7., 2.)) + .55 * exp(-pow((y + .42) * 9., 2.));
    vec3 film = .5 + .5 * cos(6.2832 * (y * .42 + r.x * .2 + hue + vec3(.0, .36, .62)));
    return v * mix(vec3(1.), film * 1.3 + .12, .58);
  }
  vec3 look(vec2 p, float blur) { return textureLod(photo, crop.xy + clamp(p / size, 0., 1.) * crop.zw, blur).rgb; }

  void main() {
    vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
    vec2 e = abs(p - size * .5) - size * .5 + corner;
    float cut = smoothstep(.6, -.6, length(max(e, 0.)) + min(max(e.x, e.y), 0.) - corner);
    float rise = step_ * .74, R = step_ * .64, px = .8 / ratio, top = -1e3;
    float blur = log2(max(1., step_ * .55 * float(textureSize(photo, 0).x) * crop.z / size.x));
    vec3 c = metal * .16;
    float seen = 0., near = 1e9;
    int row = int(floor(p.y / rise));
    // sequins overlap, so ask the neighbours and keep the highest
    for (int j = -1; j <= 2; j++) {
      int y = row + j;
      float odd = (y & 1) == 1 ? .5 : 0.;
      int col = int(floor(p.x / step_ - odd + .5));
      for (int i = -1; i <= 1; i++) {
        ivec2 id = ivec2(col + i, y);
        vec2 mid = vec2((float(id.x) + odd) * step_, float(y) * rise), d = p - mid;
        vec4 s = texelFetch(state, clamp(id + 1, ivec2(0), ivec2(grid) - 1), 0);
        float k = cos(s.x), m = abs(k);
        float far = dot(d, d);
        if (far < near) { near = far; seen = s.y; }
        if (m < .04) continue;
        vec2 on = vec2(d.x, d.y / m);
        float r = length(on);
        if (r > R + px) continue;
        float z = d.y * sin(s.x) / k + s.y * step_;
        if (z < top) continue;
        float edge = smoothstep(R + px * .5, R - px, r);
        vec3 back = c;
        top = z;
        float face = sign(k);
        // a thin dished plate, each one hangs a little differently
        vec3 n = normalize(vec3(on * .15 / R * (1. - s.y) + (s.zw - .5) * .22, 1.));
        float a = s.x + (face < 0. ? 3.14159 : 0.), ca = cos(a), sa = sin(a);
        n = vec3(n.x, n.y * ca - n.z * sa, n.y * sa + n.z * ca);
        vec3 ray = reflect(vec3(0., 0., -1.), n), shine = room(vec3(ray.x, -ray.y, ray.z), dot(mid + origin, vec2(.0011, .0016)) + .10 * s.w);
        vec3 plate;
        if (face > 0.) plate = metal * shine * (.92 + .16 * s.z);
        else {
          vec3 dye = look(mid, blur) * (.94 + .12 * s.z);
          plate = dye * (.70 + .36 * dot(shine, vec3(.333))) + .16 * max(shine - 1., 0.);
        }
        plate *= .55 + .45 * smoothstep(-R * .35, R * .25, z - s.y * step_);
        plate *= 1. - .30 * smoothstep(R * .78, R, r);
        plate *= 1. - .55 * smoothstep(R * .20, R * .10, length(on + vec2(0., R * .55)));   // the hole for the thread
        c = mix(back, plate, edge);
        seen = mix(seen, s.y, edge);
      }
    }
    // then every sequin turns into its own piece of the picture
    if (ready > 0.) c = mix(c, look(p, 0.), smoothstep(.0, .9, seen));
    float o = cut * (1. - smoothstep(.9, 1., seen) * ready);
    color = vec4(clamp(c, 0., 1.) * o, o);
  }`

let shared
// one hidden WebGL canvas draws for every image on the page
function stage() {
  if (shared) return shared
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false })
  if (!gl) return
  const set = shader(gl, SEQUINS)
  gl.uniform1i(gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'state'), 1)
  canvas.addEventListener('webglcontextlost', () => shared = null)
  return shared = { canvas, gl, set }
}

const TURN = Math.PI, LEAN = .24

export function sequinImage(img, { color = '#dfe0ea', size, time = 1700, stroke = true } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, saved = img.style.opacity, view = !calm && stage()
  let finish
  const done = new Promise(r => finish = r)
  if (!view) { finish(); return { done, stop() {} } }

  const { gl, set } = view, canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), css = getComputedStyle(img), holder = img.parentElement
  const born = performance.now(), metal = rgb(color)
  let w, h, left, up, ratio, pitch, cols, rows, frame, last, arrived = 0, crop = [0, 0, 1, 1], photo = null, state, cells, pack, over = false, stopped = false
  if (getComputedStyle(holder).position === 'static') holder.style.position = 'relative'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:absolute;pointer-events:none'
  img.style.opacity = 0
  img.after(canvas)

  function fit() {
    if (img.offsetWidth === w && img.offsetHeight === h) return
    w = img.offsetWidth
    h = img.offsetHeight
    if (!w || !h) return
    ratio = Math.min(2, Math.max(1, devicePixelRatio))
    canvas.width = w * ratio
    canvas.height = h * ratio
    Object.assign(canvas.style, { left: img.offsetLeft + 'px', top: img.offsetTop + 'px', width: w + 'px', height: h + 'px' })
    const at = img.getBoundingClientRect(), z = w / at.width || 1
    left = (at.left + scrollX) * z
    up = (at.top + scrollY) * z
    pitch = size || Math.min(20, Math.max(6, Math.sqrt(w * h) / 31))
    cols = Math.ceil(w / pitch) + 3
    rows = Math.ceil(h / pitch / .74) + 3
    pack = new Float32Array(cols * rows * 4)
    let seed = 11
    const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647
    cells = Array.from({ length: cols * rows }, (_, i) => {
      const c = i % cols, r = Math.floor(i / cols)
      pack[i * 4 + 2] = dice()
      pack[i * 4 + 3] = dice()
      // turn: 0 is metal, 1 is picture. flip: when it goes over, back: when it comes back after a stroke
      return { u: left + c * pitch, d: up + r * pitch * .74, x: (c - 1 + (r - 1 & 1 ? .5 : 0)) * pitch, y: (r - 1) * pitch * .74, turn: over ? 1 : 0, v: 0, real: over ? 1 : 0, wait: dice() * .09, at: 0 }
    })
    if (state) gl.deleteTexture(state)
    state = gl.createTexture()
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, state)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  }

  async function arrive() {
    try { await img.decode() } catch { return stop() }
    if (stopped) return
    fit()
    // the same crop as object-fit: cover
    const a = img.naturalWidth, b = img.naturalHeight, s = css.objectFit === 'cover' ? Math.max(w / a, h / b) : 0
    const u = s ? w / s / a : 1, v = s ? h / s / b : 1
    const [x, y] = css.objectPosition.split(' ').map(n => n.endsWith('%') ? parseFloat(n) / 100 : .5)
    crop = [(1 - u) * x, (1 - v) * y, u, v]
    try {
      photo = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, photo)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.generateMipmap(gl.TEXTURE_2D)
      for (const [n, m] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, m)
    } catch { return stop() }                         // a picture the browser won't let us read
    img.style.opacity = saved
    // the wave starts in a corner and rolls across
    const now = performance.now(), roll = time * .45
    for (const c of cells) c.at = now + roll * ((c.x / w * .62 + c.y / h * .38) + .05 * Math.sin(c.x * .03) + c.wait)
    arrived = now
  }

  function tick(t) {
    const dt = Math.min(.05, (t - last) / 1000), s = (t - born) / 1000, steps = Math.max(1, Math.round(dt / .008)), k = dt / steps
    last = t
    if (!img.isConnected) return stop()
    fit()
    if (!w || !h || !cells) { frame = requestAnimationFrame(tick); return }
    let busy = false
    cells.forEach((c, i) => {
      const go = arrived && t >= c.at ? 1 : 0
      for (let n = steps; n--;) { c.v += ((go - c.turn) * 210 - c.v * 15) * k; c.turn += c.v * k }
      if (go && t > c.at + time * .3) c.real = Math.min(1, c.real + dt * 1000 / (time * .24))
      else if (!go) c.real = Math.max(0, c.real - dt / .1)
      if (c.real < 1) busy = true
      const rest = Math.max(0, 1 - Math.abs(c.turn) * 1.4)
      // waves of light while it waits
      const wind = Math.sin(c.u * .011 + c.d * .009 - s * 3) * .36 + Math.sin(c.u * .006 - c.d * .014 + s * 2.1) * .2 + Math.sin(c.u * .03 + c.d * .027 - s * 5) * .07
      pack[i * 4] = LEAN * (1 - c.real) + c.turn * TURN + wind * rest
      pack[i * 4 + 1] = c.real * c.real * (3 - 2 * c.real)
    })
    draw()
    if (!busy) {
      frame = 0
      canvas.style.visibility = 'hidden'
      over = true
      finish()
      if (!stroke) stop()
      return
    }
    frame = requestAnimationFrame(tick)
  }

  function draw() {
    const { canvas: big } = view, W = canvas.width, H = canvas.height
    if (big.width < W || big.height < H) { big.width = Math.max(big.width, W); big.height = Math.max(big.height, H) }
    gl.viewport(0, 0, W, H)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, state)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, cols, rows, 0, gl.RGBA, gl.FLOAT, pack)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, photo)
    set('size', w, h)
    set('grid', cols, rows)
    set('origin', left, up)
    set('crop', ...crop)
    set('ratio', ratio)
    set('step_', pitch)
    set('corner', Math.min(parseFloat(css.borderTopLeftRadius) || 0, w / 2, h / 2))
    set('ready', arrived ? 1 : 0)
    set('metal', ...metal)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    pen.clearRect(0, 0, W, H)
    pen.drawImage(big, 0, big.height - H, W, H, 0, 0, W, H)
  }

  // a finger brushes them back, like on a pillow
  let from
  function brush(e) {
    if (!over) return
    const b = img.getBoundingClientRect(), z = w / b.width, x = (e.clientX - b.left) * z, y = (e.clientY - b.top) * z, now = performance.now()
    const a = from && now - from.t < 120 ? from : { x, y }, len = Math.hypot(x - a.x, y - a.y), wide = Math.max(pitch * 2.6, 24)
    from = { x, y, t: now }
    if (len < .5) return
    for (const c of cells) {
      const k = Math.min(1, Math.max(0, ((c.x - a.x) * (x - a.x) + (c.y - a.y) * (y - a.y)) / (len * len))), d = Math.hypot(c.x - a.x - (x - a.x) * k, c.y - a.y - (y - a.y) * k)
      if (d < wide * (.8 + c.wait * 4)) c.at = now + 900 + d * 6 + c.wait * 2500
    }
    if (!frame) { canvas.style.visibility = ''; last = now; frame = requestAnimationFrame(tick) }
  }
  if (stroke) img.addEventListener('pointermove', brush)

  function stop() {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    img.removeEventListener('pointermove', brush)
    canvas.remove()
    img.style.opacity = saved
    gl.deleteTexture(photo)
    gl.deleteTexture(state)
    finish()
  }

  fit()
  img.complete && img.naturalWidth ? arrive() : (img.addEventListener('load', arrive, { once: true }), img.addEventListener('error', stop, { once: true }))
  last = performance.now()
  frame = requestAnimationFrame(tick)
  return { done, stop }
}

function rgb(color) {
  const c = document.createElement('canvas').getContext('2d')
  c.fillStyle = color
  c.fillRect(0, 0, 1, 1)
  return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => v / 255)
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
