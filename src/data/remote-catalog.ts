import { supabase } from "@/integrations/supabase/client";
import type { Title } from "./catalog";

interface RemoteCastMember {
  name: string;
  character: string | null;
  profilePath: string | null;
}

interface RemoteMovie {
  tmdb_id: number;
  title: string;
  original_title: string | null;
  release_date: string | null;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  trailer_key: string | null;
  imdb_id: string | null;
  rating: number | string;
  vote_count: number;
  popularity: number | string;
  genres: string[];
  language: string;
  runtime: number | null;
  director: string | null;
  writers: string[];
  cast_members: RemoteCastMember[];
}

export async function getRemoteMovies(): Promise<Title[]> {
  const { data, error } = await supabase
    .from("tmdb_movies")
    .select("*")
    .eq("hidden", false)
    .order("popularity", {
      ascending: false,
    });

  if (error) {
    console.error(
      "Unable to load TMDB movies:",
      error,
    );

    return [];
  }

  return ((data ?? []) as RemoteMovie[])
    .map((movie): Title => ({
      id: `tmdb-${movie.tmdb_id}`,

      kind: "movie",

      title: movie.title,

      year: movie.release_date
        ? Number(
            movie.release_date.slice(0, 4),
          )
        : 0,

      rating: Number(movie.rating ?? 0),

      runtime:
        movie.runtime ??
        120,

      genres:
        movie.genres ?? [],

      language:
        movie.language || "Other",

      director:
        movie.director ?? "",

      cast:
        (movie.cast_members ?? [])
          .map((person) => person.name)
          .filter(Boolean),

      overview:
        movie.overview ?? "",

      imdbId:
        movie.imdb_id ?? undefined,

      popularity:
        Number(movie.popularity ?? 0),

      hd: true,
    }));
}