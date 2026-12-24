import{holdToBreak}from'./hold-glass.js'
const css=`.hg{position:absolute;inset:0;container-type:size;overflow:hidden;background:#0e0f13;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.hg:before{content:'';position:absolute;inset:0;background:radial-gradient(60% 50% at 18% 12%,#3a4152,#3a415200),radial-gradient(60% 60% at 90% 100%,#4a1118,#4a111800),#101116}
.hm{position:absolute;left:50%;top:50%;translate:-50% -50%;width:82cqmin;box-sizing:border-box;padding:4cqmin;border-radius:7cqmin;background:linear-gradient(#24262d,#191a20);box-shadow:inset 0 .16cqmin 0 #ffffff24,inset 0 0 0 .14cqmin #ffffff12,0 6cqmin 14cqmin #000a}
.hp{position:relative;height:33cqmin;border-radius:4cqmin;overflow:hidden;background:#e9e4da center/cover;transition:filter .6s,opacity .6s}
.hm h3{margin:4cqmin 0 .8cqmin;font-size:5.4cqmin;line-height:1.1;letter-spacing:-.032em;font-weight:680}.hm p{margin:0 0 4.4cqmin;font-size:3.1cqmin;line-height:1.42;color:#a6a8b3;letter-spacing:-.01em}
.hw{position:relative;height:15cqmin}.hw button{all:unset;box-sizing:border-box;position:absolute;inset:0;border-radius:4.4cqmin;display:flex;align-items:center;justify-content:center;gap:1.8cqmin;font-size:4.1cqmin;font-weight:650;letter-spacing:-.02em;color:#fff;cursor:pointer}
.hw .hd{background:linear-gradient(#ff5a4e,#d81f1c 62%,#b91216);box-shadow:inset 0 .3cqmin .2cqmin #ffffff80,inset 0 -1cqmin 2.4cqmin #6b000866,inset 0 0 0 .16cqmin #ffffff33;text-shadow:0 .2cqmin .4cqmin #7a000a66}
.hw .hd svg{width:5cqmin;fill:none;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}.hw .hu{background:#ffffff14;opacity:0;scale:.96;transition:opacity .45s .35s,scale .6s .35s cubic-bezier(.2,1.2,.3,1);pointer-events:none}
.hw button:focus-visible{outline:.4cqmin solid #fff;outline-offset:.5cqmin}
.hm .a,.hm .b{transition:opacity .16s,translate .5s cubic-bezier(.2,1,.3,1)}.ht{display:grid}.ht>*{grid-area:1/1}.hm .b{opacity:0;translate:0 2cqmin}
.hm.gone .a{opacity:0;translate:0 -2cqmin}.hm.gone .b{transition-delay:.16s;transition-duration:.3s,.5s;opacity:1;translate:0 0}.hm.gone .hu{opacity:1;scale:1;pointer-events:auto}.hm.gone .hp{filter:grayscale(1) brightness(.42)}`
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="hg"><div class="hm"><div class="hp"></div><div class="ht"><div class="a"><h3>Delete “Palm House”?</h3><p>48 screens, 12 people and every version go with it. This can’t be undone.</p></div><div class="b"><h3>Project deleted</h3><p>We told the 12 people who worked on it.</p></div></div><div class="hw"><button class="hu">Back to projects</button><button class="hd"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M9.500 6.500V4.200h5v2.300M6.200 6.500l.9 13h9.800l.9-13M10 10.500v5.500M14 10.500v5.500"/></svg>Hold to delete</button></div></div></div>`
  s.querySelector('.hp').style.backgroundImage=`url(${new URL('photo.jpg',import.meta.url)})`
  const m=s.querySelector('.hm'),g=holdToBreak(s.querySelector('.hd'),{time:1700,onBreak:()=>m.classList.add('gone')})
  s.querySelector('.hu').onclick=()=>{m.classList.remove('gone');g.reset()}
}
