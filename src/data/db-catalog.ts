/**
 * Adds approved database titles (public.media_items) to the catalogue, so every
 * page — Home, Movies, Series, Genres, Watchlist, Favourites — can show them.
 */
import type { MediaItem } from "@/lib/media-types";
import { CATALOG, type Title } from "./catalog";
import { TMDB } from "./tmdb.generated";

/** The built-in titles, remembered before any database title is added. */
const BUILT_IN = CATALOG.slice();
const added = new Set<string>();

const GENRE_NAMES: Record<string, string> = {
  "Science Fiction": "Sci-Fi",
  History: "Historical",
  "Sci-Fi & Fantasy": "Sci-Fi",
  "Action & Adventure": "Action",
};

const key = (title: string, year: number, kind: string) => `${kind}:${year}:${title.toLowerCase()}`;
const builtInTmdb = new Set(
  BUILT_IN.map((t) => TMDB[t.id])
    .filter(Boolean)
    .map((r) => `${r!.tmdbType}:${r!.tmdbId}`),
);
const builtInKeys = new Set(BUILT_IN.map((t) => key(t.title, t.year, t.kind)));

export function syncDbTitles(items: MediaItem[]) {
  // Start again from the built-in list so removed or rejected titles disappear.
  added.forEach((id) => delete TMDB[id]);
  added.clear();
  CATALOG.length = 0;
  CATALOG.push(...BUILT_IN);

  for (const m of items) {
    const kind = m.media_type === "tv" ? ("series" as const) : ("movie" as const);
    const year = m.year ?? 0;
    if (builtInTmdb.has(`${m.media_type}:${m.tmdb_id}`) || builtInKeys.has(key(m.title, year, kind)))
      continue;

    const id = `tmdb-${m.media_type}-${m.tmdb_id}`;
    const genres = [...new Set(m.genres.map((g) => GENRE_NAMES[g] ?? g))];
    const cast = m.cast_members ?? [];
    const title: Title = {
      id,
      kind,
      title: m.title,
      year,
      rating: Number(m.rating ?? 0),
      runtime: m.runtime ?? (kind === "series" ? 45 : 120),
      genres,
      language: m.language,
      director: m.director ?? "",
      cast: cast.map((c) => c.name),
      overview: m.overview ?? "",
      popularity: Number(m.popularity ?? 0),
      hd: true,
      ...(m.imdb_id ? { imdbId: m.imdb_id } : {}),
      ...(m.seasons ? { seasons: m.seasons } : {}),
      ...(m.episodes ? { episodes: m.episodes } : {}),
    };

    TMDB[id] = {
      tmdbId: m.tmdb_id,
      tmdbType: m.media_type,
      imdbId: m.imdb_id,
      matchedTitle: m.title,
      originalTitle: m.original_title,
      releaseDate: m.release_date,
      posterPath: m.poster_path,
      backdropPath: m.backdrop_path,
      trailerKey: m.trailer_key,
      tagline: null,
      certification: null,
      tmdbRating: title.rating,
      tmdbVotes: m.vote_count,
      genres,
      productionCompanies: [],
      director: m.director,
      writers: [],
      cast,
    };
    added.add(id);
    CATALOG.push(title);
  }
}

/** Database titles only, newest approvals first. */
export const dbTitles = () => CATALOG.filter((t) => added.has(t.id));
