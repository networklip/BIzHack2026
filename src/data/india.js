/**
 * Coarse, illustrative outline of India (lat, lon) for the fleet map — about 70 points, good
 * enough to place the seven fleet cities in context. Not a survey-grade boundary.
 */
export const INDIA_OUTLINE = [
  [37.0, 74.6], [36.4, 76.0], [35.6, 77.8], [34.6, 78.6], [32.8, 79.5], [31.3, 79.0], [30.9, 81.0],
  [29.9, 81.6], [28.7, 84.2], [27.5, 85.8], [27.4, 88.2], [28.0, 88.8], [26.9, 89.8], [27.0, 91.6],
  [27.8, 92.2], [28.2, 95.4], [29.4, 96.1], [28.4, 97.3], [27.2, 97.2], [26.0, 95.3], [25.1, 94.6],
  [23.9, 93.4], [22.0, 92.6], [23.0, 91.9], [24.2, 91.6], [25.2, 92.0], [25.2, 90.1], [24.6, 89.0],
  [24.0, 88.7], [22.6, 88.9], [21.6, 88.0], [21.5, 87.2], [20.3, 86.7], [19.3, 84.9], [18.2, 84.0],
  [17.7, 83.3], [16.6, 82.3], [16.3, 81.2], [15.6, 80.1], [14.5, 80.2], [13.1, 80.3], [11.9, 79.8],
  [10.3, 79.9], [9.2, 79.0], [8.1, 77.5], [8.9, 76.5], [10.0, 76.2], [11.3, 75.7], [12.9, 74.8],
  [14.8, 74.1], [16.0, 73.4], [17.6, 73.1], [18.9, 72.8], [20.7, 72.9], [21.7, 72.6], [21.0, 70.9],
  [21.0, 70.0], [22.3, 68.9], [23.6, 68.4], [24.2, 68.8], [24.7, 71.1], [25.7, 70.6], [26.6, 70.2],
  [27.9, 70.6], [28.5, 72.3], [29.5, 73.4], [30.4, 74.0], [31.6, 74.6], [32.5, 74.6], [33.3, 74.0],
  [34.1, 73.9], [35.0, 74.2],
]

export const FLEET_CITIES = {
  Delhi: [28.61, 77.21],
  Mumbai: [19.08, 72.88],
  Chennai: [13.08, 80.27],
  Bangalore: [12.97, 77.59],
  Hyderabad: [17.39, 78.49],
  Pune: [18.52, 73.86],
  Kolkata: [22.57, 88.36],
}

/** Illustrative transmission corridors between fleet cities. */
export const CORRIDORS = [
  ['Delhi', 'Mumbai'], ['Delhi', 'Kolkata'], ['Delhi', 'Hyderabad'], ['Mumbai', 'Pune'], ['Pune', 'Hyderabad'],
  ['Hyderabad', 'Bangalore'], ['Bangalore', 'Chennai'], ['Hyderabad', 'Chennai'], ['Kolkata', 'Hyderabad'],
]

const LAT0 = Math.cos((22 * Math.PI) / 180)
/** Equirectangular projection centred on India, in SVG units (lon 67→98, lat 37.5→7.5). */
export function project([lat, lon]) {
  return [(lon - 67) * LAT0 * 20, (37.5 - lat) * 20]
}
export const MAP_SIZE = [(98 - 67) * LAT0 * 20, (37.5 - 7.5) * 20]
