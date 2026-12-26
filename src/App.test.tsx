import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App shell', () => {
  it('renders six sidebar items', () => {
    render(<App />)
    const labels = ['Öğren', 'Bulmacalar', 'Bot', 'Arkadaş', 'Analiz', 'Ayarlar']
    for (const label of labels) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
  })

  it('defaults to bot section', () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Bot' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(
      screen.getByRole('heading', { name: 'Bota karşı oyna' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Yeni başlayan' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Yakında')).not.toBeInTheDocument()
  })

  it('unbuilt section shows Yakında', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Bulmacalar' }))
    expect(screen.getByRole('button', { name: 'Bulmacalar' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('heading', { name: 'Bulmacalar' })).toBeInTheDocument()
    expect(screen.getByText(/Yakında/)).toBeInTheDocument()
  })

  it('navigates to Ayarlar settings page', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Ayarlar' }))
    expect(screen.getByRole('heading', { name: 'Ayarlar' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Tahta teması' })).toBeInTheDocument()
    expect(screen.queryByText('Yakında')).not.toBeInTheDocument()
  })

  it('theme change in Ayarlar reflects on Bot board', async () => {
    localStorage.clear()
    const user = userEvent.setup()
    const { container } = render(<App />)

    await user.click(screen.getByRole('button', { name: 'Ayarlar' }))
    const themeGroup = screen.getByRole('group', { name: 'Tahta teması' })
    await user.click(within(themeGroup).getByRole('button', { name: 'Mavi' }))
    await user.click(screen.getByRole('button', { name: 'Bot' }))

    const a8Square = container.querySelector('[data-square="a8"]')
    expect(a8Square).not.toBeNull()
    expect(a8Square).toHaveStyle({ backgroundColor: '#dee3e6' })
  })
})
