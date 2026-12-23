import'./code-input.js'
const css=`.op{position:absolute;inset:0;container-type:size;overflow:hidden;background:#cfccc6;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.op:before{content:'';position:absolute;inset:0;background:radial-gradient(90% 70% at 70% 0,#efece6,#efece600),linear-gradient(#d6d3cc,#b3afa7)}
.of{position:absolute;left:50%;top:-14cqmin;width:78cqmin;height:109cqmin;translate:-50%;box-sizing:border-box;border-radius:12.5cqmin;background:#050506;padding:1.15cqmin;box-shadow:inset 0 0 0 .22cqmin #77747066,inset 0 0 0 .5cqmin #1c1b1a,0 5cqmin 9cqmin -2cqmin #2b261d88}
.os{position:relative;height:100%;border-radius:11.4cqmin;overflow:hidden;background:radial-gradient(100% 46% at 50% 30%,#26262b,#111113 90%)}
.oh{position:absolute;left:0;right:0;top:17.5cqmin;text-align:center}.oh h3{margin:0;font-size:5.2cqmin;letter-spacing:-.034em;font-weight:680}.oh p{margin:1.1cqmin 0 0;font-size:2.55cqmin;color:#9d9da5;font-weight:450;letter-spacing:-.008em}
.oh p b{color:#ededf0;font-weight:550}
.oc{position:absolute;left:0;right:0;top:31.5cqmin;display:grid;justify-items:center}
.oc code-input{--width:9.9cqmin;--height:15.4cqmin;--size:7cqmin;--gap:.75cqmin;--radius:2.2cqmin;--font:-apple-system,Inter,Onest,system-ui,sans-serif}
.om{position:absolute;left:0;right:0;top:50.7cqmin;text-align:center;font-size:2.4cqmin;color:#8a8a92;font-weight:500;height:3cqmin}.om span{position:absolute;inset:0;transition:opacity .3s,translate .45s cubic-bezier(.2,.9,.25,1)}.om span:not(.v){opacity:0;translate:0 1cqmin}.om .bad{color:#ff7f74}.om .good{color:#6cf5a8}
.ok{position:absolute;left:3.6cqmin;right:3.6cqmin;bottom:3.4cqmin;display:grid;grid-template-columns:repeat(3,1fr);gap:1.1cqmin}
.ok button{all:unset;height:8.6cqmin;border-radius:3cqmin;display:grid;place-items:center;font-size:4.1cqmin;font-weight:450;letter-spacing:-.01em;background:linear-gradient(#ffffff1c,#ffffff12);box-shadow:inset 0 .12cqmin .1cqmin #ffffff24;transition:background .35s,scale .3s cubic-bezier(.3,1.6,.5,1);-webkit-tap-highlight-color:transparent;user-select:none}
.ok button:active,.ok button.dn{background:#ffffff4d;transition-duration:.03s;scale:.965}.ok button:focus-visible{outline:.35cqmin solid #fff}.ok .n{background:none;box-shadow:none}.ok svg{width:4.6cqmin;fill:none;stroke:#fff;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}`
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="op"><div class="of"><div class="os"><div class="oh"><h3>Enter the code</h3><p>We sent it to your phone</p></div><div class="oc"><code-input length="6" inputmode="none"></code-input></div><div class="om"><span class="v hint">Try 424242</span><span class="bad">Wrong code, try again</span><span class="good">Welcome back</span></div><div class="ok">${[1,2,3,4,5,6,7,8,9].map(n=>`<button>${n}</button>`).join('')}<span></span><button>0</button><button class="n" aria-label="Delete"><svg viewBox="0 0 24 24"><path d="M8.500 5.500h10A2.500 2.500 0 0 1 21 8v8a2.500 2.500 0 0 1-2.500 2.500h-10L3 12zM11 9.500l5 5M16 9.500l-5 5"/></svg></button></div></div></div></div>`
  const f=s.querySelector('code-input'),say=c=>s.querySelectorAll('.om span').forEach(e=>e.classList.toggle('v',e.classList.contains(c)))
  s.querySelectorAll('.ok button').forEach(b=>b.onclick=()=>{if(f.state)return f.state==='good'?(f.reset(),say('hint')):0;say('');const k=b.textContent;f.input.value=k?f.value+k:f.value.slice(0,-1);f.input.focus({preventScroll:true});f.input.setSelectionRange(9,9);f.typed()})
  f.addEventListener('complete',e=>{if(e.detail.value==='424242'){f.success();setTimeout(()=>say('good'),1500)}else{f.error();say('bad')}})
}
