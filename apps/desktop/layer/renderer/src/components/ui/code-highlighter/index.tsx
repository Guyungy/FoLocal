import { lazy, memo, Suspense } from "react"

import type { ShikiProps } from "./shiki"

export type { ShikiProps }

const Highlighter = lazy(() =>
  import("./shiki").then(({ ShikiHighLighter }) => ({ default: ShikiHighLighter })),
)

export function ShikiHighLighter(props: ShikiProps) {
  return (
    <Suspense
      fallback={
        <pre className={props.className}>
          <code>{props.code}</code>
        </pre>
      }
    >
      <Highlighter {...props} />
    </Suspense>
  )
}

export const MemoizedShikiCode = memo(ShikiHighLighter)
