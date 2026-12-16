export const customers = [
  'Alice Uwase',
  'Eric Mugabo',
  'Chantal Ineza',
  'Yves Bahati',
  'Aline Mukamana',
  'Emmanuel Nkurunziza',
  'Patrick Manzi',
  'Ange Uwera',
  'David Rukundo',
  'Olive Akimana',
].map((name, i) => ({
  id: 'CU-' + (i + 1),
  name,
  email: (i ? name.split(' ')[0].toLowerCase() : 'customer') + '@tumafresh.test',
  phone: '07880000' + (10 + i),
  addresses: [
    {
      id: 'home',
      province: 'Kigali City',
      district: ['Gasabo', 'Kicukiro', 'Nyarugenge'][i % 3],
      sector: ['Remera', 'Kagarama', 'Kigali'][i % 3],
      address: ['KG 17 Ave, 42', 'KK 21 St, 8', 'KN 12 St, 14'][i % 3],
    },
  ],
}))
export const roles = [
  {
    id: 'manager',
    name: 'Administrator',
    permissions: ['Commerce', 'Inventory', 'Finance', 'Administration'],
  },
  { id: 'clerk', name: 'Store clerk', permissions: ['Commerce', 'Inventory'] },
]
export const users = [
  { id: 'AD-1', name: 'Diane Kayitesi', email: 'admin@tumafresh.test', role: 'manager' },
  { id: 'AD-2', name: 'Theo Habimana', email: 'store@tumafresh.test', role: 'clerk' },
]
export const testimonials = [
  [
    'Alice Uwase',
    'Remera',
    'The tomatoes were firm and the avocados ripened just in time for the weekend.',
  ],
  [
    'Eric Mugabo',
    'Kicukiro',
    'I order vegetables and eggs before work and pick them up on my way home.',
  ],
  ['Chantal Ineza', 'Kiyovu', 'I can check the price per kilo and track my whole order in one place.'],
]
