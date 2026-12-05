/**
 * Loads approved database titles.
 *
 * The server function is imported only when needed. A normal top-level import
 * from the root route creates a circular chunk that crashes production builds.
 */
export async function loadDbTitles() {
  const { getLiveCatalog } = await import("@/lib/live-catalog.functions");
  return getLiveCatalog();
}
