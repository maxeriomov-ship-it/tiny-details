/*
  mercury-tabs.js: a segmented control. The choice is a puddle of mercury that pours from tab to tab.
  No dependencies, WebGL2. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    <div id="tabs"><button>Day</button><button>Week</button><button>Month</button></div>

    import { mercuryTabs } from './mercury-tabs.js'

    const tabs = mercuryTabs(document.querySelector('#tabs'), {
      value: 0,                          // which one is on
      onChange: index => show(index)
    })
    tabs.set(2)                          // choose from code
    tabs.stop()                          // take the effect off

  Options: ink '#101114' (text on the metal). Click, drag with a finger, arrow keys.
  Size, padding and font come from your own CSS.
*/
const clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t))

const METAL = `#version 300 es
  precision highp float;
  out vec4 color;
  uniform vec2 size, cells; uniform float ratio, unit, tall;
  uniform sampler2D liquid;               // how much liquid is here, the same blurred, ripples

  // smooth reading between the cells, so the reflections have no steps in them
  vec3 at(vec2 p) {
    vec2 q = p / size * cells - .5, i = floor(q), f = q - i;
    vec2 a = f * f, b = a * f;
    vec2 w0 = (1. - 3. * f + 3. * a - b) / 6., w1 = (4. - 6. * a + 3. * b) / 6., w3 = b / 6., w2 = 1. - w0 - w1 - w3;
    vec2 s0 = w0 + w1, s1 = w2 + w3, t0 = (i - .5 + w1 / s0) / cells, t1 = (i + 1.5 + w3 / s1) / cells;
    return (texture(liquid, t0).xyz * s0.x + texture(liquid, vec2(t1.x, t0.y)).xyz * s1.x) * s0.y
         + (texture(liquid, vec2(t0.x, t1.y)).xyz * s0.x + texture(liquid, t1).xyz * s1.x) * s1.y;
  }
  // a puddle: a round rim, a low hill in the middle, ripples on top
  float height(vec3 l) {
    float k = clamp((l.x - EDGE) / .62, 0., 1.);
    return unit * (sqrt(1. - (1. - k) * (1. - k)) * 7.5 + l.y * 17. + l.z * 1.4 * smoothstep(0., .5, k));
  }
  // the room it reflects: a big window above, a dark horizon, a warm floor
  vec3 room(vec3 r) {
    float y = -r.y;
    vec3 c = mix(vec3(.74, .78, .83), vec3(1.), smoothstep(-.06, .3, y));
    c = mix(c, vec3(.50, .58, .70), smoothstep(.5, .9, y));
    c = mix(c, vec3(.05, .055, .075), smoothstep(.16, .5, -y));
    c = mix(c, vec3(.46, .42, .40), smoothstep(.62, .84, -y));
    c = mix(c, vec3(.92, .89, .86), smoothstep(.86, .97, -y));
    c -= .34 * exp(-pow((r.x - .6 - y * .2) * 4., 2.));
    c += .5 * exp(-pow((r.x + .55 + y * .3) * 6., 2.)) * smoothstep(-.4, .3, y);
    return c;
  }
  void main() {
    vec2 p = vec2(gl_FragCoord.x, tall - gl_FragCoord.y) / ratio;
    vec3 l = at(p);
    float e = unit * .8, under = at(p - vec2(0., 5. * unit)).x;
    vec4 sum = vec4(0., 0., 0., .5 * smoothstep(0., EDGE * 1.3, under));
    if (l.x > EDGE * .5) {
      vec3 x1 = at(p + vec2(e, 0.)), x0 = at(p - vec2(e, 0.)), y1 = at(p + vec2(0., e)), y0 = at(p - vec2(0., e));
      vec2 slope = vec2(x1.x - x0.x, y1.x - y0.x) / (2. * e);
      float d = (l.x - EDGE) / max(length(slope), .004), a = smoothstep(-.5, .6, d);
      vec2 g = vec2(height(x1) - height(x0), height(y1) - height(y0)) / (2. * e);
      vec3 r = reflect(vec3(0., 0., -1.), normalize(vec3(-g, 1.)));
      vec3 c = room(r);
      c.r = mix(c.r, room(normalize(r + vec3(0., .035, 0.))).r, .8);
      c.b = mix(c.b, room(normalize(r - vec3(0., .035, 0.))).b, .8);
      c *= mix(.4, 1., smoothstep(0., 2.2 * unit, d));
      c = mix(c, c * c * (3. - 2. * c), .5);
      sum = sum * (1. - a) + vec4(clamp(c, 0., 1.), 1.) * a;
    }
    color = sum;
  }`.replaceAll('EDGE', '.42')

