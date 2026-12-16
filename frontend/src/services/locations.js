import locations from '../../../rwanda-locations.json' with { type: 'json' }

// Keep the existing province labels so previously saved addresses still match.
const provinceNames = {
  KIGALI: 'Kigali City',
  NORTH: 'Northern',
  SOUTH: 'Southern',
  EAST: 'Eastern',
  WEST: 'Western',
}
const provinces = locations.map((p) => ({ ...p, name: provinceNames[p.name] ?? p.name }))
export const locationFields = ['province', 'district', 'sector', 'cell', 'village']

export function locationOptions({ province, district, sector, cell }) {
  const districts = provinces.find((p) => p.name === province)?.districts ?? []
  const sectors = districts.find((d) => d.name === district)?.sectors ?? []
  const cells = sectors.find((s) => s.name === sector)?.cells ?? []
  const villages = cells.find((c) => c.name === cell)?.villages ?? []
  return {
    province: provinces.map((p) => p.name),
    district: districts.map((d) => d.name),
    sector: sectors.map((s) => s.name),
    cell: cells.map((c) => c.name),
    village: villages.map((v) => v.name),
  }
}

export function addressDefaults(saved, area = 'Kigali') {
  const district = saved?.district?.trim() ?? (area === 'Kigali' ? '' : area)
  const province = provinces.find((p) => p.districts.some((d) => d.name === district))?.name
  const values = { ...saved, province: province ?? saved?.province ?? provinceNames.KIGALI, district }
  const result = { address: saved?.address ?? '' }
  for (const key of locationFields) {
    const options = locationOptions(result)[key]
    const name = values[key]?.trim().toLowerCase()
    result[key] = options.find((option) => option.toLowerCase() === name) ?? ''
  }
  return result
}
