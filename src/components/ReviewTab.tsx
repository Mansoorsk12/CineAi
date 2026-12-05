import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { listReviewQueue, saveReviews, type ReviewStatus } from "@/lib/admin.functions";
import { TMDB_IMAGE } from "@/lib/media-types";
import { cn } from "@/lib/utils";

const CHOICES: { value: ReviewStatus; label: string; active: string }[] = [
  { value: "approved", label: "Add", active: "bg-emerald-600 text-white hover:bg-emerald-700" },
  { value: "pending", label: "Pending", active: "bg-amber-500 text-black hover:bg-amber-600" },
  { value: "rejected", label: "Reject", active: "bg-red-600 text-white hover:bg-red-700" },
];

const LISTS: { value: ReviewStatus; label: string }[] = [
  { value: "pending", label: "Waiting" },
  { value: "approved", label: "Added" },
  { value: "rejected", label: "Rejected" },
];

export function ReviewTab() {
  const listFn = useServerFn(listReviewQueue);
  const saveFn = useServerFn(saveReviews);
  const queryClient = useQueryClient();
  const router = useRouter();
  const [list, setList] = useState<ReviewStatus>("pending");
  const [page, setPage] = useState(1);
  const [changes, setChanges] = useState<Record<string, ReviewStatus>>({});
  const [saving, setSaving] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-review", list, page],
    queryFn: () => listFn({ data: { status: list, page } }),
    refetchInterval: 30_000,
  });

  const count = Object.keys(changes).length;
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 20));

  const choose = (id: string, value: ReviewStatus) =>
    setChanges((c) => {
      const next = { ...c };
      if (value === list) delete next[id];
      else next[id] = value;
      return next;
    });

  const save = async () => {
    setSaving(true);
    try {
      const res = await saveFn({
        data: { changes: Object.entries(changes).map(([id, status]) => ({ id, status })) },
      });
      if (!res.ok) {
        toast.error(res.error ?? "Could not save.");
        return;
      }
      toast.success(`Saved ${res.saved} change${res.saved === 1 ? "" : "s"}`);
      setChanges({});
      setPage(1);
      await queryClient.invalidateQueries();
      await router.invalidate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {LISTS.map((l) => (
          <Button
            key={l.value}
            size="sm"
            variant={list === l.value ? "default" : "outline"}
            className="rounded-full"
            onClick={() => {
              setList(l.value);
              setPage(1);
              setChanges({});
            }}
          >
            {l.label}
          </Button>
        ))}
        {data?.items.length ? (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto rounded-full"
            disabled={list === "approved"}
            onClick={() =>
              setChanges((c) => ({
                ...c,
                ...Object.fromEntries(data.items.map((m) => [m.id, "approved" as const])),
              }))
            }
          >
            Select “Add” for this page
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <Loader2 className="size-5 animate-spin" aria-label="Loading" />
      ) : error ? (
        <p role="alert" className="rounded-2xl border bg-card p-4 text-sm text-destructive">
          Could not load titles: {error.message}
        </p>
      ) : !data?.items.length ? (
        <p className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">
          {list === "pending"
            ? "Nothing is waiting. Press “Check TMDB now” to look for new titles."
            : "No titles in this list."}
        </p>
      ) : (
        <ul className="space-y-3">
          {data.items.map((m) => {
            const selected = changes[m.id] ?? list;
            const poster = TMDB_IMAGE(m.poster_path, "w185");
            return (
              <li key={m.id} className="flex gap-3 rounded-2xl border bg-card p-3">
                {poster ? (
                  <img src={poster} alt="" className="h-28 w-20 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="h-28 w-20 shrink-0 rounded-lg bg-secondary" />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-medium">{m.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.media_type === "tv" ? "Series" : "Movie"} · {m.language} ·{" "}
                    {m.release_date ?? "No date"} · ★ {Number(m.rating ?? 0).toFixed(1)}
                  </p>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{m.overview}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {CHOICES.map((c) => (
                      <Button
                        key={c.value}
                        size="sm"
                        variant="outline"
                        aria-pressed={selected === c.value}
                        className={cn("h-8 rounded-full", selected === c.value && c.active)}
                        disabled={saving}
                        onClick={() => choose(m.id, c.value)}
                      >
                        {c.label}
                      </Button>
                    ))}
                    {changes[m.id] ? <span className="text-xs font-medium">Not saved yet</span> : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {pages}
          </span>
          <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}

      <div className="sticky bottom-20 flex items-center justify-end gap-3 rounded-2xl border bg-card p-3 md:bottom-4">
        <span className="mr-auto text-sm text-muted-foreground">{count} unsaved</span>
        <Button variant="ghost" size="sm" disabled={!count || saving} onClick={() => setChanges({})}>
          Cancel
        </Button>
        <Button size="sm" disabled={!count || saving} onClick={() => void save()}>
          {saving && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
          Save changes
        </Button>
      </div>
    </div>
  );
}
