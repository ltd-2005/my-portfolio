import SHOT_SIZES from './shot-sizes.json';
// All copy lives here. Placeholder values are marked PLACEHOLDER until the real ones arrive.
export const PROFILE = {
  hello: 'Hi, I’m',                  // the greeting between the shelf and the introduction...
  name: 'Đạt',                       // ...ends in the name (a full stop is added), in the accent colour
  title: 'Web designer & developer', // PLACEHOLDER
  heroBack: 'MY',                    // word behind the shelf (upper left)
  heroFront: 'WORKS',                // word in front of the shelf (lower right)
  town: 'Hà Nội',                    // PLACEHOLDER
  tz: 'Asia/Ho_Chi_Minh',
  email: '',                         // the address "Say hello" and "Write to me" open; empty = they lead nowhere yet
  // the invitation under "Say hello": [link] opens the address above, *bold*, {next} is the next free number on the shelf
  invite: [
    'Got a brief, a rough sketch or only a hunch? [Write to me] and tell me how it should feel.',
    'I’m open to new work, big or small. *Nº {next} on the shelf is still empty*, and it could be yours.',
  ],
  linksTitle: 'Find me here',
  links: [
    { label: 'GitHub', href: 'https://github.com/ltd-2005' },
    { label: 'Email', href: '#contact', decoy: true },      // PLACEHOLDER decoy
    { label: 'LinkedIn', href: '#contact', decoy: true },   // PLACEHOLDER decoy
    { label: 'Instagram', href: '#contact', decoy: true },  // PLACEHOLDER decoy
  ],
};

// Each website is a CD case on the shelf. tier 1 = featured, 2 = selected, 3 = more work.
// shots: public/shots/<slug>-N.webp, captured from the live sites (scripts/shots.mjs encodes them).
export const TIERS = { 1: 'Featured', 2: 'Selected', 3: 'More work' };

