function dayOffset(offset = 0) {
  return new Date(Date.now() + offset * 86400000 + 7200000).toISOString().slice(0, 10)
}

const image = (name) => `/images/${name}.webp`

export const seedCategories = [
  ['vegetables', 'Vegetables', 'Fresh vegetables', '#eef6df'],
  ['fruit', 'Fruits', 'Fresh fruits', '#fff4d7'],
  ['meat', 'Meat & Poultry', 'Meat & poultry', '#ffebe6'],
  ['fish', 'Fish & Seafood', 'Fish & seafood', '#e8f4fa'],
  ['dairy', 'Dairy & Eggs', 'Dairy & eggs', '#fff4df'],
  ['grains', 'Grains & Cereals', 'Grains & cereals', '#f6eee1'],
  ['herbs', 'Herbs & Spices', 'Herbs & spices', '#f9eddf'],
  ['organic', 'Organic', 'Organic products', '#e9f6e6'],
].map(([id, name, title, color]) => ({ id, name, title, color, image: image(id) }))

export const seedSuppliers = [
  ['Virunga Growers', 'Musanze', 'Northern', 'Musanze'],
  ['Akagera Orchards', 'Kayonza', 'Eastern', 'Kayonza'],
  ['Nyagatare Livestock', 'Nyagatare', 'Eastern', 'Nyagatare'],
  ['Kivu Fisheries', 'Rubavu', 'Western', 'Rubavu'],
  ['Inyange Dairy', 'Masaka', 'Kigali City', 'Kicukiro'],
  ['Coopérative Twibumbire', 'Huye', 'Southern', 'Huye'],
  ['Kigali Spice Traders', 'Nyarugenge', 'Kigali City', 'Nyarugenge'],
  ['Green Hills Organics', 'Rulindo', 'Northern', 'Rulindo'],
].map(([name, location, province, district], i) => ({
  id: 'SUP-' + (i + 1),
  name,
  location,
  province,
  district,
  phone: '07881234' + (20 + i),
}))

const storage = [
  'Keep cool and dry. Wash just before use.',
  'Keep at room temperature until ripe, then refrigerate.',
  'Keep refrigerated in a sealed container or freeze.',
  'Keep chilled and use promptly or freeze.',
  'Keep refrigerated and check the use-by date.',
  'Store in an airtight container in a cool, dry pantry.',
  'Store in a cool, dry place away from direct sunlight.',
  'Store in a cool, dry place away from sunlight.',
]

