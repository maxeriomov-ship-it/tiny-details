import{fluidSlider}from'./fluid-slider.js'
const css=`.fs{position:absolute;inset:0;container-type:size;overflow:hidden;background:#eceae6;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#15141a;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.fs:before{content:'';position:absolute;inset:0;background:radial-gradient(60% 50% at 20% 0,#fff,#fff0),linear-gradient(#f2f0ec,#dedbd6)}
.fc{position:absolute;inset:9cqmin 9cqmin;display:flex;flex-direction:column}
.fc h3{margin:0;font-size:3.5cqmin;font-weight:560;letter-spacing:-.015em;color:#6d6a73}.fc output{display:block;font-size:18cqmin;line-height:1;letter-spacing:-.065em;font-weight:640;margin:1.8cqmin 0 0 -.8cqmin;font-variant-numeric:tabular-nums}
.fr{margin-top:auto}.fr+.fr{margin-top:6.6cqmin}.fl{display:flex;justify-content:space-between;align-items:baseline;font-size:4cqmin;font-weight:600;letter-spacing:-.022em;margin-bottom:3cqmin}.fl b{font-size:5.2cqmin;font-weight:660;letter-spacing:-.035em;font-variant-numeric:tabular-nums}`
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="fs"><div class="fc"><h3></h3><output></output><div class="fr"><div class="fl"><span>Every month</span><b></b></div><input type="range" min="20" max="1000" step="10" value="240" aria-label="Every month, dollars"></div><div class="fr"><div class="fl"><span>For</span><b></b></div><input type="range" min="1" max="20" value="5" aria-label="Years"></div></div></div>`
  const[a,y]=s.querySelectorAll('input'),[m,t]=s.querySelectorAll('.fl b'),o=s.querySelector('output'),h=s.querySelector('h3')
  const up=()=>{m.textContent='$'+a.value;t.textContent=y.value+(y.value==='1'?' year':' years');h.textContent='You will save';o.textContent='$'+(a.value*12*y.value).toLocaleString('en-US')}
  a.oninput=y.oninput=up;up()
  const tall=Math.max(40,Math.min(110,s.clientHeight*.108))
  fluidSlider(a,{color:'#ff2f52',height:tall});fluidSlider(y,{color:'#1f6bff',height:tall})
}
