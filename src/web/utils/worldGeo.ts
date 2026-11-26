import { geoCentroid, geoNaturalEarth1, geoPath } from "d3-geo";
import * as isoCountriesPkg from "i18n-iso-countries";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import countriesAtlas from "world-atlas/countries-110m.json";

const isoCountriesApi =
  typeof isoCountriesPkg.numericToAlpha2 === "function"
    ? isoCountriesPkg
    : ((isoCountriesPkg as unknown as { default?: typeof isoCountriesPkg }).default ??
      isoCountriesPkg);

export interface WorldCountryShape {
  id: string;
  alpha2: string | null;
  pathD: string;
  centroid: [number, number] | null;
}

export interface WorldProjectionResult {
  countries: WorldCountryShape[];
  centroidsByAlpha2: Map<string, [number, number]>;
}

const ATLAS_TOPOLOGY = countriesAtlas as unknown as Topology<{
  countries: GeometryCollection;
}>;

export function resolveAlpha2FromNumeric(
  numericId: string | number | undefined
): string | null {
  if (numericId === undefined || numericId === null) return null;
  const raw = String(numericId).trim();
  if (!raw) return null;
  const padded = raw.padStart(3, "0");
  const code =
    isoCountriesApi.numericToAlpha2(padded) ?? isoCountriesApi.numericToAlpha2(raw);
  return code ? code.toUpperCase() : null;
}

export function buildWorldProjection(
  width: number,
  height: number
): WorldProjectionResult {
  const geoCollection = feature(ATLAS_TOPOLOGY, ATLAS_TOPOLOGY.objects.countries);

  // Exclude Antarctica (010) from fitExtent so inhabited continents maximize viewport clarity
  const fitFeatures = {
    ...geoCollection,
    features: geoCollection.features.filter(
      (f) => String(f.id ?? "").padStart(3, "0") !== "010"
    ),
  };

  const projection = geoNaturalEarth1().fitExtent(
    [
      [14, 14],
      [width - 14, height - 14],
    ],
    fitFeatures
  );

  const pathBuilder = geoPath(projection);
  const countries: WorldCountryShape[] = [];
  const centroidsByAlpha2 = new Map<string, [number, number]>();

  for (const feat of geoCollection.features) {
    const idStr = String(feat.id ?? "");
    if (idStr.padStart(3, "0") === "010") continue;
    const alpha2 = resolveAlpha2FromNumeric(feat.id);
    const pathD = pathBuilder(feat) ?? "";
    if (!pathD) continue;

    const lonLat = geoCentroid(feat);
    const projected =
      Number.isFinite(lonLat[0]) && Number.isFinite(lonLat[1])
        ? projection(lonLat)
        : null;
    const centroid: [number, number] | null =
      projected && Number.isFinite(projected[0]) && Number.isFinite(projected[1])
        ? [projected[0], projected[1]]
        : null;

    if (alpha2 && centroid && !centroidsByAlpha2.has(alpha2)) {
      centroidsByAlpha2.set(alpha2, centroid);
    }

    countries.push({
      id: idStr || alpha2 || String(countries.length),
      alpha2,
      pathD,
      centroid,
    });
  }

  return { countries, centroidsByAlpha2 };
}

export function projectIsoCountry(
  code: string,
  width: number,
  height: number
): [number, number] | null {
  const { centroidsByAlpha2 } = buildWorldProjection(width, height);
  return centroidsByAlpha2.get(code.trim().toUpperCase()) ?? null;
}
