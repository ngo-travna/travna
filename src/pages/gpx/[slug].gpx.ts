import type { APIRoute, GetStaticPaths } from "astro";
import { supabase } from "../../lib/supabase";
import { fetchGpxText } from "../../lib/gpx-source";

// Generated at build time: a copy of each trail's (already cleaned) GPX file,
// served from travna.org. The download button uses this copy, so visitors
// never download anything from Supabase Storage.
export const getStaticPaths = (async () => {
  const { data: trails, error } = await supabase
    .from("trails")
    .select("slug, gpx_file")
    .not("gpx_file", "is", null);

  if (error) {
    console.error("Failed to fetch trails for GPX downloads:", error);
  }

  return (trails ?? []).map((trail) => ({
    params: { slug: trail.slug },
    props: { gpxUrl: trail.gpx_file as string },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  return new Response(await fetchGpxText(props.gpxUrl as string), {
    headers: { "Content-Type": "application/gpx+xml" },
  });
};
