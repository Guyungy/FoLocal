import * as React from "react"
import { act, StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { expect, test, vi } from "vitest"

import { ShadowDOM } from "./ShadowDOM"

vi.mock("@follow/hooks", () => ({ useIsDark: () => false }))
vi.mock("~/atoms/settings/ui", () => ({ useUISettingKeys: () => ["", false, "orange"] }))
vi.mock("~/hooks/biz/useReduceMotion", () => ({ useReduceMotion: () => false }))

function Child() {
  return <button>{ShadowDOM.useIsShadowDOM() ? "inside" : "outside"}</button>
}

test("keeps one copy of each stylesheet and preserves shadow context in strict mode", async () => {
  vi.stubGlobal("React", React)
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true)
  const container = document.createElement("div")
  const root = createRoot(container)
  const link = document.createElement("link")
  link.rel = "stylesheet"
  Object.defineProperty(link, "sheet", {
    value: { cssRules: [{ cssText: ".test { color: red; }" }] },
  })
  const inline = [document.createElement("style"), document.createElement("style")]
  const render = (inject: boolean) =>
    act(() => {
      root.render(
        <StrictMode>
          <ShadowDOM injectHostStyles={inject}>
            <Child />
          </ShadowDOM>
        </StrictMode>,
      )
    })
  try {
    document.head.append(link)
    await render(true)
    const shadow = container.firstElementChild!.shadowRoot!
    expect(shadow.querySelector("button")?.textContent).toBe("inside")
    expect(shadow.querySelector("style[data-href]")?.textContent).toContain(".test")
    await act(async () => {
      document.head.append(...inline)
      inline[0]!.textContent = ".inline { color: blue; }"
    })
    expect(shadow.querySelectorAll("style[data-href]")).toHaveLength(1)
    expect(shadow.textContent).toContain(".inline")
    await render(false)
    expect(shadow.querySelectorAll("style")).toHaveLength(0)
    expect(shadow.querySelector("button")?.textContent).toBe("inside")
  } finally {
    await act(() => root.unmount())
    link.remove()
    for (const style of inline) style.remove()
    vi.unstubAllGlobals()
  }
})
