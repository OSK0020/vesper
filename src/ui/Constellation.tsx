import { memo } from 'react'

// The paths share a viewBox so a chart can shrink into the space left by the board name.
const charts = [
  [
    [6, 31],
    [27, 22],
    [41, 24],
    [60, 11],
    [77, 18],
    [94, 9],
    [110, 27],
    [77, 18],
  ],
  [
    [7, 14],
    [29, 31],
    [51, 10],
    [75, 26],
    [94, 21],
    [111, 7],
  ],
  [
    [8, 34],
    [25, 17],
    [41, 25],
    [69, 10],
    [92, 16],
    [83, 31],
    [69, 10],
    [52, 6],
  ],
  [
    [8, 12],
    [28, 17],
    [48, 30],
    [72, 22],
    [93, 30],
    [109, 15],
    [84, 7],
    [72, 22],
  ],
  [
    [7, 27],
    [30, 10],
    [46, 20],
    [73, 14],
    [94, 31],
    [109, 22],
  ],
  [
    [8, 20],
    [29, 30],
    [45, 9],
    [64, 23],
    [87, 19],
    [107, 32],
    [87, 19],
    [97, 7],
  ],
] as const satisfies readonly (readonly [number, number][])[]

const chartForIcon = new Map(Object.entries({ star: 0, palette: 1, code: 2, sparkles: 3, play: 4, book: 5 }))

export const Constellation = memo(function Constellation({
  icon,
  seed = icon,
}: {
  icon: string
  seed?: string
}) {
  const index =
    chartForIcon.get(icon) ??
    Array.from(seed).reduce((sum, char) => sum + char.charCodeAt(0), 0) % charts.length
  const points = charts[index] ?? charts[0]
  return (
    <span className="constellation" aria-hidden="true">
      <svg viewBox="0 0 118 42" fill="currentColor">
        <path
          opacity=".5"
          d="M16 5h1v1h-1zm27 32h1v1h-1zm34-3h1v1h-1zm-17-31h1v1h-1zm49 16h1v1h-1zM4 20h1v1H4z"
        />
        <polyline
          points={points.join(' ')}
          fill="none"
          stroke="currentColor"
          strokeWidth=".8"
          opacity=".46"
        />
        {points.map(([x, y], i) =>
          i === 3 || i === 1 ? (
            <path
              key={i}
              className="nova"
              transform={`translate(${x} ${y}) scale(${i === 3 ? 1 : 0.65})`}
              d="M0-5C.6-1.2 1.2-.6 5 0 1.2.6.6 1.2 0 5-.6 1.2-1.2.6-5 0-1.2-.6-.6-1.2 0-5Z"
            />
          ) : (
            <circle key={i} cx={x} cy={y} r={i % 2 ? 1.65 : 1.35} />
          ),
        )}
      </svg>
    </span>
  )
})
