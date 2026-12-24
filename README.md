# Tiny details

Small interface pieces with one good effect each. Every piece is a single file with no dependencies, made to be copied into your own app or website.

By **Max Danilov**: [X](https://x.com/maxdanilovdsgn) · [Threads](https://www.threads.com/@distro.ux)

<table>
<tr>
<td width="50%"><a href="#crumple-to-delete"><img src="paper/preview.webp" alt="A photo is crumpled into a ball and thrown in the bin"></a></td>
<td width="50%"><a href="#copy-button-that-eats-the-text"><img src="copy/preview.webp" alt="Letters fly into a copy button"></a></td>
</tr>
<tr>
<td><a href="#delete-to-dust-with-undo"><img src="dust/preview.webp" alt="A list row turns to dust and comes back"></a></td>
<td><a href="#one-time-code-field"><img src="code-input/preview.webp" alt="A code field spins like the lock of a safe"></a></td>
</tr>
<tr>
<td><a href="#password-field-with-a-flashlight"><img src="password-eye/preview.webp" alt="A beam from the eye button lights up the letters of a password"></a></td>
<td><a href="#disabled-button-frozen-in-ice"><img src="ice-button/preview.webp" alt="A frozen button thaws as a sign up form is filled in"></a></td>
</tr>
<tr>
<td><a href="#swipe-to-peel"><img src="peel-row/preview.webp" alt="A list row peels off like a sticker"></a></td>
<td><a href="#undo-toast-that-burns-away"><img src="burn-toast/preview.webp" alt="A toast burns from the edge while there is still time to undo"></a></td>
</tr>
<tr>
<td><a href="#hold-to-delete-made-of-glass"><img src="hold-glass/preview.webp" alt="A glass button cracks under the finger and shatters"></a></td>
<td><a href="#file-upload-that-is-a-pool"><img src="drop-pool/preview.webp" alt="Photos fall into a swimming pool and float there"></a></td>
</tr>
<tr>
<td><a href="#tabs-with-a-drop-of-mercury"><img src="mercury-tabs/preview.webp" alt="A drop of mercury pours from one tab to another"></a></td>
<td><a href="#images-that-load-like-a-sequin-pillow"><img src="sequin-image/preview.webp" alt="Sequins flip over and turn into a photo"></a></td>
</tr>
<tr>
<td><a href="#slider-full-of-liquid"><img src="fluid-slider/preview.webp" alt="A slider pushes liquid through a glass tube"></a></td>
<td><a href="#product-tour-with-a-lamp"><img src="lamp-tour/preview.webp" alt="The page goes dark, a lamp comes down and swings from one button to the next"></a></td>
</tr>
<tr>
<td><a href="#dark-mode-with-a-sunset"><img src="sunset/preview.webp" alt="The sun sets in a switch and the whole page goes dark with it"></a></td>
<td><a href="#star-rating-cast-in-gold"><img src="gold-stars/preview.webp" alt="Molten gold runs from star to star"></a></td>
</tr>
<tr>
<td><a href="#download-button-that-prints"><img src="print-download/preview.webp" alt="An invoice comes out of a download button and gets torn off"></a></td>
<td><a href="#hold-to-approve-with-a-wax-seal"><img src="wax-approve/preview.webp" alt="Hot wax pours onto a contract and gets a brass stamp"></a></td>
</tr>
<tr>
<td><a href="#seek-bar-that-is-a-string"><img src="string-player/preview.webp" alt="A guitar string vibrates with the music in place of a seek bar"></a></td>
<td></td>
</tr>
</table>

## How to use

Copy the file into your project and add the lines from its section below. They are plain JavaScript modules, so they work with plain HTML, React, Vue and Svelte.

To play with the demos, clone the repo and run `npx serve`.

## Crumple to delete

Hold a photo and it folds into a paper ball. Let go and it lands in the bin. Undo takes it out and flattens it.

File: [`paper/paper.js`](paper/paper.js) · Demo: [`paper/index.html`](paper/index.html)

```js
import { holdToCrumple } from './paper.js'

holdToCrumple(photo, {
  into: bin,
  onDelete: ball => remove(photo)   // or ball.undo()
})
```

## Copy button that eats the text

The letters fly into the button, so people can see that the copy worked.

File: [`copy/copy-button.js`](copy/copy-button.js) · Demo: [`copy/index.html`](copy/index.html)

```html
<script type="module" src="copy-button.js"></script>

<code id="install">npm install motion</code>
<copy-button for="install"></copy-button>
```

## Delete to dust, with undo

Any element on the page falls apart into dust. Undo puts every grain back.

File: [`dust/dust.js`](dust/dust.js) · Demo: [`dust/index.html`](dust/index.html)

```js
import { dust } from './dust.js'

const gone = dust(row)
await gone.done      // delete it from your data
gone.undo()          // or bring it back
```

## One-time code field

The digits spin in on metal drums, like the lock of a safe. Inside it is a normal input, so paste, SMS autofill and the keyboard work.

File: [`code-input/code-input.js`](code-input/code-input.js) · Demo: [`code-input/index.html`](code-input/index.html)

```html
<script type="module" src="code-input.js"></script>
<code-input length="6" done="OPENED"></code-input>
```
```js
const field = document.querySelector('code-input')
field.addEventListener('complete', async e => {
  await check(e.detail.value) ? field.success() : field.error()
})
```

## Password field with a flashlight

Press the eye and a beam comes out of it. Only the letters you point at can be read. Inside it is a normal password field, so paste and forms work.

File: [`password-eye/password-field.js`](password-eye/password-field.js) · Demo: [`password-eye/index.html`](password-eye/index.html)

```html
<script type="module" src="password-field.js"></script>
<password-field name="password" label="Password"></password-field>
```

## Disabled button frozen in ice

The button stays frozen, and really disabled, until the form is ready. Every field you fill melts a bit of the ice, so people can see how much is left.

File: [`ice-button/ice-button.js`](ice-button/ice-button.js) · Demo: [`ice-button/index.html`](ice-button/index.html)

```js
import { iceButton } from './ice-button.js'

const ice = iceButton(document.querySelector('#submit'))
form.oninput = () => ice.melt(filled / total)   // 0 is frozen, 1 is free
```

## Swipe to peel

Swipe a row to the left and it comes off like a sticker, with the action under it. Let go early and it sticks back. The Delete key works too.

File: [`peel-row/peel-row.js`](peel-row/peel-row.js) · Demo: [`peel-row/index.html`](peel-row/index.html)

```js
import { peelRow } from './peel-row.js'

peelRow(row, {
  label: 'Remove', color: '#ff3b30',
  onPeel: () => remove(row.id)
})
```

## Undo toast that burns away

A burning toast instead of a countdown. The fire reaches the far edge exactly when the time to undo is over. Press Undo and the toast is whole again.

File: [`burn-toast/burn.js`](burn-toast/burn.js) · Demo: [`burn-toast/index.html`](burn-toast/index.html)

```js
import { burn } from './burn.js'

const fire = burn(toast, { time: 4000 })
undoButton.onclick = () => fire.undo()
if (await fire.done) deleteForReal()   // true: burnt to the end, false: undone
```

## Hold to delete, made of glass

For the actions people regret. The button cracks while you hold it and shatters when the time is up. Let go early and the cracks close. Space and Enter work too.

File: [`hold-glass/hold-glass.js`](hold-glass/hold-glass.js) · Demo: [`hold-glass/index.html`](hold-glass/index.html)

```js
import { holdToBreak } from './hold-glass.js'

holdToBreak(button, {
  time: 1400,                       // how long to hold, ms
  onBreak: () => deleteProject()
})
```

## File upload that is a pool

Drop photos and they float in the water until you send them. Files of the wrong type get thrown out. A click opens the usual file dialog.

File: [`drop-pool/drop-pool.js`](drop-pool/drop-pool.js) · Demo: [`drop-pool/index.html`](drop-pool/index.html)

```js
import { dropPool } from './drop-pool.js'

const pool = dropPool(zone, {
  accept: 'image/*,.pdf',
  onFiles: (good, bad) => upload(good)
})
pool.sink()                         // everything dives, the pool is empty again
```

## Tabs with a drop of mercury

A segmented control where the choice is a puddle of mercury. Click, drag or use the arrow keys. Size, padding and font come from your own CSS.

File: [`mercury-tabs/mercury-tabs.js`](mercury-tabs/mercury-tabs.js) · Demo: [`mercury-tabs/index.html`](mercury-tabs/index.html)

```html
<div id="tabs"><button>Day</button><button>Week</button><button>Month</button></div>
```
```js
import { mercuryTabs } from './mercury-tabs.js'

mercuryTabs(document.querySelector('#tabs'), {
  onChange: index => show(index)
})
```

## Images that load like a sequin pillow

Sequins shimmer in place of the grey box, then flip over into the picture. Stroke the picture and they flip back. Works on any `<img>`.

File: [`sequin-image/sequin-image.js`](sequin-image/sequin-image.js) · Demo: [`sequin-image/index.html`](sequin-image/index.html)

```js
import { sequinImage } from './sequin-image.js'

document.querySelectorAll('img').forEach(img => sequinImage(img))
```

## Slider full of liquid

The handle is a piston in a glass tube. Inside it is a normal range input, so your code, the keyboard and screen readers work as before.

File: [`fluid-slider/fluid-slider.js`](fluid-slider/fluid-slider.js) · Demo: [`fluid-slider/index.html`](fluid-slider/index.html)

```js
import { fluidSlider } from './fluid-slider.js'

fluidSlider(document.querySelector('input[type=range]'), { color: '#ff3d5a' })
```

## Product tour with a lamp

Give it a list of elements and a short text for each. Everything else goes dark, so people look where you want them to. Pull the chain or press Esc to end it.

File: [`lamp-tour/lamp-tour.js`](lamp-tour/lamp-tour.js) · Demo: [`lamp-tour/index.html`](lamp-tour/index.html)

```js
import { lampTour } from './lamp-tour.js'

lampTour([
  { el: '#search', title: 'Find anything', text: 'Type a name, a city or a date.' },
  { el: '#invite', title: 'Bring friends', text: 'They can edit it with you.' }
])
```

## Dark mode with a sunset

A theme switch where the light on the whole page goes down with the sun. It finds the cards and buttons by itself and gives them shadows. Drag the sun to stop at evening.

File: [`sunset/sunset.js`](sunset/sunset.js) · Demo: [`sunset/index.html`](sunset/index.html)

```js
import { sunset } from './sunset.js'

sunset(document.querySelector('#theme'), {   // an empty button, about 2:1
  onChange: dark => document.documentElement.dataset.theme = dark ? 'dark' : 'light'
})
```

## Star rating cast in gold

Drag and molten gold runs from star to star. Half stars count, it goes into a form like a normal input, and the arrow keys work.

File: [`gold-stars/gold-stars.js`](gold-stars/gold-stars.js) · Demo: [`gold-stars/index.html`](gold-stars/index.html)

```html
<script type="module" src="gold-stars.js"></script>
<gold-stars name="rating" value="0" style="width: 320px"></gold-stars>
```

## Download button that prints

The paper comes out as fast as the file really loads. Tear it off, or press the button again, and the file is saved.

File: [`print-download/print-download.js`](print-download/print-download.js) · Demo: [`print-download/index.html`](print-download/index.html)

```html
<script type="module" src="print-download.js"></script>
<print-download file="/invoices/1042.pdf" name="invoice-1042.pdf" preview="/invoices/1042.png">Download invoice</print-download>
```

## Hold to approve with a wax seal

For contracts, designs and requests. Wax pours while you hold, and you get a seal when you let go. Let go too early and nothing is signed. The mark can be your initials or a logo.

File: [`wax-approve/wax-approve.js`](wax-approve/wax-approve.js) · Demo: [`wax-approve/index.html`](wax-approve/index.html)

```html
<script type="module" src="wax-approve.js"></script>
<wax-approve mark="N" style="height: 170px">Hold to sign</wax-approve>
```

## Seek bar that is a string

The string vibrates with whatever your `<audio>` is playing. Pull it to jump to another moment. The arrow keys work too, and it adds no sound of its own. The song in the demo is ours, so you can use it as well.

File: [`string-player/string-player.js`](string-player/string-player.js) · Demo: [`string-player/index.html`](string-player/index.html)

```html
<script type="module" src="string-player.js"></script>

<audio id="song" src="song.mp3"></audio>
<string-player for="song"></string-player>
```

## License

[MIT](LICENSE). Use it in anything, paid work included. Keep the line with my name at the top of the file, and if you post something made with it, a mention of [@maxdanilovdsgn](https://x.com/maxdanilovdsgn) is always nice.

The demo photos come from the [Flutter Gallery assets](https://pub.dev/packages/flutter_gallery_assets) and keep [their own license](paper/photos/LICENSE).
