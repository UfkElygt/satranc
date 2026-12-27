import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { SettingsProvider } from '../settings/SettingsContext'
import { SettingsPage } from './SettingsPage'

function renderSettingsPage() {
  return render(
    <SettingsProvider>
      <SettingsPage />
    </SettingsProvider>,
  )
}

describe('SettingsPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('clicking Mavi theme persists', async () => {
    const user = userEvent.setup()
    renderSettingsPage()

    const themeGroup = screen.getByRole('group', { name: 'Tahta teması' })
    const maviThemeBtn = within(themeGroup).getByRole('button', { name: 'Mavi' })
    await user.click(maviThemeBtn)

    const raw = localStorage.getItem('satranc.ayarlar')
    expect(raw).not.toBeNull()
    expect(raw).toContain('"boardTheme":"mavi"')
    expect(maviThemeBtn).toHaveAttribute('aria-pressed', 'true')

    const dotsCheckbox = screen.getByRole('checkbox', {
      name: 'Gidilebilecek kareleri göster',
    })
    expect(dotsCheckbox).toBeChecked()
    await user.click(dotsCheckbox)
    expect(dotsCheckbox).not.toBeChecked()
    expect(JSON.parse(localStorage.getItem('satranc.ayarlar')!)).toMatchObject({
      boardTheme: 'mavi',
      showMoveDots: false,
    })
  })

  it('clicking highlight color and coordinates toggle persists and updates preview', async () => {
    const user = userEvent.setup()
    const { container } = renderSettingsPage()

    const highlightGroup = screen.getByRole('group', { name: 'Vurgu rengi' })
    const kirmiziBtn = within(highlightGroup).getByRole('button', { name: 'Kırmızı' })
    await user.click(kirmiziBtn)
    expect(kirmiziBtn).toHaveAttribute('aria-pressed', 'true')

    const themeGroup = screen.getByRole('group', { name: 'Tahta teması' })
    await user.click(within(themeGroup).getByRole('button', { name: 'Ahşap' }))

    // Light square a8 in react-chessboard has backgroundColor rgb(240, 217, 181) (#f0d9b5)
    const a8Square = container.querySelector('[data-square="a8"]')
    expect(a8Square).not.toBeNull()
    expect(a8Square).toHaveStyle({ backgroundColor: '#f0d9b5' })

    const coordsCheckbox = screen.getByRole('checkbox', {
      name: 'Koordinatları göster',
    })
    expect(coordsCheckbox).toBeChecked()
    expect(within(container.querySelector('[data-square="a1"]')!).getByText('a')).toBeInTheDocument()

    await user.click(coordsCheckbox)
    expect(coordsCheckbox).not.toBeChecked()
    expect(within(container.querySelector('[data-square="a1"]')!).queryByText('a')).not.toBeInTheDocument()

    expect(JSON.parse(localStorage.getItem('satranc.ayarlar')!)).toEqual({
      boardTheme: 'ahsap',
      highlight: 'kirmizi',
      showMoveDots: true,
      showCoordinates: false,
      soundEnabled: true,
    })
  })

  it('toggles Ses efektleri checkbox and persists soundEnabled', async () => {
    const user = userEvent.setup()
    renderSettingsPage()

    const soundCheckbox = screen.getByRole('checkbox', {
      name: 'Ses efektleri',
    })
    expect(soundCheckbox).toBeChecked()

    await user.click(soundCheckbox)
    expect(soundCheckbox).not.toBeChecked()
    expect(JSON.parse(localStorage.getItem('satranc.ayarlar')!)).toMatchObject({
      soundEnabled: false,
    })
  })
})
