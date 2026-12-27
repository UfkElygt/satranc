export type ThemeFilter = {
  id: string
  label: string
}

export const THEME_FILTERS: ThemeFilter[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'mateIn1', label: '1 hamlede mat' },
  { id: 'mateIn2', label: '2 hamlede mat' },
  { id: 'mateIn3', label: '3 hamlede mat' },
  { id: 'fork', label: 'Çatal' },
  { id: 'pin', label: 'Açmaz' },
  { id: 'skewer', label: 'Şiş' },
  { id: 'discoveredAttack', label: 'Açarak saldırı' },
  { id: 'hangingPiece', label: 'Korumasız taş' },
  { id: 'sacrifice', label: 'Feda' },
  { id: 'deflection', label: 'Saptırma' },
  { id: 'backRankMate', label: 'Arka sıra matı' },
  { id: 'promotion', label: 'Terfi' },
  { id: 'endgame', label: 'Oyunsonu' },
]
