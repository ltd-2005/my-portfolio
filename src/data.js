// All copy lives here. Placeholder values are marked PLACEHOLDER until the real ones arrive.
export const PROFILE = {
  name: 'Đạt',                       // PLACEHOLDER: full name
  title: 'Web designer & developer', // PLACEHOLDER
  heroBack: 'MY',                    // word behind the shelf (upper left)
  heroFront: 'WORKS',                // word in front of the shelf (lower right)
  town: 'Hà Nội',                    // PLACEHOLDER
  tz: 'Asia/Ho_Chi_Minh',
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
];

export const STATEMENT = 'I design and build websites that feel like _film_: reference-led, motion-rich, and _fast enough to forget they are heavy._';
export const ABOUT = 'I design and build *motion-rich websites* from a reference, a brief and a lot of measuring. Every site here started as a study of something great and ended as its own thing, _tuned until it scrolls like glass_ on a laptop and a phone.';

// screenshots set inline between the words of the panel's paragraphs, each at its own ratio
// (rw x rh is the source size; the files are 300px tall, about 2x their largest display height)
export const INLINE_SHOTS = [
  { src: 'inline/keep-it-rolling.webp', rw: 2075, rh: 1373 },
  { src: 'inline/pavilion-still-water.webp', rw: 1244, rh: 889 },
  { src: 'inline/one-light.webp', rw: 787, rh: 934 },
  { src: 'inline/vorgesprach.webp', rw: 691, rh: 677 },
  { src: 'inline/tuned-by-ear.webp', rw: 1121, rh: 952 },
  { src: 'inline/elbtonwerk-029.webp', rw: 1195, rh: 1391 },
  { src: 'inline/brick-studio.webp', rw: 1454, rh: 981 },
  { src: 'inline/bread-table.webp', rw: 866, rh: 1058 },
  { src: 'inline/stairwell.webp', rw: 766, rh: 906 },
  { src: 'inline/salt-pans.webp', rw: 693, rh: 418 },
  { src: 'inline/cranes.webp', rw: 689, rh: 924 },
  { src: 'inline/dusk-house.webp', rw: 1867, rh: 1324 },
];

export const MARQUEE = ['Websites', 'Motion', 'WebGL', 'Interfaces', 'Kinetic type', 'Smooth scroll'];
export const MARQUEE2 = ['Say hello', 'New work', 'Open for briefs', 'Hà Nội', 'Twelve sites', 'One shelf'];

export const PRINCIPLES = [
  { t: 'Study the reference until the numbers are known.', k: 'Reference' },
  { t: 'Every motion has a property, a trigger and an ease.', k: 'Motion' },
  { t: 'Smooth is built in on day one, never retrofitted.', k: 'Speed' },
];

