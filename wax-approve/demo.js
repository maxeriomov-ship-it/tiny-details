import'./wax-approve.js'
const css=`.wx{position:absolute;inset:0;container-type:size;overflow:hidden;background:linear-gradient(#3a3532,#25211f);font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#1c1917;-webkit-font-smoothing:antialiased}
.wx .c{position:absolute;left:12cqmin;right:12cqmin;top:7cqmin;bottom:-6cqmin;border-radius:5cqmin 5cqmin 0 0;background:linear-gradient(#fbf9f5,#f1ede6);box-shadow:0 -1cqmin 9cqmin #0006}
.wx .t{position:absolute;left:7cqmin;right:7cqmin;top:6.500cqmin}.wx small{display:flex;justify-content:space-between;font-size:2.500cqmin;color:#8b837a;letter-spacing:-.01em;font-weight:520}.wx h3{margin:2.600cqmin 0 0;font-size:6.600cqmin;letter-spacing:-.05em;line-height:1;font-weight:680}
.wx p{margin:2.600cqmin 0 0;font-size:2.900cqmin;line-height:1.48;letter-spacing:-.015em;color:#4b4540}.wx dl{display:flex;gap:7cqmin;margin:3.400cqmin 0 0;padding-top:3cqmin;border-top:.16cqmin solid #ddd6cb}.wx dt{font-size:2.400cqmin;color:#8b837a}.wx dd{margin:.4cqmin 0 0;font-size:3.200cqmin;font-weight:640;letter-spacing:-.03em}
.wx wax-approve{position:absolute;left:7cqmin;right:7cqmin;top:47.500cqmin;height:38cqmin;font-size:2.800cqmin;font-weight:600;letter-spacing:-.02em;color:#6d645b}
`
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="wx"><div class="c"><div class="t"><small><span>Contract 0318</span><span class="d">Waiting for you</span></small><h3>Website redesign</h3><p>Six pages, design and build. The work starts on 11 January and takes four weeks.</p><dl><div><dt>Client</dt><dd>North Studio</dd></div><div><dt>Total</dt><dd>$6,400</dd></div><div><dt>First payment</dt><dd>$3,200</dd></div></dl></div><wax-approve mark="N" ready="Let go to seal">Hold to sign</wax-approve></div></div>`
  s.querySelector('wax-approve').addEventListener('approve',()=>{const d=s.querySelector('.d');d.textContent='Signed 24 December';d.style.color='#a00d17'})
}
