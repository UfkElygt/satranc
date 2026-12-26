import { useEffect, useRef } from 'react'

export type MoveListProps = {
  sans: string[]
}

export function MoveList({ sans }: MoveListProps) {
  const listRef = useRef<HTMLOListElement | null>(null)

  useEffect(() => {
    const el = listRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [sans.length])

  const pairs: { moveNumber: number; white: string; black?: string }[] = []
  for (let i = 0; i < sans.length; i += 2) {
    pairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: sans[i],
      black: sans[i + 1],
    })
  }

  return (
    <ol ref={listRef} className="move-list" aria-label="Hamleler">
      {pairs.map(({ moveNumber, white, black }) => (
        <li key={moveNumber} className="move-row">
          <span className="move-number">{moveNumber}.</span>{' '}
          <span className="move-san">{white}</span>
          {black ? (
            <>
              {' '}
              <span className="move-san">{black}</span>
            </>
          ) : null}
        </li>
      ))}
    </ol>
  )
}
