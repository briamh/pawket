// Things you can own: pup outfits and yard backdrops.

export const ITEMS = [
  { id: 'sunglasses', label: 'Cool Shades', slot: 'eyes', price: 0 },
  { id: 'partyhat', label: 'Party Hat', slot: 'head', price: 0 },
  { id: 'beanie', label: 'Pom Beanie', slot: 'head', price: 0 },
  { id: 'flowercrown', label: 'Flower Crown', slot: 'head', price: 0 },
  { id: 'bowtie', label: 'Polka Bow Tie', slot: 'neck', price: 0 },
  { id: 'scarf', label: 'Cozy Scarf', slot: 'neck', price: 0 },
  { id: 'wizardhat', label: 'Wizard Hat', slot: 'head', price: 250 },
  { id: 'crown', label: 'Royal Crown', slot: 'head', price: 400 },
]

export const SLOTS = [
  { id: 'all', label: 'All' },
  { id: 'head', label: 'Hats' },
  { id: 'eyes', label: 'Glasses' },
  { id: 'neck', label: 'Neck' },
]

export const itemImg = (id, style) => `/assets/items/${style}/${id}.webp`

// Sky colors sampled from each painting so the animated sky blends into it.
export const BACKDROPS = [
  {
    id: 'garden',
    name: 'Backyard Garden',
    blurb: 'Dog house, lily pond and a tree swing.',
    file: 'garden_wide',
    price: 0,
    sky: ['#a7d7fd', '#bfe4fe', '#d9ecf6', '#edf1e7'],
    weather: null,
  },
  {
    id: 'beach',
    name: 'Sunny Beach',
    blurb: 'Tide pools, a beach hut and a hammock.',
    file: 'beach',
    price: 150,
    sky: ['#81c0fd', '#9fd3fd', '#bde8f9', '#d7f1fa'],
    weather: null,
  },
  {
    id: 'sakura',
    name: 'Cherry Blossom Park',
    blurb: 'Red bridge, lanterns and drifting petals.',
    file: 'sakura',
    price: 300,
    sky: ['#abd7ff', '#c1e3ff', '#deeaf4', '#eeefe7'],
    weather: 'petals',
  },
  {
    id: 'snow',
    name: 'Snowy Park',
    blurb: 'Frozen pond, a snowman and twinkly pine.',
    file: 'snow',
    price: 450,
    sky: ['#a8d6fd', '#bde1fe', '#d1ecfc', '#deebf9'],
    weather: 'snow',
  },
]

export const backdropById = (id) => BACKDROPS.find((b) => b.id === id) ?? BACKDROPS[0]
