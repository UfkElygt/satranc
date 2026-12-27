export type Puzzle = {
  id: string
  fen: string
  moves: string[]
  rating: number
  themes: string[]
}

export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

export type PuzzleMove = {
  from: string
  to: string
  promotion?: PromotionPiece
}

export type PuzzleSession = {
  puzzle: Puzzle
  fen: string
  playerColor: 'w' | 'b'
  ply: number
  status: 'playing' | 'solved'
  mistakes: number
  lastMove: { from: string; to: string } | null
}

export type ThemeStat = {
  solved: number
  attempted: number
}

export type PuzzleProgress = {
  rating: number
  solvedIds: string[]
  streak: number
  themeStats: Record<string, ThemeStat>
}
