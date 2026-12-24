import{iceButton}from'./ice-button.js'
const css=`.ib{position:absolute;inset:0;container-type:size;overflow:hidden;background:#0a1120;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.ib:before{content:'';position:absolute;inset:0;background:radial-gradient(70% 60% at 50% 104%,#1f5d86,#1f5d8600),radial-gradient(60% 40% at 15% 0,#22365e,#22365e00),#0a1120}
.if{position:absolute;inset:8cqmin 11cqmin auto;margin:0}.if h3{margin:0 0 4.6cqmin;font-size:7.6cqmin;line-height:1.04;letter-spacing:-.042em;font-weight:660}
.if label{position:relative;display:block;margin-bottom:2.3cqmin;height:12.4cqmin;border-radius:3.6cqmin;background:#ffffff12;box-shadow:inset 0 0 0 .16cqmin #ffffff1c;transition:background .2s,box-shadow .2s}.if label:focus-within{background:#ffffff1a;box-shadow:inset 0 0 0 .3cqmin #9fd8ff}
.if span{position:absolute;left:4cqmin;top:1.9cqmin;font-size:2.4cqmin;color:#a3b3cc;font-weight:520;letter-spacing:-.005em}
.if input{all:unset;box-sizing:border-box;position:absolute;inset:0;padding:4.6cqmin 4cqmin 0;font-size:3.7cqmin;font-weight:540;letter-spacing:-.015em;color:#fff}
.if svg{position:absolute;right:3.6cqmin;top:50%;width:5cqmin;translate:0 -50%;scale:.3;opacity:0;transition:scale .4s cubic-bezier(.2,1.6,.4,1),opacity .15s;fill:#8fe3b4}.if .ok svg{scale:1;opacity:1}
.ia{position:relative;margin-top:5.6cqmin;height:15.4cqmin}.ia button{all:unset;box-sizing:border-box;width:100%;height:100%;display:grid;place-items:center;border-radius:5cqmin;background:linear-gradient(#ff9a3d,#ff5a1f 70%,#f0440c);box-shadow:inset 0 .3cqmin .2cqmin #fff8,inset 0 -.8cqmin 2cqmin #a8240066;font-size:4.5cqmin;font-weight:660;letter-spacing:-.025em;color:#fff;cursor:pointer;transition:scale .3s cubic-bezier(.2,1.5,.4,1)}.ia button:active{scale:.97}.ia button:disabled{cursor:not-allowed}.ia button:focus-visible{outline:.4cqmin solid #fff;outline-offset:.6cqmin}`
const ok='<svg viewBox="0 0 24 24"><path d="M12 1.500a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21Zm5.300 8.100-6.200 6.800a1.200 1.200 0 0 1-1.750.03L6.500 13.500a1.200 1.200 0 1 1 1.750-1.650l1.950 2.060 5.350-5.900a1.200 1.200 0 1 1 1.750 1.600Z" fill-rule="evenodd"/></svg>'
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="ib"><form class="if" autocomplete="off" novalidate><h3>Create your account</h3><label><span>Name</span><input aria-label="Name" autocomplete="off">${ok}</label><label><span>Email</span><input aria-label="Email" inputmode="email" autocomplete="off">${ok}</label><label><span>Password, 8 characters</span><input aria-label="Password" type="password" autocomplete="new-password">${ok}</label><div class="ia"><button>Create account</button></div></form></div>`
  const f=s.querySelector('form'),b=f.querySelector('button'),i=[...f.querySelectorAll('input')],ice=iceButton(b)
  const how=[v=>Math.min(1,v.trim().length/3),v=>/^\S+@\S+\.\w{2,}$/.test(v)?1:Math.min(.8,v.length/14),v=>Math.min(1,v.length/8)]
  f.oninput=()=>{const p=i.map((x,n)=>how[n](x.value));p.forEach((v,n)=>i[n].parentNode.classList.toggle('ok',v===1));ice.melt(p.reduce((a,v)=>a+v)/3)}
  f.onsubmit=e=>{e.preventDefault();b.textContent='Welcome, '+i[0].value.trim().split(' ')[0];setTimeout(()=>{f.reset();f.oninput();b.textContent='Create account'},2600)}
}
