/*
  password-field.js: the eye button is a flashlight.
  No dependencies. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    <script type="module" src="password-field.js"></script>
    <password-field name="password" label="Password"></password-field>

  Press the eye and a beam comes out of it. Letters show only where the light falls, move the pointer to aim.
  A real <input type="password"> inside: password managers, paste and forms work. Read .value, listen for "input".
  Style it with CSS: password-field { --height: 60px; --radius: 18px; --field: #1b1c22; --text: #fff; --beam: #ffd489 }
*/
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const now = () => performance.now()

class PasswordField extends HTMLElement {
  static formAssociated = true
  connectedCallback() {
    if (this.shadowRoot) return
    this.inside = this.attachInternals?.()
    this.attachShadow({ mode: 'open', delegatesFocus: true }).innerHTML = `
      <style>
        :host { display: block; position: relative; height: var(--height, 60px); font: 500 calc(var(--height, 60px) * .42)/1 ui-monospace, "SF Mono", Menlo, "JetBrains Mono", "DejaVu Sans Mono", monospace }
        .box { position: absolute; inset: 0; border-radius: var(--radius, 18px); background: var(--field, #1b1c22); box-shadow: inset 0 0 0 1px #ffffff1c, inset 0 2px 6px #0006 }
        .text { position: absolute; inset: 0; border-radius: var(--radius, 18px); overflow: hidden; z-index: 2 }
        :host(:focus-within) .box { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--beam, #ffd489) 60%, #fff0), inset 0 2px 6px #0006 }
        input { all: unset; position: absolute; inset: 0 calc(var(--height, 60px) * 1.05) 0 calc(var(--height, 60px) * .4); font: inherit; letter-spacing: .28em; color: transparent; caret-color: var(--text, #fff); overflow: hidden; cursor: text; z-index: 2 }
        input::-ms-reveal { display: none }
        input::placeholder { color: #ffffff55; letter-spacing: 0 }
        input:-webkit-autofill { -webkit-text-fill-color: transparent; transition: background-color 99999s }
        .letters { position: absolute; inset: 0; pointer-events: none }
        .letters > span { position: absolute; top: 50%; width: 0; height: 0 }
        .letters b, .letters i { position: absolute; transform: translate(-50%, -50%); font-style: normal; font-weight: 600; color: var(--text, #fff); white-space: pre }
        .letters i { width: .42em; height: .42em; border-radius: 50%; background: var(--text, #fff) }
        canvas { position: absolute; pointer-events: none; mix-blend-mode: screen; z-index: 1 }
        button { all: unset; position: absolute; right: calc(var(--height, 60px) * .1); top: 10%; width: calc(var(--height, 60px) * .8); height: 80%; border-radius: calc(var(--radius, 18px) * .75); display: grid; place-items: center; cursor: pointer; z-index: 4; -webkit-tap-highlight-color: transparent; transition: transform .3s cubic-bezier(.3, 1.6, .5, 1) }
        button:active { transform: scale(.9) }
        button:focus-visible { outline: 2px solid var(--beam, #ffd489) }
        svg { width: 62%; overflow: visible; fill: none; stroke: var(--text, #fff); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round }
        .iris { fill: var(--text, #fff); stroke: none }
      </style>
      <div class="box"></div><canvas aria-hidden="true"></canvas>
      <div class="text"><div class="letters" aria-hidden="true"></div>
        <input type="password" aria-label="${this.getAttribute('label') || 'Password'}" placeholder="${this.getAttribute('placeholder') || ''}" autocomplete="${this.getAttribute('autocomplete') || 'current-password'}" spellcheck="false"></div>
      <button type="button" aria-label="Show password" aria-pressed="false"><svg viewBox="0 0 24 24">
        <path class="lid"/><path class="low"/><circle class="iris" cx="12" cy="12" r="3"/><path class="lash" d="M5.200 16.200l-1.500 2M9.700 18.100l-.6 2.300M14.300 18.100l.6 2.300M18.800 16.200l1.500 2"/></svg></button>`
    const $ = q => this.shadowRoot.querySelector(q)
    this.$ = $
    this.input = $('input')
    this.canvas = $('canvas')
    this.on = false
    this.open = 0            // how far the eye is open
    this.aim = { x: .5, y: 0, vx: 0, vy: 0 }
    this.goal = { x: .5, y: 0 }
    this.input.value = this.getAttribute('value') || ''
    this.input.oninput = () => { this.inside?.setFormValue?.(this.input.value); this.type(); this.wake() }
    this.input.onscroll = () => { this.type(); this.wake() }
    $('button').onclick = () => {
      this.on = !this.on
      $('button').setAttribute('aria-pressed', this.on)
      $('button').setAttribute('aria-label', this.on ? 'Hide password' : 'Show password')
      if (this.on) { this.began = now(); this.aimed = false; Object.assign(this.aim, { x: .93, y: -2.2, vx: 0, vy: 0 }) }
      this.dispatchEvent(new CustomEvent('light', { detail: this.on, bubbles: true }))
      this.wake()
    }
    this.follow = e => {
      if (!this.on) return
      const box = this.getBoundingClientRect()
      const x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top - box.height / 2) / box.height
      if (x > .86 && Math.abs(y) < .6) return               // still on the eye
      this.aimed = true
      this.goal = { x: clamp(x, -.1, .84), y: clamp(y * .45, -1.4, 1.4) }     // a finger may stay under the field
    }
    new ResizeObserver(() => { this.size(); this.type(); this.wake() }).observe(this)
    addEventListener('pointermove', this.follow)
    addEventListener('pointerdown', this.follow)
  }
  disconnectedCallback() { removeEventListener('pointermove', this.follow); removeEventListener('pointerdown', this.follow); cancelAnimationFrame(this.frame) }

  get value() { return this.input.value }
  set value(v) { this.input.value = v; this.inside?.setFormValue?.(v); this.type(); this.wake() }

  size() {
    const w = this.clientWidth, h = this.clientHeight, r = Math.min(2, Math.max(1, devicePixelRatio)), pad = this.pad = h * 2.6
    Object.assign(this.canvas.style, { left: -pad + 'px', top: -pad + 'px', width: w + pad * 2 + 'px', height: h + pad * 2 + 'px' })
    this.canvas.width = (w + pad * 2) * r
    this.canvas.height = (h + pad * 2) * r
    this.ratio = r
    this.w = w; this.h = h
  }

  // one span per letter: a dot and the real character
  type() {
    const h = this.h || 60, css = getComputedStyle(this.input), size = parseFloat(css.fontSize)
    // a hidden <input type=password> has bullets of its own width, so the letters keep their own grid
    const step = size * .6 + parseFloat(css.letterSpacing), left = h * .4 - this.input.scrollLeft
    const box = this.$('.letters'), text = this.value
    while (box.children.length > text.length) box.lastChild.remove()
    while (box.children.length < text.length) { const s = document.createElement('span'); s.append(document.createElement('i'), document.createElement('b')); s.born = now(); box.append(s) }
    this.spots = [...text].map((ch, i) => {
      const s = box.children[i], x = left + step * i + size * .3
      s.lastChild.textContent = ch
      s.style.left = x + 'px'
      s.style.zIndex = text.length - i                      // a shadow never covers the letter before it
      return { s, x }
    })
  }

  wake() { if (!this.frame) { this.last = now(); this.frame = requestAnimationFrame(() => this.tick()) } }

  tick() {
    this.frame = 0
    const t = now(), dt = Math.min(.05, (t - this.last) / 1000), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.last = t
    this.open += ((this.on ? 1 : 0) - this.open) * (calm ? 1 : 1 - Math.exp(-dt * 15))
    if (this.on && !this.aimed) {
      // nobody aims yet: it finds the first letters by itself and wanders over them
      const k = (t - this.began) / 1000
      this.goal = { x: .46 - .3 * Math.cos(k * 1.15), y: Math.sin(k * 1.9) * .1 }
    }
    const a = this.aim, g = this.goal, stiff = 120, soft = 15
    for (let n = 0; n < 4; n++) {
      a.vx += ((g.x - a.x) * stiff - a.vx * soft) * dt / 4; a.x += a.vx * dt / 4
      a.vy += ((g.y - a.y) * stiff - a.vy * soft) * dt / 4; a.y += a.vy * dt / 4
    }
    this.draw(t / 1000)
    const young = this.spots?.some(p => t - p.s.born < 300)
    if (this.on || this.open > .004 || young) this.wake()
  }

  draw(t) {
    const { w, h, pad, ratio, open, aim } = this, c = this.canvas.getContext('2d')
    if (!w) return
    const ex = w - h * .5, ey = h / 2
    // the eye
    const lid = 12 - 7.4 * open + (1 - open) * 3, low = 12 + 7.4 * open + (1 - open) * 3
    this.$('.lid').setAttribute('d', `M2.500 12Q12 ${lid * 2 - 12} 21.500 12`)
    this.$('.low').setAttribute('d', `M2.500 12Q12 ${low * 2 - 12} 21.500 12`)
    this.$('.lash').style.opacity = clamp(1 - open * 2.5)
    const beam = getComputedStyle(this).getPropertyValue('--beam').trim() || '#ffd489'
    const tx = aim.x * w, ty = h / 2 + aim.y * h, dx = tx - ex, dy = ty - ey, far = Math.hypot(dx, dy) || 1, dir = Math.atan2(dy, dx)
    const iris = this.$('.iris')
    iris.style.transform = `translate(${Math.cos(dir) * 2.3 * open}px,${Math.sin(dir) * 2.3 * open}px) scale(${clamp(open * 1.1)})`
    iris.style.transformOrigin = '12px 12px'
    iris.style.fill = open > .3 ? beam : ''
    iris.style.filter = open > .3 ? `drop-shadow(0 0 ${3 * open}px ${beam})` : ''
    // the letters: lit ones turn from dots into characters and throw a shadow away from the lamp
    const flick = this.on ? 1 - .05 * Math.sin(t * 31) * Math.sin(t * 17) : 1, wide = .15, spot = h * 1.02
    for (const { s, x } of this.spots || []) {
      const lx = x - ex, ly = 0, along = Math.hypot(lx, ly)
      const ring = 1 - clamp((Math.hypot(x - tx, h / 2 - ty) - spot * .55) / (spot * .75))
      const lit = clamp(ring * 1.25) * clamp(open * 1.6 - .5) * flick, show = lit * lit * (3 - 2 * lit)
      const pop = clamp((now() - s.born) / 220), size = pop < 1 ? 1 + Math.sin(pop * Math.PI) * .35 : 1
      s.firstChild.style.opacity = (1 - show) * (.62 + .1 * open - .3 * open)
      s.firstChild.style.transform = `translate(-50%,-50%) scale(${size * (1 - show * .7)})`
      s.lastChild.style.opacity = show
      s.lastChild.style.transform = `translate(-50%,-50%) scale(${.6 + .4 * show})`
      s.lastChild.style.filter = show < .98 ? `blur(${(1 - show) * 5}px)` : ''
      if (show > .02) {
        const sx = -Math.min(1.7, .35 + along / w * 1.5), sy = clamp((h / 2 - ty) / h, -.6, .6) * -.25 + .07
        let shade = ''
        for (let k = 1; k <= 18; k++) shade += `${k > 1 ? ',' : ''}${sx * k * h * .013}px ${sy * k * h * .013}px ${.4 + k * .25}px rgba(20,10,0,${.42 * (1 - k / 19) * show})`
        s.lastChild.style.textShadow = shade
        s.lastChild.style.color = `color-mix(in srgb, ${beam} 12%, #fff)`
      }
    }
    // the beam
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, this.canvas.width, this.canvas.height)
    if (open < .01) return
    c.setTransform(ratio, 0, 0, ratio, pad * ratio, pad * ratio)
    const power = clamp(open * 1.6 - .5) * flick, reach = far + spot * 1.25
    c.save()
    c.translate(ex, ey); c.rotate(dir)
    const half = Math.atan(spot * .92 / Math.max(far, h)) 
    for (let k = 0; k < 16; k++) {                             // soft edges: a few cones, one in another
      const a = half * (1.16 - k * .052)
      const fog = c.createRadialGradient(0, 0, h * .1, 0, 0, reach)
      fog.addColorStop(0, beam); fog.addColorStop(.25, `color-mix(in srgb, ${beam} 52%, transparent)`); fog.addColorStop(.8, `color-mix(in srgb, ${beam} 24%, transparent)`); fog.addColorStop(1, 'transparent')
      c.globalAlpha = .06 * power
      c.fillStyle = fog
      c.beginPath(); c.moveTo(h * .08, -h * .05); c.lineTo(Math.cos(a) * reach, -Math.sin(a) * reach); c.arc(0, 0, reach, -a, a); c.lineTo(h * .08, h * .05); c.fill()
    }
    // dust in the light
    for (let i = 0; i < 46; i++) {
      const d = ((i * .618 + t * (.012 + i % 5 * .004)) % 1) * reach * .95, a = (((i * .7549) % 1) * 2 - 1) * half * .9 + Math.sin(t * .8 + i) * .02
      c.globalAlpha = power * (.25 + .5 * ((i * .37) % 1)) * (1 - d / reach) * clamp(d / h)
      c.fillStyle = beam
      c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, h * (.006 + .012 * ((i * .53) % 1)), 0, 7); c.fill()
    }
    c.restore()
    // the pool of light on the wall, and the lamp
    const pool = c.createRadialGradient(tx, ty, 0, tx, ty, spot * 1.35)
    pool.addColorStop(0, `color-mix(in srgb, ${beam} 62%, transparent)`); pool.addColorStop(.55, `color-mix(in srgb, ${beam} 40%, transparent)`); pool.addColorStop(.8, `color-mix(in srgb, ${beam} 10%, transparent)`); pool.addColorStop(1, 'transparent')
    c.globalAlpha = power
    c.fillStyle = pool
    c.beginPath(); c.arc(tx, ty, spot * 1.35, 0, 7); c.fill()
    const lamp = c.createRadialGradient(ex, ey, 0, ex, ey, h * .75)
    lamp.addColorStop(0, `color-mix(in srgb, ${beam} 80%, transparent)`); lamp.addColorStop(.3, `color-mix(in srgb, ${beam} 22%, transparent)`); lamp.addColorStop(1, 'transparent')
    c.globalAlpha = power * .8
    c.fillStyle = lamp
    c.beginPath(); c.arc(ex, ey, h * .75, 0, 7); c.fill()
    c.globalAlpha = 1
  }
}
customElements.define('password-field', PasswordField)
