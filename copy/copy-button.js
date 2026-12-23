/*
  copy-button.js: a copy button that swallows the text it copies.
  No dependencies. Works with plain HTML, React, Vue, Svelte.
  By Max Danilov, https://x.com/maxdanilovdsgn. MIT: free to use, please keep this line.

    <script type="module" src="copy-button.js"></script>

    <code id="install">npm i motion</code>
    <copy-button for="install"></copy-button>

  It copies the text of the element with that id (or value="..." if you set it),
  is a real <button> inside, and fires a "copy-done" event.
  Style it with CSS: copy-button { --size: 36px; --color: #fff; --hover: #ffffff14; --done: #4ade80 }
*/
const easeOut = 'cubic-bezier(.2,.9,.25,1)'

class CopyButton extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    this.attachShadow({ mode: 'open' }).innerHTML = `
      <style>
        :host { display: inline-block; width: var(--size, 36px); height: var(--size, 36px); color: var(--color, currentColor) }
        button { all: unset; box-sizing: border-box; display: grid; place-items: center; width: 100%; height: 100%;
          border-radius: var(--radius, 10px); cursor: pointer; transition: background .2s; -webkit-tap-highlight-color: transparent }
        button:hover { background: var(--hover, #8883) }
        button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px }
        svg { width: 50%; overflow: visible; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round }
        path, rect { transition: transform .45s ${easeOut}, opacity .25s, stroke-dashoffset .4s ${easeOut}, stroke .3s; transform-origin: center }
        .tick { stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; stroke-width: 2.1 }
        .open .front { transform: translate(-.5px, 1.5px) } .open .back { transform: translate(.5px, -1.5px) }
        .done .front, .done .back { transform: scale(.3); opacity: 0 }
        .done .tick { stroke-dashoffset: 0; opacity: 1; stroke: var(--done, #4ade80) }
        span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }
        @media (prefers-reduced-motion: reduce) { path, rect { transition-duration: .01s } }
      </style>
      <button type="button" aria-label="${this.getAttribute('label') || 'Copy'}">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path class="back" d="M12.6 6.4V4.9a2.2 2.2 0 0 0-2.2-2.2H4.9a2.2 2.2 0 0 0-2.2 2.2v5.5a2.2 2.2 0 0 0 2.2 2.2h1.5"/>
          <rect class="front" x="7.4" y="7.4" width="9.9" height="9.9" rx="2.2"/>
          <path class="tick" pathLength="1" d="m3.8 10.6 4.1 4.1 8.3-9.2"/>
        </svg>
      </button><span role="status"></span>`
    this.button = this.shadowRoot.querySelector('button')
    this.button.onclick = () => this.copy()
  }

  async copy() {
    if (this.busy) return
    this.busy = true
    const source = document.getElementById(this.getAttribute('for'))
    const text = this.getAttribute('value') ?? source?.innerText.trim() ?? ''
    try { await navigator.clipboard.writeText(text) } catch { this.busy = false; this.dispatchEvent(new Event('copy-failed')); return }
    this.shadowRoot.querySelector('span').textContent = 'Copied'
    if (source && !matchMedia('(prefers-reduced-motion: reduce)').matches) await this.swallow(source)
    this.button.className = 'done'
    this.dispatchEvent(new Event('copy-done', { bubbles: true }))
    setTimeout(() => {
      this.button.className = ''
      this.shadowRoot.querySelector('span').textContent = ''
      this.busy = false
    }, 1500)
  }

  async swallow(source) {
    const mouth = this.getBoundingClientRect()
    const mx = mouth.left + mouth.width / 2, my = mouth.top + mouth.height / 2
    const letters = lettersOf(source, 260)
    if (!letters.length) return
    const layer = document.createElement('div')
    layer.setAttribute('aria-hidden', 'true')
    layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;contain:strict'
    document.body.append(layer)
    // letters next to the button go first and drag the rest into the whirl
    const far = l => Math.hypot(l.box.left - mx, (l.box.top + l.box.height / 2 - my) * 1.6)
    letters.sort((a, b) => far(a) - far(b))
    const step = Math.min(22, 900 / letters.length), flight = 1150
    source.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1, fill: 'forwards' })
    this.button.className = 'open'
    const flights = letters.map((l, i) => {
      const s = document.createElement('span')
      s.textContent = l.char
      s.style.cssText = `position:absolute;white-space:pre;left:${l.box.left}px;top:${l.box.top}px;height:${l.box.height}px;font:${l.css.font};line-height:${l.box.height}px;color:${l.css.color};letter-spacing:0;will-change:transform`
      layer.append(s)
      // the path of one letter
      const x = l.box.left + l.box.width / 2 - mx, y = l.box.top + l.box.height / 2 - my
      const radius = Math.hypot(x, y), angle = Math.atan2(y, x), turns = 1.5 + (i * .618 % 1) * .4, frames = []
      for (let k = 0; k <= 32; k++) {
        // first straight to the button, then round and round it until it is swallowed
        const t = k / 32, near = Math.min(1, t / .64), spin = Math.max(0, (t - .48) / .52)
        const orbit = Math.min(radius, mouth.width * (1.25 + (i * .381 % 1) * .7)), turn = turns * Math.PI * 2 * Math.pow(spin, 1.7)
        const fall = 1 - near * near * (3 - 2 * near) * near, r = orbit * (1 - Math.pow(spin, 2.2)) + (radius - orbit) * fall
        const px = Math.cos(angle + turn) * r - x, py = Math.sin(angle + turn) * r - y
        const speed = spin, size = 1 - .8 * Math.pow(spin, 2.4)
        frames.push({
          transform: `translate(${px}px,${py}px) rotate(${turn}rad) scale(${size * (1 + speed * .7)},${size * (1 - speed * .35)})`,
          filter: `blur(${speed * .7}px)`, opacity: t > .97 ? 0 : 1
        })
      }
      return s.animate(frames, { duration: flight, delay: i * step, fill: 'both' })
    })
    // the button swells as it eats, holds its breath, then bursts into a tick
    const total = letters.length * step + flight, beats = Math.max(4, Math.round(total / 95)), swell = []
    for (let k = 0; k <= beats; k++) {
      const full = 1 + .42 * Math.pow(k / beats, .8), jelly = (k % 2 ? 1 : -1) * .07 * Math.min(1, k / 2)
      swell.push({ transform: `scale(${full + jelly},${full - jelly})` })
    }
    const eat = this.button.animate(swell, { duration: total - flight * .7, delay: flight * .7, fill: 'forwards', easing: 'linear' })
    await Promise.all(flights.map(f => f.finished))
    eat.cancel()
    this.button.animate([
      { transform: 'scale(1.42)', easing: 'cubic-bezier(.3,0,.6,1)' }, { transform: 'scale(.78)', offset: .2 }, { transform: 'scale(1.14)', offset: .45 },
      { transform: 'scale(.96)', offset: .7 }, { transform: 'scale(1)' }], { duration: 620, easing: 'ease-in-out' })
    const done = getComputedStyle(this).getPropertyValue('--done') || '#4ade80'
    const spark = (css, frames, time) => {
      const s = document.createElement('i')
      s.style.cssText = `position:absolute;left:${mx}px;top:${my}px;border-radius:99px;${css}`
      layer.append(s)
      return s.animate(frames, { duration: time, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'both' }).finished
    }
    const size = mouth.width, burst = [spark(`width:${size}px;height:${size}px;margin:${-size / 2}px;box-shadow:inset 0 0 0 ${size * .09}px ${done}`,
      [{ transform: 'scale(.7)', opacity: .9 }, { transform: 'scale(2.7)', opacity: 0 }], 620)]
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + .2, far = size * (1 + (i * .618 % 1) * .8), long = size * (i % 2 ? .22 : .13)
      const go = d => `rotate(${a}rad) translate(${d}px) `
      burst.push(spark(`width:${long}px;height:${size * .055}px;margin:${size * -.0275}px ${-long / 2}px;background:${done}`,
        [{ transform: go(size * .35) + 'scale(.4,1)', opacity: 1 }, { transform: go(far) + 'scale(1.2,1)', opacity: 1, offset: .6 }, { transform: go(far * 1.12) + 'scale(0,1)', opacity: 0 }], 620))
    }
    Promise.all(burst).then(() => layer.remove())
    // the text comes back where it was
    source.getAnimations().forEach(a => a.cancel())
    source.animate([
      { opacity: 0, filter: 'blur(6px)', transform: 'translateY(4px)' },
      { opacity: 1, filter: 'blur(0)', transform: 'none' }
    ], { duration: 480, easing: easeOut })
  }
}

// where every visible letter stands on the screen
function lettersOf(source, max) {
  const out = [], walk = document.createTreeWalker(source, NodeFilter.SHOW_TEXT), range = document.createRange()
  for (let n; (n = walk.nextNode()) && out.length < max;) {
    const css = getComputedStyle(n.parentElement)
    for (let i = 0; i < n.length && out.length < max; i++) {
      if (!n.data[i].trim()) continue
      range.setStart(n, i); range.setEnd(n, i + 1)
      const box = range.getBoundingClientRect()
      if (box.width) out.push({ char: n.data[i], box, css })
    }
  }
  return out
}

customElements.define('copy-button', CopyButton)