// The liquid itself: a couple of hundred drops that push each other apart when crowded
// and pull together when not (Clavet's viscoelastic fluid). One unit is 1/24 of half the tab height.
function mercury() {
  let n = 0, x, y, vx, vy, ox, oy, seed = 7
  const REACH = 13, dice = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const m = {
    goal: { x: 0, y: 0, w: 0, h: 24 }, wall: { x: 0, y: 0, w: 0, h: 0 }, speed: 0, away: 0,
    get count() { return n }, get x() { return x }, get y() { return y },
    fill() {
      const { goal } = m, gap = Math.max(5, Math.sqrt(4 * goal.w * goal.h / 260)), spots = []
      for (let r = 0, py = -goal.h + gap * .6; py < goal.h; py += gap * .87, r++)
        for (let px = -goal.w + (r % 2 ? gap * .5 : gap); px < goal.w; px += gap)
          if (capsule(px, py, goal.w, goal.h) < -gap * .4) spots.push(goal.x + px + dice() - .5, goal.y + py + dice() - .5)
      n = spots.length / 2;
      [x, y, vx, vy, ox, oy] = Array.from({ length: 6 }, () => new Float32Array(n))
      for (let i = 0; i < n; i++) { x[i] = spots[i * 2]; y[i] = spots[i * 2 + 1] }
      m.rest = Math.PI * REACH * REACH / 6 / (gap * gap * .92)
      m.full = gap * gap * .92 / (Math.PI * 11.5 * 11.5 / 4)
      for (let i = 0; i < 90; i++) m.step(1 / 150)
    },
    step(dt) {
      const { goal, wall, rest } = m, core = goal.w - goal.h, inner = goal.h * .7
      let sum = 0, away = 0, first = 1e9
      for (let i = 0; i < n; i++) first = Math.min(first, Math.max(0, Math.hypot(Math.max(0, Math.abs(x[i] - goal.x) - core), y[i] - goal.y) - inner))
      for (let i = 0; i < n; i++) {
        // the chosen tab pulls. What is near goes first, so the puddle stretches and tears
        const cx = goal.x + Math.min(core, Math.max(-core, x[i] - goal.x)), dx = cx - x[i], dy = goal.y - y[i]
        const far = Math.hypot(dx, dy) || 1e-4, out = Math.max(0, far - inner)
        if (out) {
          const a = Math.min(out * 170, (1100 + 6200 * Math.exp(-(out - first) / 26)) * (i % 11 || out < first + 30 ? 1 : .3))
          vx[i] += dx / far * a * dt
          vy[i] += dy / far * a * dt
          if (out > goal.h * .6) away++
        }
        const drag = Math.exp(-(out > 12 ? 1.6 : 5.5) * dt)
        vx[i] *= drag
        vy[i] *= drag
        sum += Math.hypot(vx[i], vy[i])
        ox[i] = x[i]
        oy[i] = y[i]
        x[i] += vx[i] * dt
        y[i] += vy[i] * dt
      }
      m.speed = sum / n
      m.away = away / n
      for (let i = 0; i < n; i++) {
        let thick = 0, close = 0, c = 0
        for (let j = 0; j < n; j++) {
          if (i === j) continue
          const dx = x[j] - x[i], dy = y[j] - y[i]
          if (dx > REACH || dx < -REACH || dy > REACH || dy < -REACH) continue
          const d = Math.sqrt(dx * dx + dy * dy)
          if (d >= REACH) continue
          const q = 1 - d / REACH
          thick += q * q
          close += q * q * q
          near[c] = j
          push[c++] = q
        }
        const p = Math.max(thick - rest, -rest * HOLD) * STIFF, tight = close * STIFF * 2.2
        let mx = 0, my = 0
        for (let k = 0; k < c; k++) {
          const j = near[k], q = push[k], dx = x[j] - x[i], dy = y[j] - y[i], d = Math.sqrt(dx * dx + dy * dy) || 1e-4
          const f = dt * dt * (p * q + tight * q * q) * .5 / d
          x[j] += dx * f
          y[j] += dy * f
          mx -= dx * f
          my -= dy * f
          // drops next to each other share their speed: that is what makes it thick
          const wx = (vx[i] - vx[j]) * q * THICK * dt, wy = (vy[i] - vy[j]) * q * THICK * dt
          x[i] -= wx * dt; y[i] -= wy * dt; x[j] += wx * dt; y[j] += wy * dt
        }
        x[i] += mx
        y[i] += my
      }
      for (let i = 0; i < n; i++) {
        // the sides of the track
        const cx = wall.x + Math.min(wall.w - wall.h, Math.max(wall.h - wall.w, x[i] - wall.x)), dx = x[i] - cx, dy = y[i] - wall.y
        const d = Math.hypot(dx, dy), max = wall.h - 5
        if (d > max) { x[i] = cx + dx / d * max; y[i] = wall.y + dy / d * max }
        vx[i] = (x[i] - ox[i]) / dt
        vy[i] = (y[i] - oy[i]) / dt
      }
    }
  }
  const near = new Uint16Array(400), push = new Float32Array(400), STIFF = 9000, THICK = 5, HOLD = .3
  return m
}
const capsule = (x, y, w, h) => Math.hypot(Math.max(0, Math.abs(x) - (w - h)), y) - h

