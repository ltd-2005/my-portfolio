# Đạt — portfolio

A dark, motion-heavy portfolio built around a floating 3D TV. Press any key (or tap the TV) and the camera dives into the screen; every website is a channel with screenshots and a link to the live site.

Live: https://ltd-2005.github.io/my-portfolio/

## Run
```
npm ci
npm run dev
```

## Where things live
- `src/data.js` — all copy and the channel list (name, year, role, url, blurb, stack, screenshots).
- `src/tv.js` — three.js scene: model, warm key light with real shadows, god rays, CRT screen texture, float-in and dive.
- `src/channels.js` — the channel UI inside the TV (power on/off, static between channels, arrow and number keys, Esc).
- `src/main.js` — Lenis + GSAP on one clock, reveals, marquee, work list, welcome cover, end-of-page exit.
- `scripts/models.mjs` — compresses `models-src/old_tv.glb` into `public/models/tv-lite.glb` (phones) and `tv-mid.glb` (laptops).
- Quality override: `?quality=0..3`.

## Credits
TV model: “Old TV” by pibanezl, CC BY 4.0, via Sketchfab.

## Channels and screenshots
- The 12 channels are in `src/data.js`, grouped by `tier` (1 featured, 2 selected, 3 more work).
- Screenshots: put `<slug>-1.jpg`, `-2.jpg`, `-3.jpg` in `shots-src/` (1 is the hero), then `node scripts/shots.mjs` writes `public/shots/`.
