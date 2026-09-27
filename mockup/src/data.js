// Static content + seed data for the Pawket mockup.

import { SAMPLE_RECEIPTS } from './sampleReceipts.js'

export const icon = (name) => `/assets/icons/${name}.webp`
// Portrait of a pup for cards, avatars and lists: its sticker, or its animated sitting pose.
export const dogImg = (id, style = 'sticker') =>
  style === 'sticker' ? `/assets/stickers/${id}.webp` : `/assets/pups/${id}/sit.webp`

export const DOGS = [
  {
    id: 'samoyed',
    name: 'Mochi',
    breed: 'Samoyed',
    rarity: 'Common',
    width: 118,
    likes: 'Belly rubs, snow days, fresh laundry',
    lines: [
      'Every cloud has a fluffy lining… and a budget!',
      'I rolled in the flowers. Worth it.',
      'You logged today? Best human ever.',
    ],
  },
  {
    id: 'pug',
    name: 'Bean',
    breed: 'Pug',
    rarity: 'Common',
    width: 112,
    likes: 'Tidy notebooks, snack math, naps',
    lines: [
      'I wrote down what you spent. Neatly! Mostly.',
      'Receipts are just treasure maps, really.',
      'Snack budget: 40% remaining. I checked.',
    ],
  },
  {
    id: 'shiba',
    name: 'Biscuit',
    breed: 'Shiba Inu',
    rarity: 'Uncommon',
    width: 116,
    likes: 'Saving treats for later, sunny spots',
    lines: [
      'I saved a treat for later. Very proud of myself.',
      'Much budget. Very wow.',
      'Sunbathing is free. Highly recommend.',
    ],
  },
  {
    id: 'corgi',
    name: 'Waffles',
    breed: 'Corgi',
    rarity: 'Uncommon',
    width: 120,
    likes: 'Coin pouches, zoomies, being admired',
    lines: [
      'Found a coin pouch! Is it yours? …Can I keep it?',
      'Short legs, long-term savings.',
      'Zoomies are my cardio. And my budget is my strength.',
    ],
  },
  {
    id: 'pomeranian',
    name: 'Pudding',
    breed: 'Pomeranian',
    rarity: 'Rare',
    width: 108,
    likes: 'Bows, compliments, tiny treats',
    lines: [
      'Tiny spends add up to big fluff!',
      'Do you like my bow? It was on sale.',
      'I am 90% fluff and 10% financial wisdom.',
    ],
  },
  {
    id: 'dachshund',
    name: 'Noodle',
    breed: 'Dachshund',
    rarity: 'Rare',
    width: 136,
    likes: 'Long walks, berets, burrowing',
    lines: [
      'Long walks are free. Just saying.',
      'I stretch my budget like I stretch my body.',
      'Bonjour! Have you logged your croissant?',
    ],
  },
  {
    id: 'husky',
    name: 'Sesame',
    breed: 'Alaskan Husky',
    rarity: 'Rare',
    width: 124,
    likes: 'Snow days, zoomies, howling along to music',
    lines: [
      'AWOOO! That means “nice budgeting” in husky.',
      'I pull sleds. You pull your weight. Teamwork!',
      'Cold nose, warm heart, full savings jar.',
    ],
  },
]

// Undiscovered pups shown as silhouettes in the Dog-ex.
export const LOCKED_DOGS = ['Golden', 'Frenchie', 'Beagle', 'Poodle', 'Bernese']

export const EXPENSE_CATS = [
  { id: 'food', label: 'Food', tint: 'butter' },
  { id: 'groceries', label: 'Groceries', tint: 'mint' },
  { id: 'shopping', label: 'Shopping', tint: 'pink' },
  { id: 'transport', label: 'Transport', tint: 'blue' },
  { id: 'coffee', label: 'Coffee', tint: 'peach' },
  { id: 'fruit', label: 'Snacks', tint: 'pink' },
  { id: 'household', label: 'Household', tint: 'cream' },
  { id: 'games', label: 'Fun', tint: 'mint' },
  { id: 'phone', label: 'Phone', tint: 'blue' },
  { id: 'clothing', label: 'Clothing', tint: 'pink' },
  { id: 'beauty', label: 'Beauty', tint: 'peach' },
  { id: 'health', label: 'Health', tint: 'mint' },
  { id: 'housing', label: 'Housing', tint: 'butter' },
  { id: 'pets', label: 'Pets', tint: 'peach' },
  { id: 'gifts', label: 'Gifts', tint: 'pink' },
  { id: 'travel', label: 'Travel', tint: 'blue' },
]

export const INCOME_CATS = [
  { id: 'salary', label: 'Salary', tint: 'peach' },
  { id: 'bonus', label: 'Bonus', tint: 'butter' },
  { id: 'freelance', label: 'Side Gig', tint: 'blue' },
  { id: 'investment', label: 'Investing', tint: 'mint' },
  { id: 'giftmoney', label: 'Gift Money', tint: 'pink' },
  { id: 'refund', label: 'Refund', tint: 'mint' },
  { id: 'rent', label: 'Rental', tint: 'blue' },
  { id: 'savings', label: 'Interest', tint: 'peach' },
  { id: 'other', label: 'Other', tint: 'cream' },
]

