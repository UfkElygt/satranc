type BadgeGlyphProps = {
  symbol: string
}

/**
 * Renders a crisp, optically centered vector glyph for chess move badges
 * ('!!', '!', '?!', '?', '??', '✓', '✕') while keeping the symbol text
 * accessible in a screen-reader-only span.
 */
export function BadgeGlyph({ symbol }: BadgeGlyphProps) {
  return (
    <>
      <svg
        className="badge-glyph-svg"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        {renderGlyphPaths(symbol)}
      </svg>
      <span className="sr-only">{symbol}</span>
    </>
  )
}

function renderGlyphPaths(symbol: string) {
  switch (symbol) {
    case '!!':
      return (
        <>
          <line
            x1="8.8"
            y1="5.4"
            x2="8.8"
            y2="13.5"
            stroke="#ffffff"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="8.8" cy="18.1" r="1.65" fill="#ffffff" />
          <line
            x1="15.2"
            y1="5.4"
            x2="15.2"
            y2="13.5"
            stroke="#ffffff"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx="15.2" cy="18.1" r="1.65" fill="#ffffff" />
        </>
      )
    case '!':
      return (
        <>
          <line
            x1="12"
            y1="5.2"
            x2="12"
            y2="13.6"
            stroke="#ffffff"
            strokeWidth="3.1"
            strokeLinecap="round"
          />
          <circle cx="12" cy="18.3" r="1.8" fill="#ffffff" />
        </>
      )
    case '?!':
      return (
        <>
          <path
            d="M5.6 8.3a2.9 2.65 0 1 1 4.45 2.2c-1.05.75-1.65 1.35-1.65 2.55"
            stroke="#ffffff"
            strokeWidth="2.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="8.4" cy="18.1" r="1.5" fill="#ffffff" />
          <line
            x1="16.6"
            y1="5.5"
            x2="16.6"
            y2="13.4"
            stroke="#ffffff"
            strokeWidth="2.65"
            strokeLinecap="round"
          />
          <circle cx="16.6" cy="18.1" r="1.55" fill="#ffffff" />
        </>
      )
    case '?':
      return (
        <>
          <path
            d="M8.7 8.5a3.45 3.1 0 1 1 5.35 2.6c-1.3.9-2.05 1.6-2.05 2.85"
            stroke="#ffffff"
            strokeWidth="2.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="18.3" r="1.75" fill="#ffffff" />
        </>
      )
    case '??':
      return (
        <>
          <path
            d="M4.8 8.3a2.75 2.55 0 1 1 4.25 2.15c-.95.7-1.5 1.25-1.5 2.45"
            stroke="#ffffff"
            strokeWidth="2.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="7.55" cy="18.1" r="1.45" fill="#ffffff" />
          <path
            d="M13.6 8.3a2.75 2.55 0 1 1 4.25 2.15c-.95.7-1.5 1.25-1.5 2.45"
            stroke="#ffffff"
            strokeWidth="2.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16.35" cy="18.1" r="1.45" fill="#ffffff" />
        </>
      )
    case '✓':
      return (
        <path
          d="M6.2 12.6L10.2 16.6L17.8 8.2"
          stroke="#ffffff"
          strokeWidth="3.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )
    case '✕':
      return (
        <>
          <line
            x1="7.6"
            y1="7.6"
            x2="16.4"
            y2="16.4"
            stroke="#ffffff"
            strokeWidth="3.1"
            strokeLinecap="round"
          />
          <line
            x1="16.4"
            y1="7.6"
            x2="7.6"
            y2="16.4"
            stroke="#ffffff"
            strokeWidth="3.1"
            strokeLinecap="round"
          />
        </>
      )
    default:
      return (
        <text
          x="12"
          y="16"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="12"
          fontWeight="800"
        >
          {symbol}
        </text>
      )
  }
}
