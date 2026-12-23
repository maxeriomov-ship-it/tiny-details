/*
  code-input.js: a one-time code field made of real spinning drums.
  No dependencies. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    <script type="module" src="code-input.js"></script>
    <code-input length="6" done="OPENED"></code-input>

  Listen for "complete" (event.detail.value), then call one of these:
    success()   the drums roll from the code to the word in done="" and light up
    error()     they rattle, turn red and roll back to empty
    reset()     empty and ready again
  It is one real <input> inside: paste, SMS autofill, arrows and screen readers work.
  Style it with CSS: code-input { --width: 52px; --height: 76px; --good: #5dffa0; --bad: #ff5a4d; ... }
*/
const FACES = 5, STEP = 37   // faces drawn per drum, degrees between them
const now = () => performance.now()
const digits = s => String(s).replace(/\D/g, '')
const WORDS = { 4: 'OPEN', 5: 'HELLO', 6: 'OPENED' }

class CodeInput extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    const count = this.count = Math.max(1, parseInt(this.getAttribute('length')) || 6)
    this.attachShadow({ mode: 'open', delegatesFocus: true }).innerHTML = `
      <style>
        :host { display: inline-block; --width: 52px; --height: 76px; --gap: 5px; --size: 38px; --radius: 13px;
          --ink: #f4f1ea; --good: #5dffa0; --bad: #ff5a4d; --light: #ffffff }
        section { position: relative; display: flex; gap: var(--gap); padding: 7px; border-radius: calc(var(--radius) + 7px);
          background: linear-gradient(#0b0b0c, #1b1b1e); box-shadow: inset 0 2px 5px #000, inset 0 0 0 1px #000, 0 1px 0 #ffffff26 }
        input { position: absolute; inset: 0; z-index: 2; width: 100%; height: 100%; opacity: 0; border: 0; padding: 0;
          font-size: 16px; caret-color: transparent; cursor: text }
        .cell { position: relative; width: var(--width); height: var(--height); border-radius: var(--radius); overflow: hidden;
          perspective: calc(var(--height) * 3.2); background: #29292d; --glow: 0; --tone: var(--light) }
        /* the metal is lit once for the whole window, the faces turn under that light */
        .cell::before { content: ''; position: absolute; inset: 0;
          background: linear-gradient(90deg, #0007, #0000 12% 88%, #0007), repeating-linear-gradient(90deg, #ffffff07 0 1px, #0000 1px 2px),
            linear-gradient(#060607, #2b2b30 22%, #57575f 42%, #46464d 52%, #232327 76%, #040405) }
        .cell::after { content: ''; position: absolute; inset: 0; border-radius: inherit;
          background: linear-gradient(#000e, #0000 30% 70%, #000e);
          box-shadow: inset 0 0 0 1px #000, inset 0 5px 9px #000c, inset 0 -3px 7px #0009, inset 0 0 0 calc(var(--on, 0) * 2px) var(--tone),
            inset 0 0 calc(var(--on, 0) * 16px) var(--tone);
          transition: box-shadow .22s }
        .drum { position: absolute; inset: 0; transform-style: preserve-3d }
        .face { position: absolute; left: 0; right: 0; top: 50%; height: 1.2em; margin-top: -.6em; display: grid; place-items: center;
          font: 600 var(--size)/1 var(--font, ui-rounded, "SF Pro Rounded", system-ui, sans-serif); font-variant-numeric: tabular-nums;
          color: var(--ink); backface-visibility: hidden }
        .seam { position: absolute; left: 0; right: 0; top: 50%; height: 1px; background: #000c; box-shadow: 0 1px 0 #ffffff24; backface-visibility: hidden }
        .lamp { position: absolute; inset: 0; opacity: var(--glow); mix-blend-mode: screen;
          background: radial-gradient(75% 48% at 50% 50%, color-mix(in srgb, var(--tone) 55%, #0000), #0000) }
        .spill { position: absolute; z-index: -1; inset: -34% -7%; opacity: calc(var(--lit, 0) * .42); filter: blur(calc(var(--height) * .4)); border-radius: 50%; pointer-events: none;
          background: var(--spill, var(--good)) }
        :host { isolation: isolate }
      </style>
      <section><div class="spill"></div><input type="text" inputmode="${this.getAttribute('inputmode') || 'numeric'}" autocomplete="one-time-code"
        aria-label="${this.getAttribute('aria-label') || 'One-time code'}">${`<div class="cell" aria-hidden="true"><div class="drum">${
          '<div class="face"></div>'.repeat(FACES)}${'<div class="seam"></div>'.repeat(FACES)}</div><div class="lamp"></div></div>`.repeat(count)}</section>`
    const $ = q => [...this.shadowRoot.querySelectorAll(q)]
    this.box = $('section')[0]
    this.input = $('input')[0]
    // a drum is an endless strip of characters: at says how far it has turned, to is where it must stop
    this.drums = $('.cell').map(cell => ({ cell, drum: cell.firstChild, faces: [...cell.querySelectorAll('.face')],
      seams: [...cell.querySelectorAll('.seam')], strip: { 0: '' }, at: 0, to: 0, from: 0, speed: 0, glow: 0, light: 0 }))
    this.drums.forEach(d => this.paint(d))
    const input = this.input
    input.oninput = () => this.typed()
    input.onfocus = input.onblur = () => this.mark()
    input.onselect = input.onkeyup = () => this.mark()
    input.onpointerdown = e => {
      e.preventDefault()
      input.focus()
      const i = this.drums.findIndex(d => e.clientX < d.cell.getBoundingClientRect().right)
      input.setSelectionRange(i < 0 ? 99 : i, i < 0 ? 99 : i + 1)
      this.mark()
    }
  }

  get value() { return this.input.value }
  set value(v) { this.input.value = v; this.typed(true) }
  get calm() { return matchMedia('(prefers-reduced-motion: reduce)').matches }

  typed(silent) {
    const input = this.input, clean = digits(input.value).slice(0, this.count)
    if (input.value !== clean) input.value = clean
    if (this.state) this.shine(null)
    this.state = ''
    this.drums.forEach((d, i) => { if ((clean[i] || '') !== d.want) this.roll(d, clean[i] || '', clean[i] ? 7 : 2, clean[i] ? 620 : 380, clean.length > 1 && !d.want && i < clean.length - 1 ? i * 60 : 0) })
    this.mark()
    if (clean.length === this.count && !silent) {
      this.state = 'full'
      // let the last drum land first
      setTimeout(() => this.dispatchEvent(new CustomEvent('complete', { detail: { value: clean }, bubbles: true })), this.calm ? 0 : 620)
    }
  }

  mark() {
    const on = this.shadowRoot.activeElement === this.input && !this.state ? Math.min(this.input.selectionStart, this.count - 1) : -1
    this.drums.forEach((d, i) => d.cell.style.setProperty('--on', i === on ? 1 : 0))
  }

  // turn the drum over some random characters to the one we need
  roll(d, char, turns, time, wait = 0, mixer = '0123456789') {
    d.want = char
    const start = Math.round(d.at)
    const strip = {}
    for (let k = -2; k <= 2; k++) strip[start + k] = d.strip[start + k] ?? ''
    for (let k = 3; k < turns; k++) strip[start + k] = mixer[Math.random() * mixer.length | 0]
    if (turns < 5) for (let k = 1; k < turns; k++) strip[start + k] = ''
    if (!char) strip[start + turns - 1] = strip[start + turns - 2] = ''
    strip[start + turns] = char
    for (let k = 1; k <= 3; k++) strip[start + turns + k] = char ? mixer[Math.random() * mixer.length | 0] : ''
    Object.assign(d, { strip, from: d.at, to: start + turns, begin: now() + wait, time: this.calm ? 1 : time })
    this.run()
  }

  run() {
    if (this.frame) return
    const step = () => {
      let busy = false
      for (const d of this.drums) {
        const old = d.at
        if (d.begin !== undefined) {
          const t = Math.min(1, Math.max(0, (now() - d.begin) / d.time))
          // fast start, long roll, a click past the stop and back
          const e = 1 - Math.pow(1 - t, 3.2), over = Math.sin(Math.min(1, Math.max(0, (t - .62) / .38)) * Math.PI) * .13 * (1 - t * .3)
          d.at = d.from + (d.to - d.from) * e + over
          if (t < 1) busy = true
          else { d.at = d.to; d.begin = undefined }
        }
        d.speed = d.at - old
        if (Math.abs(d.light - d.glow) > .003) { d.glow += (d.light - d.glow) * .16; busy = true } else d.glow = d.light
        this.paint(d)
      }
      const lit = this.drums.reduce((a, d) => a + d.glow, 0) / this.count
      this.box.style.setProperty('--lit', lit)
      this.frame = busy ? requestAnimationFrame(step) : 0
    }
    this.frame = requestAnimationFrame(step)
  }

  paint(d) {
    const near = Math.round(d.at), radius = 'calc(var(--height) * .62)', blur = Math.min(1, Math.abs(d.speed) * 1.7)
    for (let k = 0; k < FACES; k++) {
      const n = near + k - 2, angle = (n - d.at) * STEP, face = d.faces[k], c = Math.cos(angle * Math.PI / 180)
      const text = d.strip[n] ?? ''
      if (face.textContent !== text) face.textContent = text
      face.style.transform = `translateZ(calc(${radius} * -1)) rotateX(${angle}deg) translateZ(${radius})`
      face.style.opacity = Math.max(0, (c * 1.25 - .25) * (.42 + .58 * Math.max(0, (c - .82) / .18))) * (1 - blur * .45)
      // motion blur: the digit smears along the turn. At rest it can glow like a lamp
      const g = d.glow, s = blur * 11
      face.style.textShadow = blur > .06
        ? `0 ${s * .5}px 1px currentColor, 0 ${-s * .5}px 1px currentColor, 0 ${s}px 3px currentColor, 0 ${-s}px 3px currentColor`
        : g > .02 ? `0 0 ${3 * g}px var(--tone), 0 0 ${14 * g}px var(--tone), 0 0 ${34 * g}px var(--tone)` : `0 1px 1px #000a`
      face.style.color = g > .02 ? `color-mix(in srgb, color-mix(in srgb, var(--tone) 55%, #fff) ${g * 100}%, var(--ink))` : ''
      d.seams[k].style.transform = `translateZ(calc(${radius} * -1)) rotateX(${angle + STEP / 2}deg) translateZ(${radius})`
    }
    d.cell.style.setProperty('--glow', d.glow)
  }

  shine(tone, order = () => 0) {
    this.drums.forEach((d, i) => {
      if (tone) d.cell.style.setProperty('--tone', `var(--${tone})`)
      else setTimeout(() => d.light || d.cell.style.setProperty('--tone', 'var(--light)'), 300)
      clearTimeout(d.timer)
      d.timer = setTimeout(() => { d.light = tone ? 1 : 0; this.run() }, tone ? order(i) : 0)
    })
    if (tone) this.box.style.setProperty('--spill', `var(--${tone})`)
  }

  success() {
    this.state = 'good'
    this.mark()
    const word = (this.getAttribute('done') ?? WORDS[this.count] ?? '').padEnd(this.count).slice(0, this.count)
    const wait = i => i * 95
    this.drums.forEach((d, i) => this.roll(d, word.trim() ? word[i] : this.value[i], 16, 1250, wait(i), 'ABCDEFGHKLMNPRSTUVXYZ0123456789'))
    this.shine('good', i => this.calm ? 0 : wait(i) + 1010)
    if (!this.calm) this.box.animate([{ transform: 'none' }, { transform: 'scale(1.035)', offset: .3 }, { transform: 'none' }],
      { duration: 520, delay: wait(this.count - 1) + 1080, easing: 'cubic-bezier(.3,.7,.3,1)' })
  }

  error() {
    this.state = 'bad'
    this.mark()
    this.shine('bad')
    if (!this.calm) this.box.animate([0, -13, 11, -9, 7, -4, 2, 0].map((x, i) => ({ transform: `translateX(${x}px) rotate(${x * -.07}deg)`, easing: 'ease-in-out' })), 460)
    clearTimeout(this.back)
    this.back = setTimeout(() => this.state === 'bad' && this.reset(), this.calm ? 900 : 620)
  }

  reset() {
    this.shine(null)
    this.state = ''
    this.input.value = ''
    this.drums.forEach((d, i) => d.want && this.roll(d, '', 6, 640, (this.count - 1 - i) * 45))
    this.mark()
  }
}
customElements.define('code-input', CodeInput)