export const ALL_CATS = Object.fromEntries(
  [...EXPENSE_CATS, ...INCOME_CATS].map((c) => [c.id, c]),
)

export const ACCOUNTS = [
  { id: 'cash', label: 'Cash', icon: 'salary', start: 180 },
  { id: 'debit', label: 'Debit Card', icon: 'phone', start: 2400 },
  { id: 'credit', label: 'Credit Card', icon: 'shopping', start: 0 },
  { id: 'venmo', label: 'Venmo', icon: 'freelance', start: 95 },
]

// Chart palette — validated for CVD separation in this order (see dataviz skill).
export const CHART_COLORS = ['#D9657F', '#5B9BD5', '#E0A526', '#9C7BD1', '#4FA877']
export const CHART_OTHER = '#B7B0A3'

const d = (daysAgo, h = 12) => {
  const t = new Date()
  t.setHours(h, 0, 0, 0)
  t.setDate(t.getDate() - daysAgo)
  return t.toISOString()
}

let seq = 0
const tx = (daysAgo, type, cat, amount, note, account = 'debit', hour) => ({
  id: `seed-${seq++}`,
  type,
  cat,
  amount,
  note,
  account,
  date: d(daysAgo, hour),
})

export function seedTransactions() {
  seq = 0
  return withSampleReceipts([
    tx(0, 'expense', 'coffee', 5.25, 'Oat latte', 'credit', 9),
    tx(0, 'expense', 'food', 14.8, 'Ramen lunch', 'credit', 13),
    tx(1, 'expense', 'groceries', 62.4, 'Weekly groceries'),
    tx(1, 'expense', 'transport', 2.9, 'Bus'),
    tx(2, 'expense', 'food', 23.5, 'Tacos with Sam', 'credit'),
    tx(2, 'expense', 'games', 12.99, 'Movie ticket', 'credit'),
    tx(3, 'expense', 'pets', 34.0, 'Dog treats'),
    tx(4, 'expense', 'coffee', 4.75, 'Cold brew', 'cash'),
    tx(4, 'expense', 'shopping', 48.0, 'New sneakers', 'credit'),
    tx(5, 'expense', 'phone', 35.0, 'Phone bill'),
    tx(6, 'expense', 'food', 18.2, 'Pho'),
    tx(7, 'income', 'salary', 3200, 'Paycheck'),
    tx(7, 'expense', 'housing', 1250, 'Rent'),
    tx(8, 'expense', 'health', 22.0, 'Pharmacy'),
    tx(9, 'expense', 'groceries', 41.3, 'Trader Joe’s'),
    tx(10, 'income', 'freelance', 240, 'Logo design gig', 'venmo'),
    tx(11, 'expense', 'beauty', 26.0, 'Haircut', 'cash'),
    tx(12, 'expense', 'travel', 89.0, 'Train tickets', 'credit'),
    tx(14, 'expense', 'food', 31.6, 'Brunch'),
    tx(16, 'expense', 'household', 17.45, 'Paper towels & soap'),
    tx(18, 'expense', 'gifts', 40.0, 'Mom’s birthday flowers', 'credit'),
    tx(19, 'expense', 'transport', 12.5, 'Rideshare'),
    tx(20, 'expense', 'clothing', 59.99, 'Cozy sweater', 'credit'),
    // earlier months, for the Bills table
    tx(35, 'income', 'salary', 3200, 'Paycheck'),
    tx(36, 'expense', 'housing', 1250, 'Rent'),
    tx(40, 'expense', 'groceries', 212.3, 'Groceries (month)'),
    tx(44, 'expense', 'food', 186.4, 'Eating out (month)'),
    tx(50, 'expense', 'travel', 320, 'Weekend trip'),
    tx(66, 'income', 'salary', 3200, 'Paycheck'),
    tx(67, 'expense', 'housing', 1250, 'Rent'),
    tx(70, 'expense', 'groceries', 198.1, 'Groceries (month)'),
    tx(75, 'expense', 'food', 150.25, 'Eating out (month)'),
    tx(78, 'income', 'bonus', 500, 'Summer bonus'),
  ])
}

// A few seed entries come with a demo receipt photo.
const withSampleReceipts = (list) =>
  list.map((t) => (SAMPLE_RECEIPTS[t.note] ? { ...t, receipt: SAMPLE_RECEIPTS[t.note] } : t))

// The two pups already in the yard today (from today's coffee + food entries).
// x is a fraction of the (scrollable) yard width, y a fraction of its height.
export function seedVisitors() {
  return [
    { dogId: 'samoyed', cat: 'coffee', x: 0.36, y: 0.72 },
    { dogId: 'pug', cat: 'food', x: 0.52, y: 0.8 },
  ]
}

export const TIPS = [
  'Log a coffee before you sip it — pups love a punctual human.',
  'Three different categories today = three different pups!',
  'Pull down on the yard to see today’s receipt.',
  'Feed visiting pups kibble to earn extra Biscuits.',
]
