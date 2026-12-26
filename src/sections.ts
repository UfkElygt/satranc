export type Section =
  | 'ogren'
  | 'bulmaca'
  | 'bot'
  | 'arkadas'
  | 'analiz'
  | 'ayarlar'

export const SECTIONS: ReadonlyArray<{ id: Section; label: string }> = [
  { id: 'ogren', label: 'Öğren' },
  { id: 'bulmaca', label: 'Bulmacalar' },
  { id: 'bot', label: 'Bot' },
  { id: 'arkadas', label: 'Arkadaş' },
  { id: 'analiz', label: 'Analiz' },
  { id: 'ayarlar', label: 'Ayarlar' },
]