export const CHANNELS = [
  { tier: 1, name: 'Hillside Garage', slug: 'hillside-garage', url: 'https://ltd-2005.github.io/hillside-garage/', place: 'Wexley, Vermont', kind: 'Auto repair', tone: '#c27a3a',
    blurb: 'A family garage on Quarry Road. A live 3D car drives in, parks on a turntable lift and sinks into the pit while the camera cranes over.',
    shots: [1, 2, 3].map((k) => `shots/hillside-garage-${k}.webp`) },
  { tier: 1, name: 'Valcourt', slug: 'valcourt', url: 'https://ltd-2005.github.io/valcourt/', place: 'Paris 16e', kind: 'Real estate', tone: '#4f79b8',
    blurb: 'A walled estate of five stone buildings and 1.2 hectares of gardens, with giant type set against the Paris sky.',
    shots: [1, 2, 3].map((k) => `shots/valcourt-${k}.webp`) },
  { tier: 1, name: 'Blumeberg', slug: 'blumeberg', url: 'https://ltd-2005.github.io/blumeberg/', place: 'Shoreditch, London', kind: 'Camera shop', tone: '#c4573f',
    blurb: 'Cameras bought, rented and repaired on Redchurch Street. A 3D Canon spins at the centre of a vortex of polaroids you can drag.',
    shots: [1, 2, 3].map((k) => `shots/blumeberg-${k}.webp`) },
  { tier: 1, name: 'Sill & Ridge', slug: 'sillnridge', url: 'https://ltd-2005.github.io/sillnridge/', place: 'Bath, Maine', kind: 'Building restoration', tone: '#2a3cf0',
    blurb: 'A restoration studio for Maine\u2019s old houses, drawn as blue wireframe buildings that turn as you scroll, from a Federal house to a light station.',
    shots: [1, 2, 3].map((k) => `shots/sillnridge-${k}.webp`) },
  { tier: 1, name: 'H\u00f8jvind', slug: 'hojvind', url: 'https://ltd-2005.github.io/hojvind/', place: 'Skarvklit, Denmark', kind: 'Kite workshop', tone: '#ff4a22',
    blurb: 'A kite workshop on Denmark\u2019s west coast. Six kites cut and sewn by hand, with a 3D kite that moves and takes itself apart as you scroll.',
    shots: [1, 2, 3].map((k) => `shots/hojvind-${k}.webp`) },
  { tier: 1, name: 'Honk', slug: 'honk', url: 'https://ltd-2005.github.io/honk/', place: 'Pondbury', kind: 'Burger drive-thru', tone: '#f0371e',
    blurb: 'A drive-thru chain run by a goose. You scroll down a road that turns from burgers to fries to fizz, fill a cup one flavour at a time, and hold a button to honk your order in.',
    shots: [1, 2, 3].map((k) => `shots/honk-${k}.webp`) },
  { tier: 1, name: 'Cordelva', slug: 'cordelva', url: 'https://ltd-2005.github.io/cordelva/', place: 'Puna Irel', kind: 'Instant coffee', tone: '#b5411d',
    blurb: 'Instant coffee frozen by mountain nights and dried by mountain sun. A 3D sachet tears open and tips its crystals into a cup as you scroll, and the forty seconds count up behind it.',
    shots: [1, 2, 3].map((k) => `shots/cordelva-${k}.webp`) },
  { tier: 1, name: 'F\u00e5lla', slug: 'falla', url: 'https://ltd-2005.github.io/falla/', place: 'Kvarnholm, Sweden', kind: 'Clothing brand', tone: '#a32a20',
    blurb: 'A Swedish clothing brand with six shops that mends what it sells for free. A 3D wool coat, a red down jacket and a ribbed beanie take turns as you scroll, and at the end a thread pulls loose and the hem opens.',
    shots: [1, 2, 3].map((k) => `shots/falla-${k}.webp`) },
  { tier: 2, name: 'Saltline', slug: 'saltline', url: 'https://ltd-2005.github.io/saltline/', place: 'West Oakland, CA', kind: 'Recording studio', tone: '#e0542a',
    blurb: 'A recording and mastering studio in a 1924 spice mill. Type any letter to play the room, and ASCII art draws the microphones.',
    shots: [1, 2, 3].map((k) => `shots/saltline-${k}.webp`) },
  { tier: 2, name: 'Rute', slug: 'rute', url: 'https://ltd-2005.github.io/rute/', place: 'Lysvik', kind: 'Furniture maker', tone: '#a0754f',
    blurb: 'Plain furniture for everyday homes, built by 26 people and repaired free for ten years. A leather sofa sits between the words in 3D.',
    shots: [1, 2, 3].map((k) => `shots/rute-${k}.webp`) },
  { tier: 2, name: 'Elbtonwerk', slug: 'elbtonwerk', url: 'https://ltd-2005.github.io/elbtonwerk/', place: 'Hamburg', kind: 'Recording studio', tone: '#dd6a4c',
    blurb: 'Five rooms in a brick warehouse in the Speicherstadt, with cut-out studio gear scattered like a collage.',
    shots: [1, 2, 3].map((k) => `shots/elbtonwerk-${k}.webp`) },
  { tier: 2, name: 'Havenlicht', slug: 'havenlicht', url: 'https://ltd-2005.github.io/havenlicht/', place: 'Rotterdam', kind: 'Film studio', tone: '#5d86b5',
    blurb: 'An independent film studio in a grain silo on the Maashaven. A cinema camera floats in front of the harbour sky.',
    shots: [1, 2, 3].map((k) => `shots/havenlicht-${k}.webp`) },
  { tier: 2, name: 'Rincón 74', slug: 'rincon-74', url: 'https://ltd-2005.github.io/rincon-74/', place: 'Poble-sec, Barcelona', kind: 'Record shop', tone: '#d9773a',
    blurb: 'Thirty thousand discs, six listening booths and a repair bench. CDs and vinyl drift through the shop in 3D.',
    shots: [1, 2, 3].map((k) => `shots/rincon-74-${k}.webp`) },
  { tier: 2, name: 'Chalamera', slug: 'chalamera', url: 'https://ltd-2005.github.io/chalamera/index.html', place: 'Engadin, Switzerland', kind: 'Mountain hotel', tone: '#c8452c',
    blurb: 'A 34-room hotel in a restored 1904 post house at 1,780 m. It opens with a stove-lit welcome and a gallery of the house, and a contour map draws the route up from Z\u00fcrich.',
    shots: [1, 2, 3].map((k) => `shots/chalamera-${k}.webp`) },
  { tier: 3, name: '\u00cele S\u00e9r\u00e8ne', slug: 'ile-serene', url: 'https://ltd-2005.github.io/ile-serene/', place: 'Seychelles', kind: 'Island eco-resort', tone: '#3f4f26',
    blurb: 'Fourteen villas on a protected granite island, and your stay pays for the reef and the turtles. You walk through six habitats and can follow the field team.',
    shots: [1, 2, 3].map((k) => `shots/ile-serene-${k}.webp`) },
  { tier: 3, name: 'Halvard Studio', slug: 'halvard-studio', url: 'https://ltd-2005.github.io/halvard-studio/', place: 'Copenhagen', kind: 'Architecture', tone: '#b99872',
    blurb: 'Architecture and interiors drawn by hand. Move across the house and the drawing shows through under a lens.',
    shots: [1, 2, 3].map((k) => `shots/halvard-studio-${k}.webp`) },
  { tier: 3, name: 'Hollowmere', slug: 'hollowmere', url: 'https://hollowmere-eight.vercel.app/', place: 'Ashcombe', kind: 'Woodland garden', tone: '#8aa05a',
    blurb: 'Forty acres of woodland and meadow that change every month. An illustrated map plots your route from the gate.',
    shots: [1, 2, 3].map((k) => `shots/hollowmere-${k}.webp`) },
  { tier: 3, name: 'Lampblack', slug: 'lampblack', url: 'https://ltd-2005.github.io/lampblack/', place: 'Bristol', kind: 'Newsroom', tone: '#e3c34a',
    blurb: 'An investigative newsroom. Move your light across the page to read what they blacked out.',
    shots: [1, 2, 3].map((k) => `shots/lampblack-${k}.webp`) },
  { tier: 3, name: 'Seien', slug: 'seien-house', url: 'https://ltd-2005.github.io/seien-house/', place: 'Kurotani Bay', kind: 'Teahouse', tone: '#5f8a6c',
    blurb: 'Three quiet courtyard teahouses for flannel-drip coffee, stone-milled tea and seasonal wagashi.',
    shots: [1, 2, 3].map((k) => `shots/seien-house-${k}.webp`) },
  { tier: 3, name: 'Saintebrume', slug: 'saintebrume', url: 'https://ltd-2005.github.io/saintebrume/', place: 'Opal Coast, France', kind: 'National park', tone: '#4c7a7c',
    blurb: 'A national park of chalk cliffs, dunes, salt marsh and seal banks, told as a report in six chapters. Photos sit in arches, leaves and pebbles, big survey figures count up beside them, and the page ends on a sunset over the bay.',
    shots: [1, 2, 3].map((k) => `shots/saintebrume-${k}.webp`) },
];

