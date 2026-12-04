import { supabase } from "@/integrations/supabase/client";

export interface Preferences {
  genres: string[];
  languages: string[];
  yearFrom: number;
  yearTo: number;
  notifications: boolean;
  autoplay: boolean;
  uiLanguage: string;
}

export interface Targets {
  movies: number;
  series: number;
  hours: number;
}

export interface WatchedEntry {
  id: string;
  date: string;
}

export interface ProgressEntry {
  seconds: number;
  runtime: number;
  updatedAt: string;
}

export type FeedbackValue =
  | "like"
  | "dislike";

export interface AppNotification {
  id: string;
  text: string;
  date: string;
  read: boolean;
}

export interface UserData {
  favorites: string[];
  watchlist: string[];
  watched: WatchedEntry[];
  recentlyViewed: string[];
  searchHistory: string[];
  preferences: Preferences;
  targets: Targets;
  notifications: AppNotification[];
  progress: Record<
    string,
    ProgressEntry
  >;
  feedback: Record<
    string,
    FeedbackValue
  >;
}

export const defaultUserData =
  (): UserData => ({
    favorites: [],
    watchlist: [],
    watched: [],
    recentlyViewed: [],
    searchHistory: [],
    preferences: {
      genres: [],
      languages: [],
      yearFrom: 1980,
      yearTo:
        new Date().getFullYear(),
      notifications: true,
      autoplay: false,
      uiLanguage: "English",
    },
    targets: {
      movies: 10,
      series: 2,
      hours: 20,
    },
    notifications: [
      {
        id: "welcome",
        text:
          "Welcome to CineAI — your AI picks are ready on the home page.",
        date:
          new Date().toISOString(),
        read: false,
      },
    ],
    progress: {},
    feedback: {},
  });

export const storageAvailable =
  () =>
    typeof window !== "undefined";

