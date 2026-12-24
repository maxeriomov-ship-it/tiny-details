import'./gold-stars.js'
const css=`.gs{position:absolute;inset:0;container-type:size;overflow:hidden;background:radial-gradient(70% 50% at 50% 0,#33303a,#33303a00),#121115;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#f6f3ee;-webkit-font-smoothing:antialiased;text-align:center}
.gs .c{position:absolute;left:7cqmin;right:7cqmin;top:9cqmin;bottom:9cqmin;border-radius:7cqmin;background:linear-gradient(#24222a,#1a191e);box-shadow:0 5cqmin 14cqmin -3cqmin #000,inset 0 .16cqmin 0 #ffffff1c}
.gs .f{position:absolute;left:50%;top:7cqmin;translate:-50% 0;width:13cqmin;aspect-ratio:1;border-radius:3.800cqmin;overflow:hidden;background:#d9d2c6}.gs .f img{width:100%;height:100%;object-fit:cover}
.gs h3{position:absolute;left:0;right:0;top:23cqmin;margin:0;font-size:5.400cqmin;letter-spacing:-.045em;font-weight:680}.gs p{position:absolute;left:0;right:0;top:30.500cqmin;margin:0;font-size:2.900cqmin;color:#9d98a4;letter-spacing:-.015em}
.gs gold-stars{position:absolute;left:5cqmin;right:5cqmin;width:auto;top:37cqmin;--ground:#1c1a20}
.gs output{position:absolute;left:0;right:0;top:57cqmin;font-size:3.300cqmin;font-weight:560;color:#d9cfc0;letter-spacing:-.02em}
.gs button{all:unset;position:absolute;left:6cqmin;right:6cqmin;bottom:6cqmin;height:10.500cqmin;border-radius:3.600cqmin;background:#f6f3ee;color:#17161a;font-size:3.200cqmin;font-weight:640;letter-spacing:-.02em;opacity:.28;transition:opacity .4s}.gs .y button{opacity:1}`
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="gs"><div class="c"><div class="f"><img src="${new URL("./place.jpg",import.meta.url)}" alt=""></div><h3>How was your stay?</h3><p>Casa Sol, 9 to 12 December</p><gold-stars></gold-stars><output>Slide to rate</output><button>Send review</button></div></div>`
  const g=s.querySelector('gold-stars'),o=s.querySelector('output'),w=['Slide to rate','Terrible','Bad','Not great','Below average','Average','Fine','Good','Very good','Excellent','Perfect']
  g.addEventListener('input',()=>{o.textContent=w[g.value*2];s.querySelector('.c').classList.toggle('y',g.value>0)})
}
