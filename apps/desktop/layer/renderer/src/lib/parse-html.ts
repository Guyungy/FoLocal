import { MemoedDangerousHTMLStyle } from "@follow/components/common/MemoedDangerousHTMLStyle.jsx"
import { Checkbox } from "@follow/components/ui/checkbox/index.jsx"
import { LazyKateX } from "@follow/components/ui/katex/lazy.js"
import type { SpotlightRule } from "@follow/shared/spotlight"
import { applySpotlightToHast, parseHtml as parseHtmlGeneral } from "@follow/utils/html"
import type { Element, Root } from "hast"
import type { Components } from "hast-util-to-jsx-runtime"
import { createElement } from "react"

import { ShadowDOM } from "~/components/common/ShadowDOM"
import { ShikiHighLighter } from "~/components/ui/code-highlighter"
import { MarkdownBlockImage, MarkdownLink, MarkdownP } from "~/components/ui/markdown/renderers"
import { useIsInParagraphContext } from "~/components/ui/markdown/renderers/ctx"
import { createHeadingRenderer } from "~/components/ui/markdown/renderers/Heading"
import { MarkdownInlineImage } from "~/components/ui/markdown/renderers/InlineImage"
import { Media } from "~/components/ui/media/Media"

const youtubeEmbedRegex = /^https:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)\/embed\//

function markInlineImage(node?: Element) {
  for (const item of node?.children ?? []) {
    if (item.type === "element" && item.tagName === "img") {
      item.properties.inline = true
    }
  }
}

export const parseHtml = (
  content: string,
  options?: Partial<{
    renderInlineStyle: boolean
    noMedia?: boolean
    spotlightRules?: SpotlightRule[]
    hastTransform?: (tree: Root) => void
    coverImageUrl?: string
    baseUrl?: string
  }>,
) => {
  const spotlightRules = options?.spotlightRules
  const hastTransform = options?.hastTransform

  return parseHtmlGeneral(content, {
    ...options,
    hastTransform:
      spotlightRules?.length || hastTransform
        ? (tree) => {
            if (spotlightRules?.length) {
              applySpotlightToHast(tree, spotlightRules)
            }

            hastTransform?.(tree)
          }
        : undefined,
    components: {
      a: ({ node, ...props }) => {
        // markInlineImage(node)
        return createElement(MarkdownLink, { ...props, className: "text-accent" } as any)
      },
      img: Img,

      h1: ({ ref, ...props }) => {
        markInlineImage(props.node)
        return createHeadingRenderer(1)(props)
      },
      h2: ({ ref, ...props }) => {
        markInlineImage(props.node)
        return createHeadingRenderer(2)(props)
      },
      h3: ({ ref, ...props }) => {
        markInlineImage(props.node)
        return createHeadingRenderer(3)(props)
      },
      h4: ({ ref, ...props }) => {
        markInlineImage(props.node)
        return createHeadingRenderer(4)(props)
      },
      h5: ({ ref, ...props }) => {
        markInlineImage(props.node)
        return createHeadingRenderer(5)(props)
      },
      h6: ({ ref, ...props }) => {
        markInlineImage(props.node)
        return createHeadingRenderer(6)(props)
      },
      style: Style,

      video: ({ node, ...props }) => {
        const sourceElement = Array.isArray(props.children)
          ? props.children.find((i) => i.type === "source")
          : // Children is only the source element
            props.children &&
              typeof props.children === "object" &&
              "type" in props.children &&
              props.children.type === "source"
            ? props.children
            : null

        const src = props.src || sourceElement?.props.src
        return createElement(Media, {
          ...props,
          popper: true,
          type: "video",
          previewImageUrl: props.poster,
          src,
        })
      },

      p: ({ node, ref, ...props }) => {
        if (node && node.children.length !== 1) markInlineImage(node)
        return createElement(MarkdownP, props, props.children)
      },
      span: ({ node, ...props }) => {
        markInlineImage(node)
        return createElement("span", props, props.children)
      },
      b: ({ node, ...props }) => {
        markInlineImage(node)
        return createElement("b", props, props.children)
      },
      i: ({ node, ...props }) => {
        markInlineImage(node)
        return createElement("i", props, props.children)
      },
      // @ts-ignore
      math: Math,
      hr: ({ node, ...props }) =>
        createElement("hr", {
          ...props,
          className: tw`scale-x-50`,
        }),
      input: ({ node, ...props }) => {
        if (props.type === "checkbox") {
          return createElement(Checkbox, {
            ...props,
            disabled: false,
            className: tw`pointer-events-none mr-2`,
          } as any)
        }
        return createElement("input", props)
      },
      iframe: ({ node, ...props }) => {
        const { width, height, src, referrerPolicy, ...rest } = props

        // Apply security sandbox attributes and responsive styling
        return createElement("iframe", {
          ...rest,
          src,
          width: width || "100%",
          height: height || "315",
          className: "max-w-full rounded",
          sandbox: "allow-scripts allow-same-origin allow-popups allow-forms",
          allowFullScreen: true,
          loading: "lazy",
          // Avoid YouTube Error 153 https://developers.google.com/youtube/terms/required-minimum-functionality#embedded-player-api-client-identity
          ...(typeof src === "string" &&
            youtubeEmbedRegex.test(src) && {
              referrerPolicy:
                !referrerPolicy ||
                referrerPolicy === "no-referrer" ||
                referrerPolicy === "same-origin"
                  ? "strict-origin-when-cross-origin"
                  : referrerPolicy,
            }),
          style: {
            aspectRatio: width && height ? `${width} / ${height}` : "16 / 9",
            ...rest.style,
          },
        })
      },
      pre: ({ node, ...props }) => {
        if (!props.children) return null

        if (!node) return createElement("pre", props, props.children)
        const code = node.children.find(
          (child): child is Element => child.type === "element" && child.tagName === "code",
        )
        const classes = code?.properties.className
        const codeClasses = Array.isArray(classes) ? classes.join(" ") : classes
        const language =
          `${codeClasses ?? ""} ${props.className ?? ""}`.match(/(?:^|\s)language-(\S+)/)?.[1] ?? ""
        const codeString = extractCodeFromHtml(code ?? node)
        if (!codeString) return createElement("pre", props, props.children)
        // Workaround for Hugo's code block
        // Code line number in Hugo will render inside <pre> tag
        const isLineNumberInHugo = codeString.slice(0, 15).split(" ").join("").startsWith("1\n2\n3")

        return createElement(ShikiHighLighter, {
          code: codeString.trimEnd(),
          language: language.toLowerCase(),
          showCopy: !isLineNumberInHugo,
        })
      },
      figure: ({ node, ...props }) =>
        createElement(
          "figure",
          {
            className: "max-w-full",
          },
          props.children,
        ),
      table: ({ node, ...props }) =>
        createElement(
          "div",
          {
            className: "w-full overflow-x-auto",
          },

          createElement("table", {
            ...props,
            className: tw`w-full my-0`,
          }),
        ),
      td: ({ node, ...props }) =>
        // Workaround for Hugo's table code
        createElement("td", { ...props, className: tw`p-0` }, props.children),
    },
  })
}

