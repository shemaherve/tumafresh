// Aggregate the price snapshots once, even if the product has since been repriced.
export function salesTotals(paid, categories) {
  const byCategory = new Map(categories.map((c) => [c.id, { ...c, qty: 0, amount: 0 }]))
  const units = new Map()
  for (const transaction of paid) {
    for (const item of transaction.items) {
      units.set(item.id, (units.get(item.id) || 0) + item.qty)
      const category = byCategory.get(item.category)
      if (!category) continue
      category.qty += item.qty
      category.amount += item.qty * item.price
    }
  }
  return { sales: [...byCategory.values()], units }
}
