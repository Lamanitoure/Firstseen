// Geographic centroids [longitude, latitude] used solely for SVG map projection of ISO 3166-1 codes.
// Country validation and naming rely exclusively on Intl.DisplayNames, never this table.
const CENTROIDS: Record<string, [number, number]> = {
  AF: [67.7, 33.9],
  AL: [20.1, 41.1],
  DZ: [1.6, 28.0],
  AO: [17.8, -11.2],
  AR: [-63.6, -38.4],
  AU: [133.7, -25.2],
  AT: [14.5, 47.5],
  BD: [90.3, 23.6],
  BE: [4.4, 50.5],
  BJ: [2.3, 9.3],
  BO: [-63.5, -16.2],
  BR: [-51.9, -14.2],
  BF: [-1.5, 12.2],
  CM: [12.3, 7.3],
  CA: [-106.3, 56.1],
  CL: [-71.5, -35.6],
  CN: [104.1, 35.8],
  CO: [-74.2, 4.5],
  CD: [21.7, -4.0],
  CG: [15.8, -0.2],
  CI: [-5.5, 7.5],
  HR: [15.2, 45.1],
  CU: [-77.7, 21.5],
  CZ: [15.4, 49.8],
  DK: [9.5, 56.2],
  DO: [-70.1, 18.7],
  EC: [-78.1, -1.8],
  EG: [30.8, 26.8],
  ET: [40.4, 9.1],
  FI: [25.7, 61.9],
  FR: [2.2, 46.2],
  GA: [11.6, -0.8],
  DE: [10.4, 51.1],
  GH: [-1.0, 7.9],
  GR: [21.8, 39.0],
  GN: [-9.6, 9.9],
  HT: [-72.2, 18.9],
  HU: [19.5, 47.1],
  IN: [78.9, 20.5],
  ID: [113.9, -0.7],
  IE: [-8.2, 53.4],
  IL: [34.8, 31.0],
  IT: [12.5, 41.8],
  JM: [-77.2, 18.1],
  JP: [138.2, 36.2],
  KE: [37.9, -0.0],
  KR: [127.7, 35.9],
  LB: [35.8, 33.8],
  MG: [46.8, -18.7],
  MY: [101.9, 4.2],
  ML: [-3.9, 17.5],
  MX: [-102.5, 23.6],
  MA: [-7.0, 31.7],
  MZ: [35.5, -18.6],
  NL: [5.2, 52.1],
  NZ: [174.8, -40.9],
  NE: [8.0, 17.6],
  NG: [8.6, 9.0],
  NO: [8.4, 60.4],
  PK: [69.3, 30.3],
  PE: [-75.0, -9.1],
  PH: [121.7, 12.8],
  PL: [19.1, 51.9],
  PT: [-8.2, 39.3],
  PR: [-66.5, 18.2],
  RO: [24.9, 45.9],
  RU: [105.3, 61.5],
  RW: [29.8, -1.9],
  SA: [45.0, 23.8],
  SN: [-14.4, 14.4],
  RS: [21.0, 44.0],
  SG: [103.8, 1.3],
  ZA: [22.9, -30.5],
  ES: [-3.7, 40.4],
  SE: [18.6, 60.1],
  CH: [8.2, 46.8],
  TW: [120.9, 23.6],
  TZ: [34.8, -6.3],
  TH: [100.9, 15.8],
  TG: [0.8, 8.6],
  TN: [9.5, 33.8],
  TR: [35.2, 38.9],
  UG: [32.2, 1.3],
  UA: [31.1, 48.3],
  AE: [53.8, 23.4],
  GB: [-3.4, 55.3],
  US: [-95.7, 37.0],
  UY: [-55.7, -32.5],
  VE: [-66.5, 6.4],
  VN: [108.2, 14.0],
  ZM: [27.8, -13.1],
  ZW: [29.1, -19.0],
};

export function projectIsoCountry(
  code: string,
  width: number,
  height: number
): [number, number] {
  const upper = code.toUpperCase();
  const coords = CENTROIDS[upper];
  let lon = 0;
  let lat = 15;
  if (coords) {
    [lon, lat] = coords;
  } else {
    // Deterministic fallback spread for uncommon ISO territories
    const c1 = upper.charCodeAt(0) - 65;
    const c2 = upper.charCodeAt(1) - 65;
    lon = ((c1 * 13 + c2 * 7) % 300) - 150;
    lat = ((c1 * 5 + c2 * 11) % 100) - 45;
  }

  const x = ((lon + 180) / 360) * width;
  const y = ((90 - lat) / 180) * height;
  return [x, y];
}