const Img: Components["img"] = ({ node, ...props }) => {
  const nextProps = {
    ...props,
    preferOrigin: true,
    proxy: { height: 0, width: 700 },
  }
  const widthPx = Number.parseInt(props.width as string)

  return createElement(
    node?.properties.inline && (Number.isNaN(widthPx) || widthPx < 600)
      ? MarkdownInlineImage
      : MarkdownBlockImage,
    nextProps,
  )
}

// Read the sanitized tree directly. Re-rendering JSX to HTML would load React's server renderer.
export function extractCodeFromHtml(source: string | Element) {
  const root = typeof source === "string" ? parseHtmlGeneral(source).hastTree : source
  const lines: string[] = []
  let nestedSpans = false
  let hasBreak = false
  const readText = (node: Root | Element): string => {
    const start = lines.length
    let text = ""
    for (const child of node.children) {
      if (child.type === "text") text += child.value
      if (child.type !== "element") continue
      if (child.tagName === "br") hasBreak = true
      if (child.tagName === "span" && node.type === "element" && node.tagName === "span")
        nestedSpans = true
      text += readText(child)
    }
    // Some publishers wrap each line in several nested divs. Count only the innermost ones.
    if (node.type === "element" && node.tagName === "div" && start === lines.length)
      lines.push(text)
    return text
  }
  const pre =
    root.type === "root" &&
    root.children.find(
      (child): child is Element => child.type === "element" && child.tagName === "pre",
    )
  const text = readText(pre || root)
  if (lines.length) return `${lines.join("\n")}\n`
  return nestedSpans && !hasBreak ? `${text}\n` : text
}

const Style: Components["style"] = ({ node, ...props }) => {
  const isShadowDOM = ShadowDOM.useIsShadowDOM()

  if (isShadowDOM && typeof props.children === "string") {
    return createElement(
      MemoedDangerousHTMLStyle,
      null,
      props.children.replaceAll(/html|body/g, "#shadow-html"),
    )
  }
  return null
}

const Math = ({ node }) => {
  const annotation = node.children.at(-1)

  const isInParagraph = useIsInParagraphContext()
  if (!annotation) return null
  const latex = annotation.value

  return createElement(LazyKateX, {
    children: latex,
    mode: isInParagraph ? "inline" : "display",
  })
}
