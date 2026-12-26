import { render, screen } from '@testing-library/react'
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
    expect(screen.getByRole('heading', { name: 'Bot' })).toBeInTheDocument()
    expect(screen.getByText('Yakında')).toBeInTheDocument()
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
})
