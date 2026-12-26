export type BotLevel = {
  id: string
  name: string
  skill: number
  depth?: number
  movetime?: number
}

export const BOT_LEVELS: BotLevel[] = [
  { id: 'yeni', name: 'Yeni başlayan', skill: 0, depth: 1 },
  { id: 'kolay', name: 'Kolay', skill: 3, depth: 3 },
  { id: 'orta', name: 'Orta', skill: 8, depth: 6 },
  { id: 'zor', name: 'Zor', skill: 14, depth: 10 },
  { id: 'usta', name: 'Usta', skill: 20, movetime: 1500 },
]
