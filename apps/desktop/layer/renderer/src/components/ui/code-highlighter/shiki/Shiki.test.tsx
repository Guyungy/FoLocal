import * as React from "react"
import { act } from "react"
import { createRoot } from "react-dom/client"
import { expect, test, vi } from "vitest"

import { ShikiHighLighter } from "./Shiki"

const { grammar, theme } = vi.hoisted(() => ({
  grammar: vi.fn(async () => ({ default: [] })),
  theme: vi.fn(async () => ({ default: {} })),
}))

vi.mock("shiki/langs", () => ({ bundledLanguages: { ts: grammar } }))
vi.mock("shiki/themes", () => ({ bundledThemes: { light: theme } }))
vi.mock("~/atoms/settings/ui", () => ({ useUISettingKey: () => false }))
vi.mock("~/lib/client", () => ({ ipcServices: undefined }))
vi.mock("../../button/CopyButton", () => ({ CopyButton: () => null }))
vi.mock("../constants", () => ({ getLanguageIcon: () => null }))
vi.mock("./hooks", () => ({ useShikiDefaultTheme: () => "light" }))
vi.mock("./shared", () => ({
  shikiTransformers: [],
  shiki: {
    getLoadedLanguages: () => [],
    getLoadedThemes: () => [],
    loadLanguage: vi.fn(),
    loadTheme: vi.fn(),
    codeToHtml: () => "<pre>highlighted</pre>",
  },
}))

test("shares concurrent imports and retries a failed grammar without losing the code", async () => {
  vi.stubGlobal("React", React)
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  const container = document.createElement("div")
  const root = createRoot(container)
  const render = (key: string) =>
    act(async () => {
      root.render(
        <div key={key}>
          <ShikiHighLighter language="ts" code="first" />
          <ShikiHighLighter language="ts" code="second" />
        </div>,
      )
    })
  try {
    grammar.mockRejectedValueOnce(new Error("offline"))
    await render("offline")
    expect(grammar).toHaveBeenCalledTimes(1)
    expect(theme).toHaveBeenCalledTimes(1)
    expect(container.textContent).toBe("firstsecond")
    await render("online")
    expect(grammar).toHaveBeenCalledTimes(2)
    expect(container.textContent).toContain("highlighted")
  } finally {
    await act(() => root.unmount())
    vi.unstubAllGlobals()
  }
})
