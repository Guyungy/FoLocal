import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"

import { appLog } from "~/lib/log"
import { invalidateAfterRefresh, useRefreshStatusQuery } from "~/queries/feed"

/**
 * The local backend refreshes subscriptions on a timer, in the main process, with no way to push
 * into the renderer. Polling the scheduler status and invalidating when a sweep finishes is what
 * makes freshly fetched entries appear without a manual refresh.
 */
export const LocalRefreshSync = () => {
  const queryClient = useQueryClient()
  const { data } = useRefreshStatusQuery()
  const lastHandledRef = useRef<{ revision?: number; finishedAt: string | null } | undefined>(
    undefined,
  )
  const finishedAt = data === undefined ? undefined : (data.lastRun?.finishedAt ?? null)
  const revision = data?.entryRevision

  useEffect(() => {
    if (finishedAt === undefined) return
    const previous = lastHandledRef.current
    lastHandledRef.current = { revision, finishedAt }
    if (!previous) return

    // Older backends expose only the completion time. Newer ones track actual entry writes.
    const completed = finishedAt && previous.finishedAt !== finishedAt
    const changed = revision === undefined ? completed : previous.revision !== revision
    if (!changed) {
      // Feed metadata and errors can change even when no articles were written.
      if (completed) void queryClient.invalidateQueries({ queryKey: ["feed"] })
      return
    }
    appLog(`Background refresh changed entries (${revision})`)
    void invalidateAfterRefresh(queryClient).catch((error) => {
      appLog("Background refresh invalidation failed", error)
    })
  }, [finishedAt, revision, queryClient])

  return null
}
