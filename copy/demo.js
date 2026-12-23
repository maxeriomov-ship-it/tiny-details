import'./copy-button.js'
const css=`.cd{position:absolute;inset:0;container-type:size;overflow:hidden;background:#ff5a1f;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.cd:before{content:'';position:absolute;inset:0;background:radial-gradient(70% 60% at 12% 8%,#ffb48a,#ffb48a00),radial-gradient(80% 70% at 95% 100%,#c81e3a,#c81e3a00),linear-gradient(150deg,#ff8a4c,#f0431c)}
.cw{position:absolute;left:8cqmin;right:8cqmin;top:50%;translate:0 -50%;border-radius:4.4cqmin;background:#101013;box-shadow:inset 0 0 0 .15cqmin #ffffff17,inset 0 .15cqmin 0 #ffffff24,0 1cqmin 2cqmin #5a0f0055,0 6cqmin 14cqmin -2cqmin #4a0a00aa;color:#ececf1}
.ct{height:11.4cqmin;display:flex;align-items:center;justify-content:space-between;padding:0 2.2cqmin 0 4.6cqmin;border-bottom:.14cqmin solid #ffffff12;font-size:2.7cqmin;font-weight:500;letter-spacing:-.01em;color:#a5a5af}
.ct copy-button{--size:7.6cqmin;--radius:2.3cqmin;--hover:#ffffff17;--done:#5dffa0;color:#d8d8df}
.cw code{display:block;padding:4.6cqmin 4.6cqmin 5.4cqmin;font:400 2.9cqmin/1.72 "SF Mono",ui-monospace,Menlo,"JetBrains Mono","DejaVu Sans Mono",monospace;letter-spacing:-.01em;white-space:pre}
.k{color:#ff9ac1}.t{color:#82cfff}.a{color:#c9b6ff}.s{color:#a9f0a0}.n{color:#ffc27a}.d{color:#8b8b96}`
export function mount(s){s.innerHTML=`<style>${css}</style><div class="cd"><div class="cw"><div class="ct"><span>card.jsx</span><copy-button for="cp1" label="Copy the code"></copy-button></div><code id="cp1"><span class="k">import</span> { motion } <span class="k">from</span> <span class="s">"motion/react"</span>

<span class="k">export</span> <span class="k">const</span> <span class="t">Card</span> = () <span class="k">=&gt;</span> (
  <span class="d">&lt;</span><span class="t">motion.div</span>
    <span class="a">initial</span>={{ <span class="a">y</span>: <span class="n">24</span>, <span class="a">opacity</span>: <span class="n">0</span> }}
    <span class="a">animate</span>={{ <span class="a">y</span>: <span class="n">0</span>, <span class="a">opacity</span>: <span class="n">1</span> }}
    <span class="a">transition</span>={{ <span class="a">type</span>: <span class="s">"spring"</span> }}
  <span class="d">/&gt;</span>
)</code></div></div>`}
