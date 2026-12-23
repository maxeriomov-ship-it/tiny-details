import'./password-field.js'
const css=`.pw{position:absolute;inset:0;container-type:size;overflow:hidden;background:#111219;font-family:-apple-system,BlinkMacSystemFont,Inter,Onest,system-ui,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.pw:before{content:'';position:absolute;inset:0;background:radial-gradient(80% 70% at 50% 0,#4a52a8,#2a2f66 45%,#15172e);transition:opacity .7s}.pw.dark:before{opacity:.16}
.pc2{position:absolute;left:9cqmin;right:9cqmin;top:50%;translate:0 -50%}
.pc2 h3{margin:0 0 1.6cqmin;font-size:9cqmin;line-height:1;letter-spacing:-.048em;font-weight:700}.pc2 p{margin:0 0 6cqmin;font-size:3.3cqmin;color:#ffffffa8;letter-spacing:-.012em}
.pc2 h3,.pc2 p,.pc2 .em,.pc2 .enter{transition:opacity .7s}.dark h3,.dark p{opacity:.34}.dark .em,.dark .enter{opacity:.3}
.em{height:14.4cqmin;box-sizing:border-box;border-radius:4.2cqmin;background:#ffffff14;box-shadow:inset 0 0 0 .14cqmin #ffffff24;padding:0 5.4cqmin;font-size:3.9cqmin;line-height:14.4cqmin;letter-spacing:-.015em;margin-bottom:2cqmin}
.pc2 password-field{--height:14.4cqmin;--radius:4.2cqmin;--field:#0b0c14c8;z-index:2}
.enter{all:unset;display:block;box-sizing:border-box;margin-top:2cqmin;width:100%;height:14.4cqmin;border-radius:4.2cqmin;background:#fff;color:#15172e;text-align:center;font-size:3.9cqmin;font-weight:640;letter-spacing:-.02em;line-height:14.4cqmin}`
export function mount(s){
  s.innerHTML=`<style>${css}</style><div class="pw"><div class="pc2"><h3>Welcome back</h3><p>Sign in to pick up where you left off</p><div class="em">hello@example.com</div><password-field label="Password" value="lights-0n!"></password-field><button class="enter" type="button">Sign in</button></div></div>`
  s.querySelector('password-field').addEventListener('light',e=>s.querySelector('.pw').classList.toggle('dark',e.detail))
}
