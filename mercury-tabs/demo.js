import{mercuryTabs}from'./mercury-tabs.js'
const css=`.gt{position:absolute;inset:0;container-type:size;overflow:hidden;background:#0c0d10;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#fff;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.gt:before{content:'';position:absolute;inset:0;background:radial-gradient(70% 50% at 50% 0,#2b303c,#2b303c00),#0c0d10}
.gc{position:absolute;inset:9cqmin 8cqmin;display:flex;flex-direction:column}
.gh{display:flex;justify-content:space-between;align-items:flex-start}.gh p{margin:0;font-size:3.1cqmin;color:#9a9ca6;letter-spacing:-.01em;font-weight:500}.gh b{display:block;font-size:12.4cqmin;line-height:1;letter-spacing:-.052em;font-weight:640;margin-top:2cqmin;color:#fff;font-variant-numeric:tabular-nums}.gh em{font-style:normal;font-size:3cqmin;font-weight:620;color:#7fe0a8;background:#7fe0a81c;border-radius:9cqmin;padding:1cqmin 2.2cqmin}
.gb{flex:1;display:flex;align-items:flex-end;gap:1.5cqmin;margin:6cqmin 0 5.4cqmin;min-height:0}.gb i{flex:1;border-radius:1.7cqmin;background:linear-gradient(#5a5e6a,#2a2c34);transition:height .7s cubic-bezier(.2,1.15,.3,1),background .4s;transition-delay:calc(var(--i)*16ms);box-shadow:inset 0 .14cqmin 0 #ffffff2e}.gb i{min-width:0;transition-property:height,flex-grow,margin,opacity,background!important}.gb i.no{flex-grow:.0001;margin-left:-1.5cqmin;opacity:0}.gb i.on{background:linear-gradient(#fff,#aab0bd)}
.gs{display:grid;grid-template-columns:repeat(4,1fr);height:15.6cqmin;box-sizing:border-box;padding:1.5cqmin;border-radius:7.8cqmin;background:linear-gradient(#08090b,#15161b);box-shadow:inset 0 .5cqmin 1.4cqmin #000,inset 0 0 0 .14cqmin #ffffff14,0 .14cqmin 0 #ffffff1c}
.gs button{all:unset;display:grid;place-items:center;font-size:3.7cqmin;font-weight:620;letter-spacing:-.02em;color:#a4a6b0;cursor:pointer;border-radius:7cqmin}.gs button:focus-visible{outline:.35cqmin solid #fff;outline-offset:-.7cqmin}`
const D=[['Today',1284,'+4%',[8,12,10,18,30,44,62,78,70,88,54,36],9],['This week',9630,'+11%',[40,52,47,66,58,82,96,0,0,0,0,0],6],['This month',38420,'+18%',[34,40,38,52,49,61,57,70,66,84,92,78],10],['This year',412900,'+32%',[22,28,35,33,46,51,58,64,72,79,90,98],11]]
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="gt"><div class="gc"><div class="gh"><p><span></span><b></b></p><em></em></div><div class="gb">${'<i></i>'.repeat(12)}</div><div class="gs" aria-label="Period"><button>Day</button><button>Week</button><button>Month</button><button>Year</button></div></div></div>`
  const q=x=>s.querySelector(x),bars=[...s.querySelectorAll('.gb i')];let shown=0,run
  bars.forEach((b,i)=>b.style.setProperty('--i',i))
  const show=i=>{const[n,v,g,h,on]=D[i];q('.gh span').textContent=n;q('.gh em').textContent=g
    bars.forEach((b,k)=>{b.style.height=h[k]+'%';b.classList.toggle('no',!h[k]);b.classList.toggle('on',k===on)})
    const from=shown,t0=performance.now();cancelAnimationFrame(run);const step=()=>{const k=Math.min(1,(performance.now()-t0)/650),e=1-(1-k)**4;shown=Math.round(from+(v-from)*e);q('.gh b').textContent='$'+shown.toLocaleString('en-US');if(k<1&&s.isConnected)run=requestAnimationFrame(step)};step()}
  shown=D[0][1];show(0);mercuryTabs(q('.gs'),{onChange:show})
}
