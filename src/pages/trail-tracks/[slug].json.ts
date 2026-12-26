import type { APIRoute, GetStaticPaths } from "astro";
import { supabase } from "../../lib/supabase";
import { gpxToTrackGeoJSON } from "../../lib/gpx-simplify";
import { fetchGpxText } from "../../lib/gpx-source";

// Generated at build time: each trail's GPX, simplified to a small GeoJSON
// file served from travna.org. The trail page's map loads this instead of the
// full GPX from Supabase Storage (several MB per visit before).
export const getStaticPaths = (async () => {
  const { data: trails, error } = await supabase
    .from("trails")
    .select("slug, gpx_file")
    .not("gpx_file", "is", null);

  if (error) {
    console.error("Failed to fetch trails for track files:", error);
  }

  return (trails ?? []).map((trail) => ({
    params: { slug: trail.slug },
    props: { gpxUrl: trail.gpx_file as string },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const geojson = gpxToTrackGeoJSON(await fetchGpxText(props.gpxUrl as string));

  return new Response(JSON.stringify(geojson), {
    headers: { "Content-Type": "application/json" },
  });
};
