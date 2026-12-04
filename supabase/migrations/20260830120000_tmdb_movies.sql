CREATE TABLE IF NOT EXISTS public.tmdb_movies (
  tmdb_id INTEGER PRIMARY KEY,

  title TEXT NOT NULL,
  original_title TEXT,

  release_date DATE,

  overview TEXT NOT NULL DEFAULT '',
  tagline TEXT,

  poster_path TEXT,
  backdrop_path TEXT,

  trailer_key TEXT,
  imdb_id TEXT,

  rating NUMERIC NOT NULL DEFAULT 0,
  vote_count INTEGER NOT NULL DEFAULT 0,
  popularity NUMERIC NOT NULL DEFAULT 0,

  genres TEXT[] NOT NULL DEFAULT '{}',
  production_companies TEXT[] NOT NULL DEFAULT '{}',

  language TEXT NOT NULL DEFAULT 'Other',

  runtime INTEGER,

  director TEXT,

  writers TEXT[] NOT NULL DEFAULT '{}',

  cast_members JSONB NOT NULL DEFAULT '[]'::jsonb,

  certification TEXT,

  hidden BOOLEAN NOT NULL DEFAULT false,
  featured BOOLEAN NOT NULL DEFAULT false,

  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tmdb_movies_release_date_idx
  ON public.tmdb_movies (release_date DESC);

CREATE INDEX IF NOT EXISTS tmdb_movies_popularity_idx
  ON public.tmdb_movies (popularity DESC);

CREATE INDEX IF NOT EXISTS tmdb_movies_rating_idx
  ON public.tmdb_movies (rating DESC);

CREATE INDEX IF NOT EXISTS tmdb_movies_language_idx
  ON public.tmdb_movies (language);

ALTER TABLE public.tmdb_movies ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.tmdb_movies TO anon;
GRANT SELECT ON public.tmdb_movies TO authenticated;
GRANT ALL ON public.tmdb_movies TO service_role;

DROP POLICY IF EXISTS "Anyone can view visible TMDB movies"
ON public.tmdb_movies;

CREATE POLICY "Anyone can view visible TMDB movies"
ON public.tmdb_movies
FOR SELECT
TO anon, authenticated
USING (hidden = false);