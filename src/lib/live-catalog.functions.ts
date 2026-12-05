/** Every approved (visible) title in the database. Public. */
import { createServerFn } from "@tanstack/react-start";
import type { MediaItem } from "./media-types";

export const getLiveCatalog = createServerFn({ method: "GET" }).handler(
  async (): Promise<MediaItem[]> => {
    const { fetchLiveRows } = await import("./live-catalog.server.ts");
    return fetchLiveRows();
  },
);
