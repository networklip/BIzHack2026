export const REGION_FILTERS = ['All', 'Americas', 'Europe', 'Africa', 'Middle East', 'Asia-Pacific']

export const WORLD_ISLANDS = [
  [-3, 54, 9],
  [139, 36, 11],
  [121, 13, 8],
  [117, -2, 10],
  [173, -41, 8],
  [-18, 65, 7],
  [80.7, 7.2, 6],
]

export const CITY_BLUEPRINTS = [
  { id: 'new-york', name: 'New York', lat: 40.7128, lon: -74.006, region: 'Americas', baseKwh: 17.6, households: 1180, renewableBase: 24, reliabilityBase: 98.7, phase: 0.3 },
  { id: 'los-angeles', name: 'Los Angeles', lat: 34.0522, lon: -118.2437, region: 'Americas', baseKwh: 14.1, households: 980, renewableBase: 34, reliabilityBase: 98.2, phase: 0.9 },
  { id: 'mexico-city', name: 'Mexico City', lat: 19.4326, lon: -99.1332, region: 'Americas', baseKwh: 12.8, households: 910, renewableBase: 21, reliabilityBase: 96.6, phase: 1.2 },
  { id: 'sao-paulo', name: 'Sao Paulo', lat: -23.5505, lon: -46.6333, region: 'Americas', baseKwh: 15.4, households: 1110, renewableBase: 47, reliabilityBase: 97.1, phase: 1.6 },
  { id: 'buenos-aires', name: 'Buenos Aires', lat: -34.6037, lon: -58.3816, region: 'Americas', baseKwh: 10.7, households: 740, renewableBase: 28, reliabilityBase: 96.8, phase: 2.0 },
  { id: 'london', name: 'London', lat: 51.5072, lon: -0.1276, region: 'Europe', baseKwh: 13.9, households: 930, renewableBase: 31, reliabilityBase: 99.0, phase: 2.5 },
  { id: 'paris', name: 'Paris', lat: 48.8566, lon: 2.3522, region: 'Europe', baseKwh: 12.6, households: 880, renewableBase: 33, reliabilityBase: 98.9, phase: 2.9 },
  { id: 'berlin', name: 'Berlin', lat: 52.52, lon: 13.405, region: 'Europe', baseKwh: 11.8, households: 790, renewableBase: 39, reliabilityBase: 99.1, phase: 3.2 },
  { id: 'madrid', name: 'Madrid', lat: 40.4168, lon: -3.7038, region: 'Europe', baseKwh: 10.9, households: 760, renewableBase: 36, reliabilityBase: 98.5, phase: 3.6 },
  { id: 'cairo', name: 'Cairo', lat: 30.0444, lon: 31.2357, region: 'Africa', baseKwh: 11.9, households: 860, renewableBase: 18, reliabilityBase: 95.9, phase: 4.0 },
  { id: 'lagos', name: 'Lagos', lat: 6.5244, lon: 3.3792, region: 'Africa', baseKwh: 12.3, households: 920, renewableBase: 16, reliabilityBase: 94.8, phase: 4.3 },
  { id: 'nairobi', name: 'Nairobi', lat: -1.2921, lon: 36.8219, region: 'Africa', baseKwh: 8.7, households: 620, renewableBase: 41, reliabilityBase: 96.7, phase: 4.7 },
  { id: 'johannesburg', name: 'Johannesburg', lat: -26.2041, lon: 28.0473, region: 'Africa', baseKwh: 9.9, households: 690, renewableBase: 22, reliabilityBase: 95.6, phase: 5.0 },
  { id: 'dubai', name: 'Dubai', lat: 25.2048, lon: 55.2708, region: 'Middle East', baseKwh: 14.3, households: 810, renewableBase: 19, reliabilityBase: 97.9, phase: 5.4 },
  { id: 'riyadh', name: 'Riyadh', lat: 24.7136, lon: 46.6753, region: 'Middle East', baseKwh: 13.1, households: 770, renewableBase: 17, reliabilityBase: 97.1, phase: 5.8 },
  { id: 'delhi', name: 'Delhi', lat: 28.6139, lon: 77.209, region: 'Asia-Pacific', baseKwh: 15.8, households: 1090, renewableBase: 23, reliabilityBase: 96.9, phase: 6.2 },
  { id: 'mumbai', name: 'Mumbai', lat: 19.076, lon: 72.8777, region: 'Asia-Pacific', baseKwh: 18.4, households: 1220, renewableBase: 20, reliabilityBase: 97.4, phase: 6.6 },
  { id: 'singapore', name: 'Singapore', lat: 1.3521, lon: 103.8198, region: 'Asia-Pacific', baseKwh: 10.5, households: 710, renewableBase: 25, reliabilityBase: 99.2, phase: 7.0 },
  { id: 'jakarta', name: 'Jakarta', lat: -6.2088, lon: 106.8456, region: 'Asia-Pacific', baseKwh: 12.4, households: 880, renewableBase: 27, reliabilityBase: 96.4, phase: 7.3 },
  { id: 'bangkok', name: 'Bangkok', lat: 13.7563, lon: 100.5018, region: 'Asia-Pacific', baseKwh: 11.6, households: 760, renewableBase: 24, reliabilityBase: 97.2, phase: 7.7 },
  { id: 'shanghai', name: 'Shanghai', lat: 31.2304, lon: 121.4737, region: 'Asia-Pacific', baseKwh: 16.5, households: 1160, renewableBase: 29, reliabilityBase: 98.4, phase: 8.1 },
  { id: 'beijing', name: 'Beijing', lat: 39.9042, lon: 116.4074, region: 'Asia-Pacific', baseKwh: 15.1, households: 1020, renewableBase: 27, reliabilityBase: 98.2, phase: 8.4 },
  { id: 'seoul', name: 'Seoul', lat: 37.5665, lon: 126.978, region: 'Asia-Pacific', baseKwh: 13.3, households: 840, renewableBase: 30, reliabilityBase: 99.0, phase: 8.8 },
  { id: 'tokyo', name: 'Tokyo', lat: 35.6762, lon: 139.6503, region: 'Asia-Pacific', baseKwh: 17.2, households: 1190, renewableBase: 32, reliabilityBase: 99.4, phase: 9.2 },
  { id: 'sydney', name: 'Sydney', lat: -33.8688, lon: 151.2093, region: 'Asia-Pacific', baseKwh: 10.4, households: 700, renewableBase: 43, reliabilityBase: 98.8, phase: 9.6 },
]

