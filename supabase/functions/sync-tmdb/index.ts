import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const TMDB_BASE = "https://api.themoviedb.org/3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

type TmdbMovie = {
  id: number;
  title: string;
  original_title?: string;
  release_date?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  original_language?: string;
};

type TmdbListResponse = {
  results: TmdbMovie[];
  total_pages?: number;
};

type TmdbDetails = TmdbMovie & {
  tagline?: string;
  imdb_id?: string | null;
  runtime?: number | null;
  genres?: { id: number; name: string }[];
  production_companies?: { id: number; name: string }[];
  videos?: {
    results?: {
      key: string;
      site: string;
      type: string;
      official?: boolean;
    }[];
  };
  credits?: {
    cast?: {
      id: number;
      name: string;
      character?: string;
      profile_path?: string | null;
      order?: number;
    }[];
    crew?: {
      id: number;
      name: string;
      job: string;
      department?: string;
    }[];
  };
  release_dates?: {
    results?: {
      iso_3166_1: string;
      release_dates?: {
        certification?: string;
        type?: number;
      }[];
    }[];
  };
};

const languageMap: Record<string, string> = {
  te: "Telugu",
  hi: "Hindi",
  ta: "Tamil",
  ml: "Malayalam",
  kn: "Kannada",
  en: "English",
  ko: "Korean",
  ja: "Japanese",
  es: "Spanish",
  fr: "French",
  zh: "Chinese",
};

async function tmdb<T>(
  path: string,
  apiKey: string,
  params: Record<string, string> = {},
): Promise<T> {
  const url = new URL(`${TMDB_BASE}${path}`);

  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("language", "en-US");

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url);

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`TMDB ${response.status}: ${body}`);
  }

  return response.json();
}

function getTrailer(details: TmdbDetails): string | null {
  const videos = details.videos?.results ?? [];

  const officialYoutube = videos.find(
    (video) =>
      video.site === "YouTube" &&
      video.type === "Trailer" &&
      video.official === true,
  );

  if (officialYoutube) return officialYoutube.key;

  const youtubeTrailer = videos.find(
    (video) =>
      video.site === "YouTube" &&
      video.type === "Trailer",
  );

  return youtubeTrailer?.key ?? null;
}

function getDirector(details: TmdbDetails): string | null {
  return (
    details.credits?.crew?.find(
      (person) =>
        person.job === "Director",
    )?.name ?? null
  );
}

function getWriters(details: TmdbDetails): string[] {
  return Array.from(
    new Set(
      (details.credits?.crew ?? [])
        .filter(
          (person) =>
            person.department === "Writing" ||
            person.job === "Writer" ||
            person.job === "Screenplay" ||
            person.job === "Story",
        )
        .map((person) => person.name)
        .filter(Boolean),
    ),
  );
}

function getCertification(details: TmdbDetails): string | null {
  const countries = details.release_dates?.results ?? [];

  const preferred =
    countries.find((country) => country.iso_3166_1 === "IN") ??
    countries.find((country) => country.iso_3166_1 === "US");

  return (
    preferred?.release_dates?.find(
      (release) => release.certification,
    )?.certification ?? null
  );
}

async function getMovieIds(
  apiKey: string,
): Promise<number[]> {
  const endpoints = [
    "/movie/popular",
    "/movie/top_rated",
    "/movie/now_playing",
    "/movie/upcoming",
    "/trending/movie/week",
  ];

  const ids = new Set<number>();

  for (const endpoint of endpoints) {
    const data = await tmdb<TmdbListResponse>(
      endpoint,
      apiKey,
      { page: "1" },
    );

    for (const movie of data.results ?? []) {
      ids.add(movie.id);
    }
  }

  return [...ids];
}

async function buildMovie(
  id: number,
  apiKey: string,
) {
  const details = await tmdb<TmdbDetails>(
    `/movie/${id}`,
    apiKey,
    {
      append_to_response:
        "videos,credits,release_dates",
    },
  );

  const cast =
    (details.credits?.cast ?? [])
      .sort(
        (a, b) =>
          (a.order ?? 999) -
          (b.order ?? 999),
      )
      .slice(0, 20)
      .map((person) => ({
        name: person.name,
        character: person.character ?? null,
        profilePath: person.profile_path ?? null,
      }));

  return {
    tmdb_id: details.id,

    title: details.title,
    original_title:
      details.original_title ?? null,

    release_date:
      details.release_date || null,

    overview:
      details.overview ?? "",

    tagline:
      details.tagline ?? null,

    poster_path:
      details.poster_path ?? null,

    backdrop_path:
      details.backdrop_path ?? null,

    trailer_key:
      getTrailer(details),

    imdb_id:
      details.imdb_id ?? null,

    rating:
      details.vote_average ?? 0,

    vote_count:
      details.vote_count ?? 0,

    popularity:
      details.popularity ?? 0,

    genres:
      (details.genres ?? []).map(
        (genre) => genre.name,
      ),

    production_companies:
      (details.production_companies ?? []).map(
        (company) => company.name,
      ),

    language:
      languageMap[
        details.original_language ?? ""
      ] ??
      "Other",

    runtime:
      details.runtime ?? null,

    director:
      getDirector(details),

    writers:
      getWriters(details),

    cast_members:
      cast,

    certification:
      getCertification(details),

    fetched_at:
      new Date().toISOString(),

    updated_at:
      new Date().toISOString(),
  };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    });
  }

  try {
    const tmdbApiKey =
      Deno.env.get("TMDB_API_KEY");

    const supabaseUrl =
      Deno.env.get("SUPABASE_URL");

    const serviceRoleKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!tmdbApiKey) {
      throw new Error(
        "TMDB_API_KEY is not configured",
      );
    }

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error(
        "Supabase server credentials are missing",
      );
    }

    const supabase = createClient(
      supabaseUrl,
      serviceRoleKey,
    );

    const ids = await getMovieIds(
      tmdbApiKey,
    );

    let synced = 0;
    let failed = 0;

    for (const id of ids) {
      try {
        const movie = await buildMovie(
          id,
          tmdbApiKey,
        );

        const { error } =
          await supabase
            .from("tmdb_movies")
            .upsert(movie, {
              onConflict: "tmdb_id",
            });

        if (error) {
          console.error(
            `Failed to save ${id}`,
            error,
          );
          failed++;
        } else {
          synced++;
        }
      } catch (error) {
        console.error(
          `Failed TMDB movie ${id}`,
          error,
        );
        failed++;
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        found: ids.length,
        synced,
        failed,
        updatedAt:
          new Date().toISOString(),
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type":
            "application/json",
        },
      },
    );
  } catch (error) {
    console.error(error);

    return new Response(
      JSON.stringify({
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Unknown error",
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type":
            "application/json",
        },
      },
    );
  }
});