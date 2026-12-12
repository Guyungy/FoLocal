import { createHash } from "node:crypto"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"

import { join } from "pathe"

// Set the path before importing the service, which opens the database on module load.
const directory = mkdtempSync(join(tmpdir(), "folocal-benchmark-"))
process.env.DATABASE_PATH = join(directory, "fixture.db")
const { db } = await import("./db.js")

try {
  const { app, setNetworkFetch } = await import("./app.js")
  const { refreshFeed } = await import("./rss.js")
  const epoch = Date.parse("2026-02-02T02:40:00Z")
  const now = new Date(epoch).toISOString()
  const content = "x".repeat(8192)
  const url = (i: number) => `https://fixture.test/${i}`
  const feed = db.prepare("INSERT INTO feeds(id,url,updated_at) VALUES(?,?,?)")
  const sub = db.prepare(
    "INSERT INTO subscriptions(id,user_id,feed_id,view,created_at) VALUES(?,'local-user',?,?,?)",
  )
  const entry = db.prepare(
    "INSERT INTO entries(id,feed_id,guid,title,description,content,inserted_at,published_at) VALUES(?,?,?,?,?,?,?,?)",
  )
  const save = db.prepare("INSERT INTO collections VALUES ('local-user',?,0,?)")
  const read = db.prepare("INSERT INTO reads VALUES ('local-user',?,?)")
  const items: string[] = []
  db.transaction(() => {
    for (let i = 0; i < 100; i++) feed.run(`f${i}`, url(i), now)
    for (let i = 0; i < 100; i++) sub.run(`s${i}`, `f${i}`, i % 3, now)
    for (let i = 0; i < 12_000; i++) {
      const id = `e${String(i).padStart(6, "0")}`
      const date = new Date(epoch + Math.floor(i / 5) * 1000).toISOString()
      entry.run(id, `f${i % 100}`, id, id, id, content, now, date)
      if (i % 4 === 0) save.run(id, date)
      if (i % 7 !== 0) read.run(id, now)
      if (i % 100 === 0)
        items.push(
          `<item><guid>${id}</guid><title>${id}</title><description>${id}</description><content:encoded>${content}</content:encoded></item>`,
        )
    }
  })()
  const xml = `<rss version="2.0"><channel><title>Test</title>${items.join("")}</channel></rss>`
  setNetworkFetch(async () => new Response(xml))
  const request = async (path: string, body?: object) => {
    const response = await app.request(path, body && { method: "POST", body: JSON.stringify(body) })
    if (!response.ok) throw new Error(`${path} returned ${response.status}`)
    return response.text()
  }
  const measure = async (name: string, run: () => Promise<string>, reset?: () => void) => {
    const samples: number[] = []
    const hashes = new Set<string>()
    for (let i = 0; i < 12; i++) {
      reset?.()
      const start = performance.now()
      const result = await run()
      if (i >= 3) samples.push(performance.now() - start)
      hashes.add(createHash("sha256").update(result).digest("hex").slice(0, 12))
    }
    if (hashes.size !== 1) throw new Error(`Inconsistent responses for ${name}`)
    const median = samples.sort((a, b) => a - b)[4]!
    console.info(name, median.toFixed(2), "ms", ...hashes)
  }
  console.info("100 feeds, 12,000 entries, 8 KiB each. Median of 9 runs after 3 warmups.")
  await measure("Timeline", () => request("/entries", {}))
  await measure("Unread", () => request("/entries", { view: 0, read: false }))
  await measure("Page at cursor", () =>
    request("/entries", { publishedAfter: "2026-02-02T02:50:00.000Z|e003000" }),
  )
  await measure("Single feed", () => request("/entries", { feedId: "f2" }))
  await measure("Folder", () => request("/entries", { feedIdList: ["f2", "f3", "f5"] }))
  await measure("Saved", () => request("/entries", { isCollection: true }))
  await measure("Preview", () => request("/feeds?id=f2"))
  await measure("Unread counts", () => request("/reads"))
  await measure("Repeat RSS refresh", async () => {
    const { feed } = await refreshFeed(url(0))
    return feed.latestEntryPublishedAt ?? ""
  })
  await measure(
    "Mark all read",
    () => request("/reads/all", {}),
    () => {
      db.prepare("DELETE FROM reads WHERE read_at<>?").run(now)
    },
  )
  await measure("Already read", () => request("/reads/all", {}))
} finally {
  db.close()
  rmSync(directory, { recursive: true, force: true })
}