export const POWER_CORRIDORS = [
  ['new-york', 'london'],
  ['new-york', 'los-angeles'],
  ['los-angeles', 'tokyo'],
  ['mexico-city', 'new-york'],
  ['sao-paulo', 'buenos-aires'],
  ['sao-paulo', 'lagos'],
  ['london', 'paris'],
  ['paris', 'berlin'],
  ['madrid', 'london'],
  ['cairo', 'dubai'],
  ['lagos', 'johannesburg'],
  ['nairobi', 'dubai'],
  ['dubai', 'riyadh'],
  ['dubai', 'delhi'],
  ['delhi', 'mumbai'],
  ['mumbai', 'singapore'],
  ['singapore', 'jakarta'],
  ['singapore', 'bangkok'],
  ['singapore', 'sydney'],
  ['shanghai', 'tokyo'],
  ['beijing', 'seoul'],
  ['seoul', 'tokyo'],
  ['tokyo', 'sydney'],
  ['bangkok', 'shanghai'],
]

export const WORLD_LANDMASSES = [
  {
    id: 'north-america',
    points: [
      [-168, 71], [-150, 72], [-136, 60], [-126, 52], [-123, 44], [-120, 37], [-115, 31],
      [-108, 25], [-101, 20], [-94, 18], [-88, 19], [-84, 25], [-80, 31], [-76, 38],
      [-70, 46], [-62, 53], [-58, 59], [-64, 66], [-76, 72], [-96, 78], [-122, 75], [-145, 73], [-168, 71],
    ],
  },
  {
    id: 'south-america',
    points: [
      [-81, 12], [-77, 5], [-74, -4], [-72, -12], [-69, -20], [-64, -30], [-60, -40],
      [-55, -51], [-49, -55], [-44, -50], [-40, -38], [-37, -22], [-36, -8], [-42, 2],
      [-50, 7], [-60, 9], [-69, 10], [-76, 11], [-81, 12],
    ],
  },
  {
    id: 'greenland',
    points: [
      [-52, 60], [-46, 65], [-41, 72], [-35, 78], [-27, 80], [-20, 75], [-23, 68], [-31, 62], [-40, 59], [-52, 60],
    ],
  },
  {
    id: 'europe',
    points: [
      [-10, 36], [-6, 43], [1, 49], [10, 56], [22, 61], [34, 66], [42, 64],
      [38, 56], [28, 48], [20, 44], [10, 41], [2, 39], [-6, 37], [-10, 36],
    ],
  },
  {
    id: 'africa',
    points: [
      [-18, 35], [-6, 37], [9, 36], [21, 32], [31, 26], [36, 18], [43, 10], [46, 0],
      [44, -12], [39, -23], [32, -31], [22, -34], [12, -35], [2, -30], [-6, -19],
      [-12, -4], [-16, 11], [-18, 22], [-18, 35],
    ],
  },
  {
    id: 'asia',
    points: [
      [26, 35], [36, 42], [48, 49], [62, 56], [78, 60], [94, 62], [108, 61], [122, 56],
      [137, 50], [148, 43], [154, 36], [149, 28], [140, 22], [130, 18], [120, 15],
      [112, 8], [106, 1], [100, 2], [95, 7], [91, 14], [88, 20], [82, 22], [77, 18],
      [73, 11], [77, 7], [85, 8], [93, 14], [100, 22], [104, 17], [106, 9], [111, 2],
      [118, -4], [123, -7], [120, -11], [112, -8], [105, -4], [98, 1], [90, 5], [82, 13],
      [74, 21], [68, 28], [60, 31], [50, 31], [40, 31], [31, 33], [26, 35],
    ],
  },
  {
    id: 'australia',
    points: [
      [112, -11], [118, -20], [126, -25], [135, -29], [145, -35], [151, -31], [153, -22],
      [149, -14], [140, -12], [130, -13], [121, -15], [115, -14], [112, -11],
    ],
  },
  {
    id: 'madagascar',
    points: [
      [43, -12], [48, -16], [50, -22], [48, -26], [45, -24], [43, -17], [43, -12],
    ],
  },
]

export const METRIC_CONFIG = {
  load: {
    label: 'Load',
    description: 'Beacon color tracks demand stress across the world network.',
    value: (city) => city.currentKwh,
    format: (city) => `${city.currentKwh.toFixed(1)} kWh`,
    ratio: (city, maxValue) => city.currentKwh / Math.max(1, maxValue),
  },
  carbon: {
    label: 'Carbon',
    description: 'Use carbon mode to spot the most emissions-heavy metro clusters.',
    value: (city) => city.co2,
    format: (city) => `${city.co2.toFixed(0)} kg/day`,
    ratio: (city, maxValue) => city.co2 / Math.max(1, maxValue),
  },
  resilience: {
    label: 'Stability',
    description: 'Stability mode surfaces the most resilient parts of the grid footprint.',
    value: (city) => city.reliability,
    format: (city) => `${city.reliability.toFixed(1)}%`,
    ratio: (city) => city.reliability / 100,
  },
}
