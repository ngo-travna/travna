// Build-time helpers: turn a (possibly huge) GPX file into a few compact,
// simplified lines: enough to draw the overview map (15 m tolerance) and a
// single trail's map (5 m tolerance), at a fraction of the file size.

export type Line = [number, number][]; // [lon, lat] pairs

const TOLERANCE_METERS = 15;
const TRACK_TOLERANCE_METERS = 5;
const METERS_PER_DEGREE = 111_320;

function attr(tag: string, name: string): number | null {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([-+\\d.eE]+)["']`));
  return match ? Number(match[1]) : null;
}

function pointsOf(source: string, pointTag: RegExp): Line {
  const line: Line = [];
  for (const tag of source.match(pointTag) ?? []) {
    const lat = attr(tag, 'lat');
    const lon = attr(tag, 'lon');
    if (lat !== null && lon !== null) line.push([lon, lat]);
  }
  return line;
}

// One entry per track (<trk>, or <rte> when the file has no tracks),
// each holding that track's segments.
function extractTracks(gpx: string): Line[][] {
  const trks = gpx.match(/<trk\b[\s\S]*?<\/trk>/g) ?? [];
  if (trks.length > 0) {
    return trks
      .map((trk) =>
        (trk.match(/<trkseg\b[\s\S]*?<\/trkseg>/g) ?? [])
          .map((seg) => pointsOf(seg, /<trkpt\b[^>]*>/g))
          .filter((line) => line.length > 1),
      )
      .filter((segments) => segments.length > 0);
  }
  return (gpx.match(/<rte\b[\s\S]*?<\/rte>/g) ?? [])
    .map((rte) => [pointsOf(rte, /<rtept\b[^>]*>/g)])
    .filter(([line]) => line.length > 1);
}

function extractLines(gpx: string): Line[] {
  return extractTracks(gpx).flat();
}

// Iterative Douglas-Peucker on locally projected (metric) coordinates.
function simplify(line: Line, toleranceMeters: number): Line {
  if (line.length < 3) return line;

  const midLat = line[Math.floor(line.length / 2)][1];
  const kx = METERS_PER_DEGREE * Math.cos((midLat * Math.PI) / 180);
  const ky = METERS_PER_DEGREE;
  const xs = line.map((p) => p[0] * kx);
  const ys = line.map((p) => p[1] * ky);

  const keep = new Uint8Array(line.length);
  keep[0] = 1;
  keep[line.length - 1] = 1;
  const stack: [number, number][] = [[0, line.length - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    const dx = xs[last] - xs[first];
    const dy = ys[last] - ys[first];
    const lengthSq = dx * dx + dy * dy;
    let maxDist = 0;
    let index = -1;

    for (let i = first + 1; i < last; i++) {
      let dist: number;
      if (lengthSq === 0) {
        dist = Math.hypot(xs[i] - xs[first], ys[i] - ys[first]);
      } else {
        const t = Math.max(0, Math.min(1, ((xs[i] - xs[first]) * dx + (ys[i] - ys[first]) * dy) / lengthSq));
        dist = Math.hypot(xs[i] - (xs[first] + t * dx), ys[i] - (ys[first] + t * dy));
      }
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }

    if (index !== -1 && maxDist > toleranceMeters) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }

  return line.filter((_, i) => keep[i] === 1);
}

function simplifyAndRound(line: Line, toleranceMeters: number): Line {
  return simplify(line, toleranceMeters).map(
    ([lon, lat]) => [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5] as [number, number],
  );
}

export function gpxToSimplifiedLines(gpx: string): Line[] {
  return extractLines(gpx).map((line) => simplifyAndRound(line, TOLERANCE_METERS));
}

// A trail's track for its own map page, as GeoJSON in the same shape the
// browser used to build from the full GPX: one feature per track, a
// LineString for a single segment, a MultiLineString for several.
export function gpxToTrackGeoJSON(gpx: string) {
  return {
    type: 'FeatureCollection' as const,
    features: extractTracks(gpx).map((segments) => {
      const lines = segments.map((line) => simplifyAndRound(line, TRACK_TOLERANCE_METERS));
      return {
        type: 'Feature' as const,
        properties: {},
        geometry:
          lines.length === 1
            ? { type: 'LineString' as const, coordinates: lines[0] }
            : { type: 'MultiLineString' as const, coordinates: lines },
      };
    }),
  };
}
