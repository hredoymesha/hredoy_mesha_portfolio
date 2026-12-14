# Living Globe

The globe shows the real day and night for the current time, with Bangladesh and Finland outlined in white and the cities Dhaka and Helsinki marked. Drag sideways to turn it, use the + and − buttons (or hold Ctrl and scroll, or pinch on a phone) to zoom. A click on the Dhaka or Helsinki card under the globe turns the globe to that city.

## Show or hide the globe
Open `src/App.tsx`, find `SHOW_LIVING_GLOBE` and set it to `true` (show) or `false` (hide). The globe is loaded only when it is shown, so hiding it costs nothing.

## The Earth images
The realistic Earth uses three images in `public/textures/`:

| File | Content |
|---|---|
| `earth-daymap-2k.jpg` | daytime colours |
| `earth-nightmap-2k.jpg` | city lights |
| `earth-clouds-2k.jpg` | clouds (grey on black, used as an opacity map) |

When all three files are present at build time, the credit line "Textures: Solar System Scope (CC BY 4.0), based on NASA Blue Marble." appears under the globe automatically. Keep it: the licence requires the credit. If a file is missing, the globe draws a simple Earth by code instead and nothing is requested from the server.

No image is loaded from another website: everything comes from your own site, which keeps the strict security policy and your visitors' privacy.

## Loading and speed
The 3D code (Three.js) and the three Earth images are not part of the first page load. They are fetched when the visitor scrolls to within about one screen of the globe, so the first page weighs about 0.9 MB less. The title, tabs and city cards are on the page from the start, so nothing jumps when the globe appears.

While the globe is on screen it is drawn on every screen refresh as long as the visitor is turning or zooming it, and at most 30 times a second when nothing moves. Off screen it does not draw and its clock stops. If a device cannot keep up (the typical frame takes longer than 40 ms while the globe is in use), the picture is drawn with fewer pixels, one step at a time, down to 0.75 of a screen pixel. If the browser takes the graphics away for a moment, the globe waits up to five seconds for them to come back before it shows the plain message.

## Touch, mouse and the two views
The globe follows the finger or the mouse closely while it is held, and a quick flick keeps it turning for a moment. Zoomed in, the same movement turns the globe less, so it stays precise. On a phone, a sideways drag turns the globe and an up or down drag scrolls the page; a tap switches on dragging in every direction, and a small note on the globe says it is on, and it switches itself off again after ten quiet seconds or with a tap outside the globe.

Switching between Living Globe and Day & Night leaves the globe where it is, so Dhaka and Helsinki stay in view. In Day & Night the globe also shows the Sun (a golden disc with a soft round glow) and the Moon (with its real phase and a faint earthshine on the dark part), each standing where it really is in the sky. The buttons "Sun" and "Moon" turn the globe to the point where that body is straight overhead. A time slider under the globe moves the clock up to 24 hours back or forward (mouse, finger, arrow keys, Page Up/Down), and "Now" brings it back to the present. The panel under the globe has a button for each city, too. Reset view shows both cities again. On a phone the buttons sit above the globe and the cities' local times are in the panel below it, so nothing is drawn over the picture.

The shaders use full (highp) precision, because some phones calculate with half precision otherwise, which makes the Earth picture blocky.

## Borders
`src/components/LivingGlobe/data/borders.ts` holds the outlines of Bangladesh and Finland (Natural Earth, public domain, 1:50m, rounded to 0.01 degree).

## Day and night
The Sun's position is calculated in `src/components/LivingGlobe/astronomy/sunPosition.ts` and checked by `npm run test:unit`. The shading uses the Earth-fixed Sun direction, so it stays correct however the globe is turned.

## Tests
`npm run test:e2e` checks that the globe loads without console errors, that the three images are served, that zoom and drag change the view, and that only your own site is contacted.

## Sun and Moon positions

Both positions are calculated in the browser from the device clock, not fetched from the internet. The Sun uses a standard low-precision solar formula (`astronomy/sunPosition.ts`); the Moon uses the truncated series from Meeus, Astronomical Algorithms, chapter 47 (`astronomy/moonPosition.ts`). `astronomy.test.ts` compares both with a 48-row PyEphem table: worst error 0.42° for the Sun, 0.41° for the Moon, 0.15 percentage points for the lit fraction. A wrong device clock gives a wrong picture. The Moon's surface picture, `public/textures/moon-1k.jpg`, is drawn for this project and is downloaded only when Day & Night is first opened.