const items = [
  ['Vine Tomatoes', 0, 'kg', 1200, 'Rwamagana', 'Juicy, vine-ripened tomatoes with firm flesh for salads and sauces.', 1500],
  ['Hass Avocados', 1, 'piece', 700, 'Huye', 'Rich, creamy flesh with a naturally buttery texture.'],
  ['Sweet Bananas', 1, 'bunch', 1800, 'Kibungo', 'A generous hand of sweet dessert bananas, locally known as kamaramasenge.', 2200],
  ['Fresh Carrots', 0, 'kg', 1000, 'Musanze', 'Crisp highland carrots with a naturally sweet crunch.'],
  ['Green Leaf Lettuce', 0, 'head', 800, 'Rubavu', 'Tender ruffled leaves for crisp salads and sandwiches.'],
  ['Red Onions', 0, 'kg', 1350, 'Rwamagana', 'Firm purple onions with a sharp, aromatic flavour.', 1600],
  ['Irish Potatoes', 0, 'kg', 850, 'Musanze', 'Highland potatoes with a fluffy centre, ideal for boiling or roasting.'],
  ['Broccoli', 0, 'head', 1500, 'Nyabihu', 'Tightly packed green florets on crunchy stalks.'],
  ['Ripe Mangoes', 1, 'kg', 2400, 'Kayonza', 'Golden, fragrant fruit with a sweet, juicy centre.', 2800],
  ['Sugarloaf Pineapple', 1, 'piece', 2000, 'Ngoma', 'Sweet and tangy pineapple with tender flesh.'],
  ['Sweet Oranges', 1, 'kg', 2100, 'Rusizi', 'Juice-filled oranges with a gently tart finish.'],
  ['Passion Fruit', 1, 'kg', 3200, 'Gakenke', 'Purple passion fruits filled with tangy golden pulp.', 3800],
  ['Organic Spinach', 7, 'bunch', 600, 'Rulindo', 'Young green leaves grown on a small hillside farm.'],
  ['Green Peppers', 0, 'kg', 1700, 'Bugesera', 'Bright green peppers with thick, crunchy walls.'],
  ['Green Cabbage', 0, 'head', 900, 'Rubavu', 'Compact heads with pale, crisp inner leaves.'],
  ['Cucumbers', 0, 'kg', 1100, 'Kicukiro', 'Cool, crisp cucumbers with dark green skin.'],
  ['Beef Steak', 2, 'kg', 6800, 'Nyagatare', 'Tender boneless beef, trimmed and packed fresh.', 7500],
  ['Chicken Breast', 2, 'kg', 6100, 'Bugesera', 'Skinless, boneless chicken breast fillets.'],
  ['Lake Kivu Tilapia', 3, 'kg', 5500, 'Rubavu', 'Whole freshwater tilapia sourced from Lake Kivu.'],
  ['Salmon Fillet', 3, '500 g pack', 14500, 'Norway', 'Imported salmon portions with a firm texture.'],
  ['Fresh Whole Milk', 4, 'litre', 1200, 'Nyagatare', 'Pasteurised whole milk from Rwandan dairy farms.'],
  ['Farm Eggs', 4, '6-pack', 1200, 'Rwamagana', 'Six brown farm eggs in a protective carton.', 1400],
  ['Plain Yoghurt', 4, '500 ml', 1600, 'Nyanza', 'Smooth, unsweetened yoghurt made from whole milk.'],
  ['Long Grain Rice', 5, 'kg', 1900, 'Bugarama', 'Long, slender grains from the Bugarama valley.'],
  ['Red Beans', 5, 'kg', 1500, 'Huye', 'Dried red beans, sorted and ready for soaking.'],
  ['Yellow Maize', 5, 'kg', 1000, 'Kirehe', 'Dried golden maize kernels for grinding or simmering.'],
  ['Fresh Ginger', 6, '250 g', 800, 'Rulindo', 'Aromatic ginger root with a warm, peppery bite.'],
  ['Garlic Bulbs', 6, '250 g', 1300, 'Musanze', 'Firm white bulbs with fragrant cloves.'],
  ['Fresh Coriander', 6, 'bunch', 400, 'Kigali', 'Tender green leaves and stems with a citrus aroma.'],
  ['Red Chillies', 6, '100 g', 650, 'Bugesera', 'Slender red chillies with a bright, fiery taste.'],
  ['Organic Honey', 7, '500 g jar', 4800, 'Nyungwe', 'Wildflower honey from forest-edge apiaries.', 5300],
  ['Watermelon', 1, 'piece', 3500, 'Bugesera', 'Deep red, juicy flesh inside a firm striped rind.'],
]

export const seedProducts = items.map(([name, c, unit, price, origin, description, previous], i) => ({
  id: String(i + 1),
  sku: 'TF-' + (1001 + i),
  name,
  categoryId: seedCategories[c].id,
  supplierId: seedSuppliers[c].id,
  unit,
  price,
  previous: previous ?? null,
  origin,
  description,
  storage: storage[c],
  images: [image(i + 1), image('detail-' + (i + 1))],
  cost: Math.round(price * 0.72),
  minimum: 8,
  active: true,
  rating: [4.9, 4.8, 4.7, 4.9, 4.6][i % 5],
  popularity: [195, 190, 185, 182, 172][i] ?? (i * 29) % 170,
  seasonal: [8, 9, 10, 11, 31].includes(i),
}))

export const seedBatches = [
  ...seedProducts.map((p, i) => ({
    id: 'LOT-' + (700 + i),
    productId: p.id,
    qty: i === 19 ? 0 : i % 7 === 5 ? 4 : 32 + ((i * 17) % 52),
    received: dayOffset(-2),
    expires: dayOffset([16, 17, 18, 20, 28].includes(i) ? 2 : 10 + i),
  })),
  { id: 'LOT-605', productId: '1', qty: 3, received: dayOffset(-8), expires: dayOffset(-1) },
]

export async function seedCatalogIfEmpty(prisma) {
  const count = await prisma.product.count()
  if (count > 0) return

  await prisma.category.createMany({ data: seedCategories, skipDuplicates: true })
  await prisma.supplier.createMany({ data: seedSuppliers, skipDuplicates: true })

  const baseTime = Date.now() - seedProducts.length * 1000
  await prisma.product.createMany({
    data: seedProducts.map((p, i) => ({
      ...p,
      createdAt: new Date(baseTime + (seedProducts.length - i) * 1000),
    })),
    skipDuplicates: true,
  })
  await prisma.batch.createMany({ data: seedBatches, skipDuplicates: true })
  await prisma.stockMovement.createMany({
    data: seedBatches
      .filter((b) => b.qty > 0)
      .map((b) => ({
        id: 'IN-' + b.id,
        productId: b.productId,
        batch: b.id,
        qty: b.qty,
        date: b.received,
        reason: 'Received',
      })),
    skipDuplicates: true,
  })
}
