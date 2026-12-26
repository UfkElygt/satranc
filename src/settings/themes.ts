export type BoardTheme = {
  id: string
  name: string
  light: string
  dark: string
}

export type HighlightColor = {
  id: string
  name: string
  color: string
}

export const BOARD_THEMES: BoardTheme[] = [
  { id: 'yesil', name: 'Yeşil', light: '#ebecd0', dark: '#739552' },
  { id: 'ahsap', name: 'Ahşap', light: '#f0d9b5', dark: '#b58863' },
  { id: 'mavi', name: 'Mavi', light: '#dee3e6', dark: '#8ca2ad' },
  { id: 'gri', name: 'Gri', light: '#e0e0e0', dark: '#9e9e9e' },
  { id: 'mor', name: 'Mor', light: '#e8e0f0', dark: '#9077b0' },
  { id: 'koyu', name: 'Koyu', light: '#779556', dark: '#3d3d3d' },
]

export const HIGHLIGHT_COLORS: HighlightColor[] = [
  { id: 'sari', name: 'Sarı', color: 'rgba(255,255,51,0.5)' },
  { id: 'mavi', name: 'Mavi', color: 'rgba(80,160,255,0.5)' },
  { id: 'yesil', name: 'Yeşil', color: 'rgba(110,210,90,0.5)' },
  { id: 'kirmizi', name: 'Kırmızı', color: 'rgba(235,80,80,0.5)' },
  { id: 'mor', name: 'Mor', color: 'rgba(170,110,230,0.5)' },
]
