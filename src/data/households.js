/**
 * GridPulse canonical household dataset.
 * Single source of truth consumed across pages and reports.
 */

export const HOUSEHOLDS = [
  { id: 'HH-01', name: 'Rao Residence',      type: 'Residential', zone: 'North', city: 'Delhi',     avgKwh: 3.2,  effScore: 72, tariff: 'Standard',    solar: false, residents: 4, segment: 'Morning Spiker' },
  { id: 'HH-02', name: 'Mehta Commercial',   type: 'Commercial',  zone: 'South', city: 'Chennai',   avgKwh: 8.4,  effScore: 61, tariff: 'Commercial',  solar: false, residents: 0, segment: 'Efficient Daytime' },
  { id: 'HH-03', name: 'Vizag Steel Works',  type: 'Industrial',  zone: 'East',  city: 'Hyderabad', avgKwh: 12.4, effScore: 45, tariff: 'Industrial',  solar: false, residents: 0, segment: 'Steady Industrial' },
  { id: 'HH-04', name: 'Sharma Villa',       type: 'Residential', zone: 'West',  city: 'Mumbai',    avgKwh: 2.8,  effScore: 81, tariff: 'Green',       solar: true,  residents: 5, segment: 'Efficient Daytime' },
  { id: 'HH-05', name: 'TechPark Block A',   type: 'Commercial',  zone: 'North', city: 'Delhi',     avgKwh: 9.1,  effScore: 58, tariff: 'Commercial',  solar: false, residents: 0, segment: 'Night Heavy User' },
  { id: 'HH-06', name: 'Kumar Family',       type: 'Residential', zone: 'South', city: 'Bangalore', avgKwh: 4.1,  effScore: 55, tariff: 'Standard',    solar: false, residents: 4, segment: 'Night Heavy User' },
  { id: 'HH-07', name: 'Reddy Bungalow',     type: 'Residential', zone: 'East',  city: 'Hyderabad', avgKwh: 2.5,  effScore: 87, tariff: 'Green',       solar: true,  residents: 3, segment: 'Efficient Daytime' },
  { id: 'HH-08', name: 'Sunrise Apartments', type: 'Residential', zone: 'West',  city: 'Pune',      avgKwh: 3.8,  effScore: 63, tariff: 'Standard',    solar: false, residents: 6, segment: 'Weekend Anomaly' },
  { id: 'HH-09', name: 'City Mall',          type: 'Commercial',  zone: 'North', city: 'Delhi',     avgKwh: 11.2, effScore: 49, tariff: 'Commercial',  solar: true,  residents: 0, segment: 'Weekend Anomaly' },
  { id: 'HH-10', name: 'Prasad Household',   type: 'Residential', zone: 'South', city: 'Chennai',   avgKwh: 3.5,  effScore: 68, tariff: 'Standard',    solar: false, residents: 4, segment: 'Morning Spiker' },
  { id: 'HH-11', name: 'DataCenter Hyd',     type: 'Commercial',  zone: 'East',  city: 'Hyderabad', avgKwh: 10.8, effScore: 42, tariff: 'Commercial',  solar: false, residents: 0, segment: 'Steady Industrial' },
  { id: 'HH-12', name: 'Iyer Apartment',     type: 'Residential', zone: 'West',  city: 'Pune',      avgKwh: 2.2,  effScore: 91, tariff: 'Green',       solar: false, residents: 2, segment: 'Efficient Daytime' },
  { id: 'HH-13', name: 'Heavy Forge Ltd',    type: 'Industrial',  zone: 'North', city: 'Delhi',     avgKwh: 14.8, effScore: 34, tariff: 'Industrial',  solar: false, residents: 0, segment: 'Steady Industrial' },
  { id: 'HH-14', name: 'Patel Farm',         type: 'Residential', zone: 'South', city: 'Bangalore', avgKwh: 2.9,  effScore: 75, tariff: 'Agricultural', solar: false, residents: 5, segment: 'Morning Spiker' },
  { id: 'HH-15', name: 'AutoParts Factory',  type: 'Industrial',  zone: 'East',  city: 'Kolkata',   avgKwh: 13.1, effScore: 38, tariff: 'Industrial',  solar: false, residents: 0, segment: 'Steady Industrial' },
]

export const HOUSEHOLDS_BY_ID = Object.fromEntries(
  HOUSEHOLDS.map((h) => [h.id, h])
)

export function getHouseholdById(id) {
  return HOUSEHOLDS_BY_ID[id] || null
}

export function getHouseholdByNumber(number) {
  const id = `HH-${String(number).padStart(2, '0')}`
  return getHouseholdById(id)
}