export const STATEMENT = 'I design and build websites that move like _film_. Each one starts from a reference I study closely, and I keep tuning until _it is smooth enough that you forget how heavy it is._';
export const ABOUT = 'I design and build *websites with a lot of motion*. I start from a reference and a brief, measure more than feels reasonable, and keep going until the page _scrolls smoothly on a laptop and on a phone_. Every site here began as a study of one I admired and ended up its own thing.';

// pill-shaped screenshots of the showcase sites, set inline between the words of the statement and
// About paragraphs (none in How I work, all landscape: Đạt, 2026-12-17 and 2026-12-19). Each one
// is exactly as tall as a capital letter and sharpens from pixels when it scrolls in.
const INLINE_FROM = ['hillside-garage-2', 'valcourt-1', 'blumeberg-3', 'saltline-1', 'rute-2', 'elbtonwerk-1', 'havenlicht-2', 'lampblack-1'];
export const INLINE_SHOTS = INLINE_FROM.map((n) => {
  const [rw, rh] = SHOT_SIZES[`shots/${n}.webp`];
  return { src: `shots/${n}-sm.webp`, rw, rh };
});

// the gallery: one best frame from each Featured site (shown first, and bigger) and then from five
// Selected sites. [slug, shot number]. Frames are shown whole, never cropped.
export const GALLERY = [['hillside-garage', 1], ['valcourt', 1], ['blumeberg', 2], ['sillnridge', 1], ['hojvind', 1], ['honk', 1], ['cordelva', 1], ['falla', 1], ['saltline', 1], ['rute', 1], ['elbtonwerk', 1], ['havenlicht', 1], ['rincon-74', 1]];

export const MARQUEE = ['Websites', 'Motion', 'WebGL', 'Interfaces', 'Kinetic type', 'Smooth scroll'];
export const MARQUEE2 = ['Send a message', 'Something in mind?', 'Contact me'];

export const PRINCIPLES = [
  { t: 'Study the reference until you know its numbers.', k: 'Reference' },
  { t: 'Every motion has a property, a trigger and an ease.', k: 'Motion' },
  { t: 'Build smoothness in from day one.', k: 'Speed' },
];

