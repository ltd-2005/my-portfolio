**Live site: [ltd-2005.github.io/my-portfolio](https://ltd-2005.github.io/my-portfolio/)**

# Đạt, works

This is my design portfolio. It opens on a shelf of CD jewel cases rising out of the dark, one for every website I've built. The case in front opens its lid and slides its disc out, and hand-drawn notes point at the details: the catalogue number, the live-site sticker, the disc, the spine. Click the case and it spins off into the dark, and the project's page opens where it stood, with screenshots and a button to the real site.

Twelve sites sit on the shelf, in three groups. Hillside Garage, Valcourt and Blumeberg are the ones I'd show first. Saltline, Rute, Elbtonwerk, Havenlicht and Rincón 74 come next, then Halvard Studio, Hollowmere, Lampblack and Seien. The page is only the shelf. The full work list, a short about section and contact details sit in a panel that opens from the button under the shelf, or from Work, About and Contact in the top bar.

## Browsing

The shelf loops, so it never runs out. Scroll the mouse wheel, use the arrow keys, drag or swipe, or click a case to move along it, and press Enter or click the front case to open it. On a project page the arrow keys move to the next or previous site and Esc puts the case back. Each project has its own link (`#cd-3`, for example), so you can send someone straight to one.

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

All the copy and the site list are in `src/data.js`. To add a site, give it an entry there with its group, then drop three screenshots into `shots-src/` as `<slug>-1.jpg`, `<slug>-2.jpg` and `<slug>-3.jpg`. The first becomes the booklet cover and the second the disc label. Running `node scripts/shots.mjs` turns them into the WebP files the page uses.

The shelf and the cases are in `src/cds.js`, the notes that point at the front case are in `src/callouts.js`, and the project page is `src/sleeve.js`. `src/main.js` ties them together and handles scrolling, reveals, the marquee and the work list. `node scripts/shelf-shots.mjs <url> <prefix>` takes screenshots of the shelf, an opened case and the way back, which helps when checking a change.

## 3D models

The room behind the shelf uses four models from Sketchfab, all under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):

- [Wall - Photogrammetry](https://sketchfab.com/3d-models/wall-photogrammetry-16e57016b4c34c82930ec8a5b658b772) by nuFF3
- [Window](https://sketchfab.com/3d-models/window-c6527c429ad04bc08698da1fd246d46c) by adventurer
- [Wooden Table](https://sketchfab.com/3d-models/wooden-table-0dc1c7d6cbab4d74bef7c4f82abf2caf) by FlukierJupiter
- [PS1 Case - Deathtrap Dungeon (1998)](https://sketchfab.com/3d-models/ps1-case-deathtrap-dungeon-1998-81b96419863f4ac29a1713b27c600813) by Macky, used for the cases stacked on the table. Only its shape is used; the prints on it are the site's own.

The originals live in `assets-src/models/`. `node scripts/prep-models.mjs` slims them down and writes the versions the page loads to `public/models/`: textures become WebP, the wall scan goes from 119,000 triangles to about 12,000, and only the parts the room shows are kept.