export async function getUserData(
  userId: string,
): Promise<UserData> {
  const base =
    defaultUserData();

  const [
    favorites,
    watchlist,
    history,
    progress,
    feedback,
    settings,
  ] = await Promise.all([
    supabase
      .from("favorites")
      .select("movie_id")
      .eq("user_id", userId),

    supabase
      .from("watchlist")
      .select("movie_id")
      .eq("user_id", userId),

    supabase
      .from("watch_history")
      .select(
        "movie_id, watched_at",
      )
      .eq("user_id", userId)
      .order("watched_at", {
        ascending: false,
      }),

    supabase
      .from("watch_progress")
      .select(
        "movie_id, seconds, runtime, updated_at",
      )
      .eq("user_id", userId),

    supabase
      .from("movie_feedback")
      .select(
        "movie_id, feedback",
      )
      .eq("user_id", userId),

    supabase
      .from("user_settings")
      .select(
        "preferences, targets, search_history, recently_viewed",
      )
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  // Stop here if anything failed, so empty data never overwrites saved data.
  const failed = [
    favorites,
    watchlist,
    history,
    progress,
    feedback,
    settings,
  ].find((result) => result.error);

  if (failed?.error) throw failed.error;

  const data =
    { ...base };

  data.favorites =
    (favorites.data ?? []).map(
      (row) => row.movie_id,
    );

  data.watchlist =
    (watchlist.data ?? []).map(
      (row) => row.movie_id,
    );

  data.watched =
    (history.data ?? []).map(
      (row) => ({
        id: row.movie_id,
        date: row.watched_at,
      }),
    );

  for (const row of
    progress.data ?? []) {
    data.progress[row.movie_id] = {
      seconds: row.seconds,
      runtime: row.runtime,
      updatedAt:
        row.updated_at,
    };
  }

  for (const row of
    feedback.data ?? []) {
    if (
      row.feedback === "like" ||
      row.feedback === "dislike"
    ) {
      data.feedback[row.movie_id] =
        row.feedback;
    }
  }

  if (settings.data) {
    data.preferences = {
      ...data.preferences,
      ...(settings.data
        .preferences as Partial<Preferences>),
    };

    data.targets = {
      ...data.targets,
      ...(settings.data
        .targets as Partial<Targets>),
    };

    data.searchHistory =
      Array.isArray(
        settings.data.search_history,
      )
        ? (settings.data
            .search_history as string[])
        : [];

    data.recentlyViewed =
      Array.isArray(
        settings.data.recently_viewed,
      )
        ? (settings.data
            .recently_viewed as string[])
        : [];
  }

  return data;
}

export async function saveUserData(
  userId: string,
  data: UserData,
) {
  await Promise.all([
    saveFavorites(
      userId,
      data.favorites,
    ),

    saveWatchlist(
      userId,
      data.watchlist,
    ),

    saveHistory(
      userId,
      data.watched,
    ),

    saveProgress(
      userId,
      data.progress,
    ),

    saveFeedback(
      userId,
      data.feedback,
    ),

    supabase
      .from("user_settings")
      .upsert(
        {
          user_id: userId,
          preferences:
            data.preferences,
          targets: data.targets,
          search_history:
            data.searchHistory,
          recently_viewed:
            data.recentlyViewed,
          updated_at:
            new Date().toISOString(),
        },
        {
          onConflict: "user_id",
        },
      ),
  ]);
}

async function saveFavorites(
  userId: string,
  ids: string[],
) {
  await supabase
    .from("favorites")
    .delete()
    .eq("user_id", userId);

  if (!ids.length) return;

  await supabase
    .from("favorites")
    .insert(
      ids.map((movie_id) => ({
        user_id: userId,
        movie_id,
      })),
    );
}

async function saveWatchlist(
  userId: string,
  ids: string[],
) {
  await supabase
    .from("watchlist")
    .delete()
    .eq("user_id", userId);

  if (!ids.length) return;

  await supabase
    .from("watchlist")
    .insert(
      ids.map((movie_id) => ({
        user_id: userId,
        movie_id,
      })),
    );
}

async function saveHistory(
  userId: string,
  entries: WatchedEntry[],
) {
  await supabase
    .from("watch_history")
    .delete()
    .eq("user_id", userId);

  if (!entries.length) return;

  await supabase
    .from("watch_history")
    .insert(
      entries.map((entry) => ({
        user_id: userId,
        movie_id: entry.id,
        watched_at: entry.date,
      })),
    );
}

async function saveProgress(
  userId: string,
  progress: Record<
    string,
    ProgressEntry
  >,
) {
  await supabase
    .from("watch_progress")
    .delete()
    .eq("user_id", userId);

  const rows = Object.entries(
    progress,
  ).map(
    ([movie_id, value]) => ({
      user_id: userId,
      movie_id,
      seconds: Math.round(
        value.seconds,
      ),
      runtime: Math.round(
        value.runtime,
      ),
      updated_at:
        value.updatedAt,
    }),
  );

  if (!rows.length) return;

  await supabase
    .from("watch_progress")
    .insert(rows);
}

async function saveFeedback(
  userId: string,
  feedback: Record<
    string,
    FeedbackValue
  >,
) {
  await supabase
    .from("movie_feedback")
    .delete()
    .eq("user_id", userId);

  const rows = Object.entries(
    feedback,
  ).map(
    ([movie_id, value]) => ({
      user_id: userId,
      movie_id,
      feedback: value,
      updated_at:
        new Date().toISOString(),
    }),
  );

  if (!rows.length) return;

  await supabase
    .from("movie_feedback")
    .insert(rows);
}

export async function clearUserData(
  userId: string,
) {
  await Promise.all([
    supabase
      .from("favorites")
      .delete()
      .eq("user_id", userId),

    supabase
      .from("watchlist")
      .delete()
      .eq("user_id", userId),

    supabase
      .from("watch_history")
      .delete()
      .eq("user_id", userId),

    supabase
      .from("watch_progress")
      .delete()
      .eq("user_id", userId),

    supabase
      .from("movie_feedback")
      .delete()
      .eq("user_id", userId),

    supabase
      .from("movie_ratings")
      .delete()
      .eq("user_id", userId),

    supabase
      .from("user_settings")
      .delete()
      .eq("user_id", userId),
  ]);
}
// Theme preferences
export function getTheme(): "light" | "dark" {
  if (typeof window === "undefined") {
    return "light";
  }

  try {
    const theme = localStorage.getItem("cineai_theme");

    return theme === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function setTheme(theme: "light" | "dark"): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    localStorage.setItem("cineai_theme", theme);
  } catch {
    // Ignore storage errors
  }
}