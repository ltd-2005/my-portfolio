**Live site: [ltd-2005.github.io/my-portfolio](https://ltd-2005.github.io/my-portfolio/)**

# Đạt, works

This is my design portfolio. It is one page. It opens on a shelf of CD jewel cases rising out of the dark, one for every website I've built. The case in front opens its lid and slides its disc out, and hand-drawn notes point at the details: the catalogue number, the live-site sticker, the disc, the spine. Click the case and it spins off into the dark, and the project's page opens where it stood, with screenshots and a button to the real site.

Twenty sites sit on the shelf, in three groups. Hillside Garage, Valcourt, Blumeberg, Sill & Ridge, Højvind, Honk, Cordelva and Fålla are the ones I'd show first. Saltline, Rute, Elbtonwerk, Havenlicht, Rincón 74 and Chalamera come next, then Île Sérène, Halvard Studio, Hollowmere, Lampblack, Seien and Saintebrume. Below the shelf come a short about, the full work list, how I work and contact details. Shelf, About and Contact in the top bar scroll to each part.

Run the mouse over a headline and the letter under it flickers through a few wrong characters before it settles. Links get a marker stroke that runs over them from right to left.

## Browsing

The shelf loops, so it never runs out. Use the arrow keys, the Prev and Next buttons, drag or swipe sideways, or click a case to move along it (the wheel scrolls the page), and press Enter or click the front case to open it. On a project page the arrow keys move to the next or previous site and Esc puts the case back. Each project has its own link (`#cd-3`, for example), so you can send someone straight to one.

The 3D scene picks a quality level for your device. You can override it with `?quality=0` (lightest) up to `?quality=3` (sharpest shadows and full resolution).

## How it's built

Vite, three.js, GSAP with ScrollTrigger, and Lenis for the scroll, all running off one animation clock. The type is Instrument Serif for the big words and Instrument Sans for everything else (add `?font=2` for Geist, or `?font=3` for Bricolage Grotesque with Inter Tight). There's no framework and no backend; it's plain ES modules that build to a static folder.

Nothing on the shelf is a downloaded model. Each case is built in code from its real parts: a black tray, a disc on a hub, a clear lid on a hinge with tabs holding the booklet, and a spine card. The booklet cover, disc label and spine are drawn on canvases from each site's own screenshots when the page loads. The lid is two layers, a faint tint and a reflection pass, so it reads as plastic without washing out the print. A warm spotlight with real shadows, a cool rim light and a cone of dusty light do the rest.

## Running it locally

```
npm ci
npm run dev
```

`npm run build` writes the site to `dist/`. Every push to `main` builds and publishes it to the `gh-pages` branch through GitHub Actions, and pull requests get a build check before they merge.

## Finding your way around

All the copy and the site list are in `src/data.js`. The contact invitation is there too (`PROFILE.invite`), and so is `PROFILE.email`, the address "Say hello" and "Write to me" open. To add a site, give it an entry there with its group, then drop three screenshots into `shots-src/` as `<slug>-1.jpg`, `<slug>-2.jpg` and `<slug>-3.jpg`. The first becomes the booklet cover and the second the disc label. Running `node scripts/shots.mjs` turns them into the WebP files the page uses.

The shelf and the cases are in `src/cds.js` and the project page is `src/sleeve.js`. `src/main.js` ties them together and handles scrolling, reveals, the marquee and the work list. `node scripts/shelf-shots.mjs <url> <prefix>` takes screenshots of the shelf, an opened case and the way back, which helps when checking a change.