export function mercuryTabs(el, { value = 0, onChange, ink = '#101114' } = {}) {
  const tabs = [...el.children], calm = matchMedia('(prefers-reduced-motion: reduce)')
  const canvas = document.createElement('canvas'), PAD = 16, STEP = 1 / 150
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true })
  const set = gl && shader(gl, METAL)
  const saved = el.getAttribute('style'), fluid = mercury()
  let ratio, w, h, unit, cols, rows, cell, field, prev, wide, wave, was, pack, frame, last = 0, debt = 0, still = 0, drag = null, places = [], moved = false

  if (getComputedStyle(el).position === 'static') el.style.position = 'relative'
  el.style.isolation = 'isolate'
  el.style.touchAction = 'pan-y'
  el.setAttribute('role', 'tablist')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = `position:absolute;left:${-PAD}px;top:${-PAD}px;pointer-events:none;z-index:-1`
  el.append(canvas)
  const colors = tabs.map(t => (t.setAttribute('role', 'tab'), getComputedStyle(t).color))

  function measure() {
    if (!el.offsetWidth || !tabs[value].offsetHeight) return      // hidden for now
    const scale = el.getBoundingClientRect().width / el.offsetWidth || 1
    w = el.offsetWidth + PAD * 2
    h = el.offsetHeight + PAD * 2
    ratio = Math.min(3, Math.max(1, devicePixelRatio * scale))
    canvas.width = w * ratio
    canvas.height = h * ratio
    canvas.style.width = w + 'px'
    canvas.style.height = h + 'px'
    places = tabs.map(t => ({ x: t.offsetLeft + t.offsetWidth / 2 + PAD, y: t.offsetTop + t.offsetHeight / 2 + PAD, w: t.offsetWidth / 2, h: t.offsetHeight / 2 }))
    unit = places[value].h / 24
    cell = 2 * unit
    cols = Math.ceil(w / cell)
    rows = Math.ceil(h / cell);
    [field, prev, wide, wave, was] = Array.from({ length: 5 }, () => new Float32Array(cols * rows))
    pack = new Float32Array(cols * rows * 4)
    fluid.wall = { x: w / 2 / unit, y: h / 2 / unit, w: el.offsetWidth / 2 / unit, h: el.offsetHeight / 2 / unit }
    aim()
    fluid.fill()
    shape = fluid.goal
    still = 1
    if (gl) {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      gl.viewport(0, 0, canvas.width, canvas.height)
      set('size', cols * cell, rows * cell)
      set('cells', cols, rows)
      set('ratio', ratio)
      set('unit', unit)
      set('tall', canvas.height)
    }
    draw()
    wave.fill(0)
    was.fill(0)
    draw()
  }

  function aim() {
    const p = places[value]
    fluid.goal = { x: (drag ? drag.x : p.x) / unit, y: p.y / unit, w: p.w / unit, h: p.h / unit }
  }

  function tick(t) {
    debt = Math.min(.05, debt + (t - last) / 1000)
    last = t
    aim()
    while (debt >= STEP) { fluid.step(STEP); debt -= STEP; ripple() }
    // once it has calmed down the puddle takes the exact shape of the tab
    const calmed = !drag && fluid.away === 0 && fluid.speed < 60
    if (calmed) shape = fluid.goal
    still += ((calmed ? 1 : 0) - still) * (calmed ? .045 : .3)
    draw()
    if (drag || still < .999 || loud > .002) frame = requestAnimationFrame(tick)
    else frame = 0
  }

  let loud = 0, shape
  // ripples run over the surface wherever the amount of liquid changes
  function ripple() {
    loud = 0
    for (let r = 1; r < rows - 1; r++) for (let c = 1, i = r * cols + 1; c < cols - 1; c++, i++) {
      const v = wave[i]
      was[i] = field[i] < .2 ? 0 : v + (v - was[i]) * .95 + (wave[i - 1] + wave[i + 1] + wave[i - cols] + wave[i + cols] - 4 * v) * .16
      if (Math.abs(v) > loud) loud = Math.abs(v)
    }
    [wave, was] = [was, wave]
  }

  function draw() {
    const R = 11.5, k = 1 / R / R, size = 2
    prev.set(field)
    field.fill(0)
    for (let p = 0; p < fluid.count; p++) {
      const px = fluid.x[p] / size - .5, py = fluid.y[p] / size - .5, q = R / size
      for (let r = Math.max(0, Math.ceil(py - q)); r <= Math.min(rows - 1, py + q); r++)
        for (let c = Math.max(0, Math.ceil(px - q)); c <= Math.min(cols - 1, px + q); c++) {
          const d = 1 - ((c - px) ** 2 + (r - py) ** 2) * size * size * k
          if (d > 0) field[r * cols + c] += d * d * d * fluid.full
        }
    }
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
      const s = capsule((c + .5) * size - shape.x, (r + .5) * size - shape.y, shape.w, shape.h)
      field[i] += (clamp(.42 - s / 14, 0, 1.04) - field[i]) * still
      wave[i] += clamp(field[i] - prev[i], -.25, .25) * (1 - still) * .45
    }
    blur()
    if (gl) {
      for (let i = 0; i < field.length; i++) { pack[i * 4] = field[i]; pack[i * 4 + 1] = wide[i]; pack[i * 4 + 2] = wave[i] }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, cols, rows, 0, gl.RGBA, gl.FLOAT, pack)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    // text turns dark where the metal is under it
    tabs.forEach((tab, i) => {
      const p = places[i], r = Math.round(p.y / cell - .5)
      let wet = 0
      for (let j = -4; j <= 4; j++) for (const k of [-3, 0, 3]) wet += field[(r + k) * cols + Math.round((p.x + p.w * .1 * j) / cell - .5)] > .42 ? 1 : 0
      tab.style.color = wet ? `color-mix(in srgb, ${ink} ${wet / 27 * 100}%, ${colors[i]})` : ''
    })
  }

  // the same amount of liquid, smeared: gives the puddle its low hill
  function blur() {
    const B = 6, line = new Float32Array(Math.max(cols, rows))
    for (let i = 0; i < field.length; i++) wide[i] = Math.min(1, field[i])
    for (let pass = 0; pass < 2; pass++) {
      for (let r = 0; r < rows; r++) smear(r * cols, 1, cols)
      for (let c = 0; c < cols; c++) smear(c, cols, rows)
    }
    function smear(from, by, n) {
      let sum = 0
      for (let i = 0; i < n; i++) line[i] = wide[from + i * by]
      for (let i = -B; i < n; i++) {
        if (i + B < n) sum += line[i + B]
        if (i - B > 0) sum -= line[i - B - 1]
        if (i >= 0) wide[from + i * by] = sum / (2 * B + 1)
      }
    }
  }

  // a finger on the metal leaves a ring
  function poke(e) {
    const b = el.getBoundingClientRect(), s = el.offsetWidth / b.width, cx = ((e.clientX - b.left) * s + PAD) / cell, cy = ((e.clientY - b.top) * s + PAD) / cell
    for (let i = 0; i < wave.length; i++) if (field[i] > .42) wave[i] -= .5 * Math.exp(-(((i % cols) + .5 - cx) ** 2 + (Math.floor(i / cols) + .5 - cy) ** 2) / 14)
    loud = 1
    wake()
  }
  const wake = () => { if (!frame) { last = performance.now(); debt = 0; frame = requestAnimationFrame(tick) } }
  const nearest = x => places.reduce((best, p, i) => Math.abs(p.x - x) < Math.abs(places[best].x - x) ? i : best, 0)

  function choose(i, tell) {
    const changed = i !== value
    value = i
    tabs.forEach((t, n) => { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1 })
    if (calm.matches && places[i]) measure()
    wake()
    if (changed && tell) onChange?.(i)
  }

  const x = e => { const b = el.getBoundingClientRect(); return clamp((e.clientX - b.left) / b.width * el.offsetWidth + PAD, places[0].x, places.at(-1).x) }
  const events = {
    pointerdown(e) {
      moved = false
      poke(e)
      if (e.button || Math.abs(x(e) - places[value].x) > places[value].w) return
      drag = { x: places[value].x, by: x(e) - places[value].x }
      el.setPointerCapture(e.pointerId)
      wake()
    },
    pointermove(e) {
      if (!drag) return
      drag.x = clamp(x(e) - drag.by, places[0].x, places.at(-1).x)
      if (Math.abs(drag.x - places[value].x) > 4) moved = true
    },
    pointerup() { if (!drag) return; const i = nearest(drag.x); drag = null; choose(i, true) },
    pointercancel() { drag = null; wake() },
    click(e) { const i = tabs.findIndex(t => t.contains(e.target)); if (i >= 0 && !moved) choose(i, true) },
    keydown(e) {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
      if (!step) return
      e.preventDefault()
      choose((value + step + tabs.length) % tabs.length, true)
      tabs[value].focus()
    }
  }
  for (const n in events) el.addEventListener(n, events[n])
  choose(value)
  const watch = new ResizeObserver(measure)
  watch.observe(el)
  measure()
  document.fonts?.ready.then(measure)

  return {
    set: i => choose(i),
    get value() { return value },
    stop() {
      cancelAnimationFrame(frame)
      watch.disconnect()
      canvas.remove()
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      for (const n in events) el.removeEventListener(n, events[n])
      tabs.forEach(t => t.style.color = '')
      saved === null ? el.removeAttribute('style') : el.setAttribute('style', saved)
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
