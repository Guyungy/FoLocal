import { ELECTRON_BUILD } from "@follow/shared/constants"
import { cn } from "@follow/utils/utils"
import type { FC } from "react"
import { useEffect, useMemo, useState } from "react"
import type { BundledLanguage, BundledTheme } from "shiki"
import { bundledLanguages } from "shiki/langs"
import { bundledThemes } from "shiki/themes"

import { useUISettingKey } from "~/atoms/settings/ui"
import { ipcServices } from "~/lib/client"

import { CopyButton } from "../../button/CopyButton"
import { getLanguageIcon } from "../constants"
import { useShikiDefaultTheme } from "./hooks"
import { shiki, shikiTransformers } from "./shared"
import styles from "./shiki.module.css"

export interface ShikiProps {
  language: string | undefined
  code: string

  attrs?: string
  className?: string

  transparent?: boolean
  showCopy?: boolean

  theme?: string
}

// Multiple code blocks can request the same grammar or theme before the first import finishes.
const pending = new Map<string, Promise<void>>()

function loadOnce(key: string, load: () => Promise<void>) {
  const existing = pending.get(key)
  if (existing) return existing
  const task = load().finally(() => pending.delete(key))
  pending.set(key, task)
  return task
}

function loadLanguage(language: string) {
  if (!Object.hasOwn(bundledLanguages, language) || shiki.getLoadedLanguages().includes(language))
    return
  return loadOnce(`lang:${language}`, async () => {
    await shiki.loadLanguage(await bundledLanguages[language as BundledLanguage]())
  })
}

function loadTheme(theme: string) {
  if (!Object.hasOwn(bundledThemes, theme) || shiki.getLoadedThemes().includes(theme)) return
  return loadOnce(`theme:${theme}`, async () => {
    await shiki.loadTheme(await bundledThemes[theme as BundledTheme]())
  })
}

export const ShikiHighLighter: FC<ShikiProps> = (props) => {
  const { code, language, className, theme: overrideTheme } = props
  const guessCodeLanguage = useUISettingKey("guessCodeLanguage")
  const [guess, setGuess] = useState<{ code: string; language: string }>()
  const currentLanguage =
    language || (guessCodeLanguage && guess?.code === code && guess.language) || "plaintext"

  useEffect(() => {
    if (!guessCodeLanguage || language || !ELECTRON_BUILD) return
    let cancelled = false
    ipcServices?.reader.detectCodeStringLanguage({ codeString: code }).then(
      (result) => {
        if (!cancelled && result && Object.hasOwn(bundledLanguages, result.languageId))
          setGuess({ code, language: result.languageId })
      },
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [code, guessCodeLanguage, language])

  const [loaded, setLoaded] = useState(false)
  const codeTheme = useShikiDefaultTheme(overrideTheme)

  useEffect(() => {
    let cancelled = false
    setLoaded(false)
    Promise.all([loadLanguage(currentLanguage), loadTheme(codeTheme)]).then(
      () => {
        if (!cancelled) setLoaded(true)
      },
      // Leave the plain text fallback visible if an optional chunk cannot load.
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [codeTheme, currentLanguage])

  if (!loaded) {
    return (
      <pre className={cn("bg-transparent", className)}>
        <code>{code}</code>
      </pre>
    )
  }
  return <ShikiCode {...props} language={currentLanguage} codeTheme={codeTheme} />
}

const ShikiCode: FC<
  ShikiProps & {
    codeTheme: string
  }
> = ({ code, language, codeTheme, className, transparent, showCopy = true }) => {
  const rendered = useMemo(() => {
    try {
      return shiki.codeToHtml(code, {
        lang: language!,
        themes: {
          dark: codeTheme,
          light: codeTheme,
        },
        transformers: shikiTransformers,
      })
    } catch {
      return null
    }
  }, [code, language, codeTheme])

  if (!rendered) {
    return (
      <pre className={className}>
        <code>{code}</code>
      </pre>
    )
  }

  return (
    <div
      className={cn(
        "group relative my-4 overflow-hidden rounded-lg border backdrop-blur-sm",
        styles["shiki-wrapper"],
        transparent ? styles["transparent"] : null,
        className,
      )}
      style={{
        borderColor: "hsl(var(--fo-a) / 0.3)",
        backgroundColor: "hsl(var(--fo-background) / 0.6)",
      }}
    >
      {/* Inner subtle glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          background: "radial-gradient(circle at 50% 0%, hsl(var(--fo-a) / 0.03), transparent 50%)",
        }}
      />

      {/* Compact Header */}
      <div
        className="relative flex items-center justify-between border-b py-0 pl-3 pr-1"
        style={{
          borderColor: "hsl(var(--fo-a) / 0.3)",
          backgroundColor: "hsl(var(--fo-a) / 0.05)",
        }}
      >
        {language === "plaintext" ? (
          <div className="h-4" />
        ) : (
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase text-accent">
            <span className="center [&_svg]:size-3.5">{getLanguageIcon(language)}</span>
            <span>{language}</span>
          </div>
        )}

        <CopyButton
          variant="outline"
          value={code}
          className={cn(
            "scale-90 !bg-transparent transition-opacity duration-200",
            showCopy ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />
      </div>

      {/* Code content */}
      <div className="relative">
        <div
          dangerouslySetInnerHTML={{ __html: rendered }}
          data-language={language}
          className="relative"
        />
      </div>
    </div>
  )
}
