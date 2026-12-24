import{burn}from'./burn.js'
const css=`.bt{position:absolute;inset:0;container-type:size;overflow:hidden;background:#26282d;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#f4f4f6;-webkit-font-smoothing:antialiased}
.bt:before{content:'';position:absolute;inset:0;background:radial-gradient(75% 60% at 24% 4%,#6b6f79,#6b6f7900),linear-gradient(#3b3e45,#17181b)}
.bf{position:absolute;left:50%;bottom:8cqmin;width:90cqmin;height:138cqmin;translate:-50%;box-sizing:border-box;border-radius:12.5cqmin;background:#050506;padding:1.15cqmin;box-shadow:inset 0 0 0 .22cqmin #9a979088,inset 0 0 0 .5cqmin #1c1b1a,0 5cqmin 10cqmin -1cqmin #000a}
.bs{position:relative;height:100%;border-radius:11.4cqmin;overflow:hidden;background:#0d0d0f}
.bl{position:absolute;left:0;right:0;bottom:22.5cqmin;display:flex;flex-direction:column}
.br{flex:none;position:relative;display:grid;grid-template-columns:9.6cqmin 1fr auto;gap:2.6cqmin;align-items:center;height:17.6cqmin;box-sizing:border-box;padding:0 3.4cqmin 0 4cqmin;transition:height .42s cubic-bezier(.2,.8,.2,1),opacity .25s;overflow:hidden}
.br:before{content:'';position:absolute;left:16.2cqmin;right:0;bottom:0;height:.14cqmin;background:#ffffff17}
.br.off{height:0;opacity:0}
.bv{width:9.6cqmin;height:9.6cqmin;border-radius:50%;display:grid;place-items:center;font-size:3.5cqmin;font-weight:600;letter-spacing:-.02em;color:#fff}
.br b{display:flex;justify-content:space-between;font-size:3.15cqmin;letter-spacing:-.018em;font-weight:600;line-height:1.25}
.br p{margin:.2cqmin 0 0;font-size:2.6cqmin;line-height:1.32;color:#f4f4f6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.br p+p{color:#8d8d95;margin:0}.br div{min-width:0}
.br button{all:unset;width:8cqmin;height:8cqmin;border-radius:50%;display:grid;place-items:center;color:#8d8d95;transition:background .2s,scale .25s}.br button:active{background:#ffffff1c;scale:.9}.br button:focus-visible{outline:.4cqmin solid #fff}
.br svg{width:4.5cqmin;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.bo{position:absolute;left:3cqmin;right:3cqmin;bottom:4cqmin;height:14.6cqmin;box-sizing:border-box;padding:0 2.2cqmin 0 4.6cqmin;border-radius:3.6cqmin;background:#f7f2e8;color:#1b1713;display:flex;align-items:center;justify-content:space-between;font-size:3.8cqmin;font-weight:550;letter-spacing:-.018em;transition:translate .42s cubic-bezier(.2,.8,.2,1),opacity .2s}
.bo.no{translate:0 22cqmin;opacity:0;pointer-events:none;transition:none}
.bo.bye{translate:0 22cqmin;transition:translate .4s cubic-bezier(.6,0,.9,.5)}
.bo button{all:unset;box-sizing:border-box;height:9.6cqmin;padding:0 4.4cqmin;border-radius:2.6cqmin;background:#1b1713;color:#fff;font-weight:600;font-size:3.5cqmin;display:grid;place-items:center}.bo button:focus-visible{outline:.4cqmin solid #2456d6}`
const M=[['Nora Lind','Tue','Contract, final version','All pages are signed, sending it back','N','#8a63ff,#5a2be0'],['Studio Oslo','Tue','Invoice 118','Due on Friday, bank details inside','S','#ff8a4a,#e2461d'],['Theo Park','Mon','Photos from the shoot','214 files, the link works for a week','T','#3fc5a0,#0c8a6b'],['Billing','Mon','Your receipt for December','Thank you, here is your payment','B','#4ca0ff,#1a5fe0'],['Ines Moreau','Sun','Dinner on Thursday?','I found a small place near the canal','I','#ff6f9c,#d92a63']]
export function mount(s){
  const T='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.500h16M9.500 6.500V4.200h5v2.300M6.200 6.500l.9 13h9.800l.9-13M10 10.500v5.500M14 10.500v5.500"/></svg>'
  s.innerHTML=`<style>${css}</style><div class="bt"><div class="bf"><div class="bs"><div class="bl">${M.map(m=>`<div class="br"><span class="bv" style="background:linear-gradient(145deg,${m[5]})">${m[4]}</span><div><b>${m[0]}</b><p>${m[2]}</p><p>${m[3]}</p></div><button aria-label="Delete ${m[2]}">${T}</button></div>`).join('')}</div><div class="bo no" role="status"><span>Email deleted</span><button>Undo</button></div></div></div></div>`
  const o=s.querySelector('.bo'),rows=[...s.querySelectorAll('.br')];let fire,row
  const hide=()=>{o.removeAttribute('style');o.className='bo no';o.offsetWidth}
  rows.forEach(r=>r.querySelector('button').onclick=async()=>{
    if(r.classList.contains('off'))return
    fire?.end();hide();row=r;r.classList.add('off')
    const f=fire=burn(o,{time:2600,delay:440,pauseOnHover:false})
    await f.ready;if(f!==fire)return
    o.className='bo'
    const burnt=await f.done;if(f!==fire)return
    if(!burnt){o.classList.add('bye');await new Promise(n=>setTimeout(n,360));if(f!==fire)return}
    hide();fire=null
    if(burnt&&rows.every(x=>x.classList.contains('off')))rows.forEach(x=>x.classList.remove('off'))
  })
  o.querySelector('button').onclick=()=>{if(!fire)return;fire.undo();row.classList.remove('off')}
}
