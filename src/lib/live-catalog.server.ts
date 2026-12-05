import type { MediaItem } from "./media-types";
import { publicSupabase } from "./supabase-public.server";

const SELECT =
  "id,tmdb_id,media_type,title,original_title,overview,poster_path,backdrop_path,release_date,year,runtime,genres,language,industry,rating,vote_count,popularity,imdb_id,trailer_key,director,cast_members,seasons,episodes,first_imported_at";

/** Supabase returns at most 1000 rows, which is also a sensible page budget. */
export async function fetchLiveRows(): Promise<MediaItem[]> {
  try {
    const { data, error } = await publicSupabase()
      .from("media_items")
      .select(SELECT)
      .eq("hidden", false)
      .order("first_imported_at", { ascending: false })
      .limit(1000);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      ...row,
      genres: row.genres ?? [],
      cast_members: Array.isArray(row.cast_members) ? row.cast_members.slice(0, 8) : [],
    })) as unknown as MediaItem[];
  } catch (e) {
    console.error("[live-catalog] could not load database titles", e);
    return [];
  }
}
