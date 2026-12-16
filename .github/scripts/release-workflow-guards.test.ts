import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

const workflow = (name: string) => readFileSync(`.github/workflows/${name}`, "utf8")

describe("release build workflow guards", () => {
  it("builds production installers for a manual FoLocal draft without publishing to stores", () => {
    const desktop = workflow("build-desktop.yml")
    expect(desktop).toContain("PROD: ${{ inputs.folocal_release ||")
    expect(desktop).toContain("!inputs.store && !inputs.tag_version")
    expect(desktop).toContain(
      'gh release create "desktop/v$version" --draft --target "$GITHUB_SHA"',
    )
    expect(desktop).toContain("sha256sum FoLocal-* > SHA256SUMS.txt")
  })

  it.each(["desktop", "landing", "ssr"])(
    "requires opt-in for %s Cloudflare deploys on forks",
    (target) => {
      expect(workflow(`deploy-cloudflare-${target}.yml`)).toContain(
        "if: github.repository == 'RSSNext/Folo' || vars.ENABLE_CLOUDFLARE_DEPLOY == 'true'",
      )
    },
  )

  it.each(["android", "ios"])("keeps %s packaging manual by default on FoLocal", (target) => {
    expect(workflow(`build-${target}.yml`)).toContain(
      "(github.repository != 'Guyungy/FoLocal' || github.event_name == 'workflow_dispatch' || vars.ENABLE_MOBILE_BUILDS == 'true') &&",
    )
  })

  it("skips direct mobile push builds for desktop release commits on main", () => {
    const androidWorkflow = workflow("build-android.yml")
    const iosWorkflow = workflow("build-ios.yml")

    expect(androidWorkflow).toContain("github.ref == 'refs/heads/main'")
    expect(androidWorkflow).toContain("release(desktop):")

    expect(iosWorkflow).toContain("github.ref == 'refs/heads/main'")
    expect(iosWorkflow).toContain("release(desktop):")
  })

  it("skips direct desktop push builds for mobile release commits on mobile-main", () => {
    const desktopWorkflow = workflow("build-desktop.yml")

    expect(desktopWorkflow).toContain("github.ref == 'refs/heads/mobile-main'")
    expect(desktopWorkflow).toContain("release(mobile):")
  })

  it("collects the packaged desktop product for attestation and release", () => {
    const { productName } = JSON.parse(readFileSync("apps/desktop/package.json", "utf8"))
    const desktopWorkflow = workflow("build-desktop.yml")
    for (const extension of ["dmg", "zip", "exe", "AppImage", "deb"]) {
      const pattern = `apps/desktop/out/make/**/${productName}-*.${extension}`
      expect(desktopWorkflow.split(pattern)).toHaveLength(3)
    }
  })
})
