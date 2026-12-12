import { MemoedDangerousHTMLStyle } from "@follow/components/common/MemoedDangerousHTMLStyle.js"
import { useIsDark } from "@follow/hooks"
import { getAccentColorValue } from "@follow/shared/settings/constants"
import { hexToHslString } from "@follow/utils"
import { nanoid } from "nanoid"
import type { ComponentPropsWithoutRef, FC, ReactNode } from "react"
import { createContext, use, useCallback, useLayoutEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"

import { useUISettingKeys } from "~/atoms/settings/ui"
import { useReduceMotion } from "~/hooks/biz/useReduceMotion"
import { buildAppFontFamily } from "~/lib/font-family"
import type { TextSelectionEvent } from "~/lib/simple-text-selection"
import { addTextSelectionListener } from "~/lib/simple-text-selection"

const ShadowDOMContext = createContext(false)
const styleKeys = new WeakMap<Element, string>()
const linkedStyles = new WeakMap<CSSStyleSheet, string>()

function cloneStylesElement() {
  const styles: ReactNode[] = []
  for (const element of document.head.querySelectorAll<HTMLStyleElement | HTMLLinkElement>(
    "style, link[rel=stylesheet]",
  )) {
    let css = element.textContent ?? ""
    let href: string | undefined
    if (element instanceof HTMLLinkElement) {
      const { sheet } = element
      if (!sheet || sheet.disabled) continue
      href = element.href
      try {
        css =
          linkedStyles.get(sheet) ?? Array.from(sheet.cssRules, (rule) => rule.cssText).join("\n")
        linkedStyles.set(sheet, css)
      } catch {
        // Cross-origin sheets may not expose their rules.
        continue
      }
    }
    const key = styleKeys.get(element) ?? nanoid(8)
    styleKeys.set(element, key)
    styles.push(
      <MemoedDangerousHTMLStyle key={key} data-href={href}>
        {css}
      </MemoedDangerousHTMLStyle>,
    )
  }
  return styles
}

type ShadowDOMProps = ComponentPropsWithoutRef<"div"> & {
  injectHostStyles?: boolean
  textSelectionEnabled?: boolean
  onTextSelect?: (event: TextSelectionEvent) => void
  onSelectionClear?: () => void
}

export const ShadowDOM: FC<ShadowDOMProps> & { useIsShadowDOM: () => boolean } = ({
  children,
  injectHostStyles = true,
  textSelectionEnabled = false,
  onTextSelect,
  onSelectionClear,
  ...rest
}) => {
  const [root, setRoot] = useState<ShadowRoot | null>(null)
  const attach = useCallback((host: HTMLDivElement | null) => {
    if (host) setRoot(host.shadowRoot ?? host.attachShadow({ mode: "open" }))
  }, [])
  const [styles, setStyles] = useState<ReactNode[]>([])

  useLayoutEffect(() => {
    if (!root || !textSelectionEnabled || !onTextSelect) return
    return addTextSelectionListener(root, onTextSelect, onSelectionClear)
  }, [textSelectionEnabled, onTextSelect, onSelectionClear, root])

  useLayoutEffect(() => {
    if (!injectHostStyles) return
    const refresh = () => setStyles(cloneStylesElement())
    const onLoad = (event: Event) => {
      if (event.target instanceof HTMLLinkElement && event.target.rel === "stylesheet") refresh()
    }
    const observer = new MutationObserver(refresh)
    observer.observe(document.head, { childList: true, subtree: true, characterData: true })
    document.head.addEventListener("load", onLoad, true)
    refresh()
    return () => {
      observer.disconnect()
      document.head.removeEventListener("load", onLoad, true)
    }
  }, [injectHostStyles])

  const dark = useIsDark()
  const reduceMotion = useReduceMotion()
  const [uiFont, usePointerCursor, accentColor] = useUISettingKeys([
    "uiFontFamily",
    "usePointerCursor",
    "accentColor",
  ])
  const hostStyle = useMemo(
    () => ({
      fontFamily: buildAppFontFamily(uiFont),
      "--pointer": usePointerCursor ? "pointer" : "default",
      "--fo-a": hexToHslString(getAccentColorValue(accentColor)[dark ? "dark" : "light"]),
    }),
    [uiFont, usePointerCursor, accentColor, dark],
  )

  return (
    <div {...rest} ref={attach}>
      {root &&
        createPortal(
          <ShadowDOMContext value={true}>
            <div
              style={hostStyle}
              id="shadow-html"
              data-motion-reduce={reduceMotion}
              data-theme={dark ? "dark" : "light"}
              className="font-theme"
            >
              {injectHostStyles && styles}
              {children}
            </div>
          </ShadowDOMContext>,
          root,
        )}
    </div>
  )
}

ShadowDOM.useIsShadowDOM = () => use(ShadowDOMContext)
