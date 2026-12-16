**Live site: [ltd-2005.github.io/my-portfolio](https://ltd-2005.github.io/my-portfolio/)**

# Đạt, works

This is my design portfolio. It opens on an old 3D television that drifts up out of the dark. Click it, tap it, or press any key, and the camera pushes through the glass into the screen. Every website I've built lives in there as its own channel, with screenshots and a button that opens the real site in a new tab.

Twelve sites are on air, sorted into three shelves. Hillside Garage, Valcourt and Blumeberg are the ones I'd show first. Saltline, Rute, Elbtonwerk, Havenlicht and Rincon 74 come next, then Halvard Studio, Hollowmere, Lampblack and Seien House. If you'd rather skip the TV, the same list sits further down the page.

## Watching it

Once you're inside the screen, the arrow keys flip channels and the number keys 1 to 9 jump straight to one. Esc turns the set off and brings you back out. Each channel also has its own link (`#ch-3`, for example), so you can send someone straight to a single project.

The 3D scene picks a quality level for your device by itself. You can override it with `?quality=0` (lightest) up to `?quality=3` (full shadows and resolution).

## How it's built

Vite, three.js, GSAP with ScrollTrigger, and Lenis for the scroll, all running off one animation clock. The type is Geist and Geist Mono. There's no framework and no backend; it's plain ES modules that build to a static folder.

The TV model started at 5 MB. A script squeezes it to 130 KB for phones and 426 KB for laptops, and the page preloads the right one before any JavaScript runs. The lighting is a warm spotlight with real shadows, a cool rim light from behind, a cone of god rays and some slow dust. The picture on the screen is drawn on a canvas every frame, with scanlines, a rolling bar and static between channels.

## Running it locally

```
npm ci
npm run dev
```

`npm run build` writes the site to `dist/`. Every push to `main` builds and publishes it to the `gh-pages` branch through GitHub Actions, and pull requests get a build check before they merge.

## Finding your way around

All the copy and the channel list are in `src/data.js`. To add a site, give it an entry there with its tier, then drop three screenshots into `shots-src/` as `<slug>-1.jpg`, `<slug>-2.jpg` and `<slug>-3.jpg` (the first one is the big one). Running `node scripts/shots.mjs` turns them into the WebP files the page uses.

The 3D scene is in `src/tv.js`, the channel pages inside the TV are in `src/channels.js`, and `src/main.js` handles everything else: scrolling, reveals, the marquee and the work list. If you replace the model in `models-src/`, run `npm run models` to rebuild the compressed copies.

## Credits

The TV is "Old TV" by pibanezl, from Sketchfab, used under CC BY 4.0.
