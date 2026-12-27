import type { Puzzle } from './types'

type FetchLike = (url: string) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>

/**
 * Loads the curated puzzle dataset from public/puzzles.json.
 */
export async function loadPuzzles(fetchFn: FetchLike = fetch): Promise<Puzzle[]> {
  const response = await fetchFn(`${import.meta.env.BASE_URL}puzzles.json`)
  if (!response.ok) {
    throw new Error(`Bulmacalar yüklenemedi (${response.status})`)
  }
  return (await response.json()) as Puzzle[]
}
