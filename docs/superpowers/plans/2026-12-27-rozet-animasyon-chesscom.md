# İyileştirmeler — Taş Üzeri Rozetler, Hamle Animasyonu ve Chess.com Oyun Analizi — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add chess.com-style move quality badges (`!!`, `!`, `?!`, `?`, `??`) directly on pieces/squares in `Analiz` and `Bulmacalar`, enable smooth 200ms piece-sliding animation for opponent/programmatic moves, and allow importing and analyzing games directly from Chess.com by username.

**Architecture:** Extend `<Board>` with an optional `squareBadge` overlay positioned on the top-right corner of the target square (respecting White/Black orientation) and enable `react-chessboard`'s built-in `showAnimations` (`200ms` slide) in runtime mode. Add `moveLabelBadge` in `src/analysis/classify.ts` consumed by `AnalysisPage`, and wire correct (`!!`) / wrong (`??`) badges in `PuzzlePage`. Add `src/analysis/chessCom.ts` calling Chess.com's public CORS-enabled PubAPI (`api.chess.com/pub/player/{username}/games/archives`) and render a compact `"Chess.com'dan getir"` picker inside `AnalysisPage`.

**Tech Stack:** Vite, React 19, TypeScript, chess.js 1.x, react-chessboard 5.x, Chess.com PubAPI (fetch), Vitest + Testing Library.

**Spec:** User feedback on Stages 1–3 (`docs/superpowers/specs/2026-12-26-satranc-design.md` extended with chess.com-style square badges, opponent move animation, and Chess.com game import).

## Global Constraints

- All UI copy is Turkish.
- Flat colors only: no `box-shadow`, `text-shadow`, or CSS gradients (except existing move-target radial dots in `squareStyles.ts`). Piece sliding uses `react-chessboard`'s subtle 200ms `transform` slide (`showAnimations: true`, `animationDurationInMs: 200`); no flashy CSS keyframe animations.
- Dark palette: background `#262421`, panel `#302e2b`, text `#e8e6e3`.
- Badge symbols & flat tones:
  - `'En iyi'` / doğru bulmaca hamlesi → `!!` (`tone: 'best'`, `#5c9a42`)
  - `'İyi'` → `!` (`tone: 'good'`, `#769656`)
  - `'Hatalı'` → `?!` (`tone: 'inaccuracy'`, `#c49a3a`)
  - `'Hata'` → `?` (`tone: 'mistake'`, `#d07a32`)
  - `'Büyük hata'` / yanlış bulmaca hamlesi → `??` (`tone: 'blunder'`, `#c84b4b`)
- Keep the large viewport-scaled board sizing intact.

## Review Focus

1. Board flipped to Black orientation → square badge must sit on the visually flipped square (`col = 7 - file`, `row = rank`), not the White-orientation coordinate. → Task 1 test `positions squareBadge accurately for white and black orientation`.
2. Wrong move in `PuzzlePage` → piece snaps back to origin, yet the `??` badge appears on the attempted destination square so the user immediately sees on the board that the move was wrong, and disappears on next move / hint / next puzzle. → Task 1 test in `PuzzlePage.test.tsx`.
3. Analysis `"Hamle öncesini göster"` toggled ON → `squareBadge` hides while viewing `fenBefore` (since the bad move hasn't been played on `fenBefore`), and reappears when toggled back to `fenAfter`. → Task 1 test in `AnalysisPage.test.tsx`.
4. Chess.com PGNs contain `{[%clk 0:09:58.2]}` clock comments and non-standard variant games (`chess960`, `bughouse`, etc.) → `parsePgnOrSans` must parse `[%clk ...]` PGNs cleanly and `fetchChessComGames` must skip non-standard (`rules !== 'chess'`) or unparseable games. → Task 2 tests.
5. Chess.com API 404 (unknown username), empty archives, or network error → clean Turkish messages (`'Kullanıcı bulunamadı.'`, `'Analiz edilebilir oyun bulunamadı.'`, `'Chess.com oyunları alınamadı.'`), no crash, and clicking a fetched game sets board orientation to the player's color. → Task 2 & Task 3 tests.

---

### Task 1: On-board move badges (`!!`, `!`, `?!`, `?`, `??`) and smooth piece animation

**Files:**
- Modify: `src/analysis/classify.ts`, `src/components/Board.tsx`, `src/pages/AnalysisPage.tsx`, `src/pages/PuzzlePage.tsx`, `src/styles.css`
- Test: `src/components/Board.test.tsx`, `src/pages/AnalysisPage.test.tsx`, `src/pages/PuzzlePage.test.tsx`

**Interfaces (Produces):**
- `src/analysis/classify.ts`:
  - `export type BadgeTone = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'`
  - `export function moveLabelBadge(label: MoveLabel): { symbol: string; tone: BadgeTone }` (`En iyi`→`!!`/`best`, `İyi`→`!`/`good`, `Hatalı`→`?!`/`inaccuracy`, `Hata`→`?`/`mistake`, `Büyük hata`→`??`/`blunder`).
- `src/components/Board.tsx`:
  - `export type SquareBadge = { square: string; symbol: string; label: string; tone: BadgeTone }`
  - `BoardProps`: add optional `squareBadge?: SquareBadge | null` and `animateMoves?: boolean` (default `import.meta.env.MODE !== 'test'`).
  - Pass `showAnimations: animateMoves` and `animationDurationInMs: 200` to `Chessboard` `options`.
  - Render `squareBadge` as a flat circular overlay (`data-testid="square-badge"`, `data-square={squareBadge.square}`, `aria-label={squareBadge.label}`) inside `.board-wrapper` positioned over the target square (`left: ${col * 12.5}%`, `top: ${row * 12.5}%`, `width: 12.5%`, `height: 12.5%`, `pointer-events: none`), badge tucked at top-right corner of the square (`top: 2px; right: 2px;`).
- `src/pages/AnalysisPage.tsx`:
  - When `selectedAnalyzedPly && !showBefore`, pass `squareBadge={{ square: selectedAnalyzedPly.played.to, ...moveLabelBadge(selectedAnalyzedPly.label), label: selectedAnalyzedPly.label }}` to `<Board />` (and `null` at ply 0 or when `showBefore` is `true`).
  - Prefix/show the badge symbol (`!!`, `!`, `?!`, `?`, `??`) in the detail card and move list badges alongside the Turkish label.
- `src/pages/PuzzlePage.tsx`:
  - Track `moveBadge: SquareBadge | null`:
    - On player `'correct'` or `'solved'` move: set `{ square: move.to, symbol: '!!', label: 'Doğru hamle', tone: 'best' }`. Clear when the opponent reply lands (unless `'solved'`, where it stays visible!).
    - On player `'wrong'` move: set `{ square: move.to, symbol: '??', label: 'Yanlış hamle', tone: 'blunder' }`. Clear on next player move, `'İpucu'`, `'Çözümü göster'`, `'Sonraki bulmaca'`, or theme change.
  - Pass `squareBadge={moveBadge}` to `<Board />`.

- [ ] **Step 1: Write failing tests** in `Board.test.tsx`, `AnalysisPage.test.tsx`, and `PuzzlePage.test.tsx`:
  - `Board.test.tsx`: `positions squareBadge accurately for white and black orientation` (e.g., `e4` → white `left: 50%, top: 50%`, black `left: 37.5%, top: 37.5%`; `h8` → white `left: 87.5%, top: 0%`, black `left: 0%, top: 87.5%`; renders symbol `??` and `aria-label`).
  - `AnalysisPage.test.tsx`: stepping to a `'Büyük hata'` ply (`g4`) shows `[data-testid="square-badge"]` on `g4` with text `'??'`; toggling `'Hamle öncesini göster'` hides it; ply 0 has no badge.
  - `PuzzlePage.test.tsx`: wrong move to `a3` shows `square-badge` on `a3` with `'??'`; solving move shows `square-badge` on destination square with `'!!'`.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement across `classify.ts`, `Board.tsx`, `AnalysisPage.tsx`, `PuzzlePage.tsx`, `styles.css`.
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS (0 errors, 0 new warnings).
- [ ] **Step 5:** Commit `feat: on-board move quality badges and smooth piece animation`.

### Task 2: Chess.com game fetcher and PGN clock-comment verification

**Files:**
- Create: `src/analysis/chessCom.ts`
- Test: `src/analysis/chessCom.test.ts`, `src/analysis/analyzeGame.test.ts`

**Interfaces (Produces):**
- `export type ChessComOutcome = 'win' | 'loss' | 'draw'`
- `export type ChessComGame = { id: string; url: string; pgn: string; endTime: number; timeClass: string; white: { username: string; rating: number; result: string }; black: { username: string; rating: number; result: string }; playerColor: 'w' | 'b'; opponent: string; opponentRating: number; outcome: ChessComOutcome }`
- `export async function fetchChessComGames(username: string, fetchFn?: typeof fetch, limit?: number): Promise<ChessComGame[]>`:
  - Trims `username`; rejects empty or characters outside `/^[a-zA-Z0-9_-]+$/` with `Error('Geçerli bir kullanıcı adı girin.')`.
  - Requests `https://api.chess.com/pub/player/${encodeURIComponent(lower)}/games/archives`:
    - `404` → throws `Error('Kullanıcı bulunamadı.')`.
    - other non-OK / network failure → throws `Error('Chess.com oyunları alınamadı.')`.
  - Reads `archives` array from newest backwards (up to 2 monthly archive requests until `limit` (default `15`) valid standard chess games are collected).
  - Filters out non-standard variants (`rules && rules !== 'chess'`), missing `pgn`, or games where `parsePgnOrSans(pgn)` returns `null`.
  - Sorts newest-first (`endTime` desc), slices to `limit`, maps `outcome` (`'win'` → `'win'`, draw results `'agreed' | 'stalemate' | 'repetition' | 'insufficient' | '50move' | 'timevsinsufficient'` → `'draw'`, else `'loss'`), determines `playerColor`, `opponent`, and `opponentRating` case-insensitively.

- [ ] **Step 1: Write failing tests** in `src/analysis/chessCom.test.ts` and `src/analysis/analyzeGame.test.ts`:
  - `analyzeGame.test.ts`: parses a real Chess.com PGN containing `[Event "Live Chess"]`, `{[%clk 0:09:58.2]}` comments, and result `1-0`.
  - `chessCom.test.ts`: invalid username throws `'Geçerli bir kullanıcı adı girin.'`; 404 throws `'Kullanıcı bulunamadı.'`; HTTP 500 throws `'Chess.com oyunları alınamadı.'`; filters out `chess960` and games without PGN; falls back to previous month archive when latest month has fewer than `limit`; sorts newest-first; computes `playerColor`, `opponent`, and `win`/`loss`/`draw` outcomes accurately.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement `src/analysis/chessCom.ts` (and ensure `parsePgnOrSans` handles Chess.com clock comments cleanly).
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS.
- [ ] **Step 5:** Commit `feat: fetch standard chess games from Chess.com public API`.

### Task 3: Chess.com game import UI in `AnalysisPage`

**Files:**
- Modify: `src/pages/AnalysisPage.tsx`, `src/styles.css`
- Test: `src/pages/AnalysisPage.test.tsx`

**Interfaces:**
- Consumes: `fetchChessComGames`, `ChessComGame` (`src/analysis/chessCom.ts`).
- `AnalysisPageProps`: add optional `fetchChessCom?: (username: string) => Promise<ChessComGame[]>` (defaults to `fetchChessComGames` — allows deterministic unit tests without mocking global `fetch`).
- Right panel in `AnalysisPage.tsx`:
  - Add a compact `"Chess.com'dan getir"` form (`<input aria-label="Chess.com kullanıcı adı" placeholder="Kullanıcı adı" />` + `'Oyunları getir'` submit button).
  - While loading: disable submit button and show `'Oyunlar getiriliyor…'`.
  - On error: render `role="alert"` with the error message (`'Kullanıcı bulunamadı.'`, `'Chess.com oyunları alınamadı.'`, etc.).
  - When 0 games returned: show `'Analiz edilebilir oyun bulunamadı.'`.
  - When games returned: render a scrollable flat list (`aria-label="Chess.com oyunları"`) where each game button displays opponent name (+ rating), Turkish outcome (`'Kazandın'` / `'Kaybettin'` / `'Berabere'`), player color (`'Beyaz'` / `'Siyah'`), and time class (`'Rapid'` / `'Blitz'` / `'Bullet'` / `'Günlük'` or raw fallback).
  - Clicking a game parses its PGN via `parsePgnOrSans`, starts Stockfish analysis immediately, and sets board orientation to `game.playerColor === 'b' ? 'black' : 'white'`!
  - Guard async `fetchChessCom` response against stale calls / unmount (monotonic fetch ID ref).

- [ ] **Step 1: Write failing tests** in `src/pages/AnalysisPage.test.tsx`:
  - `fetches Chess.com games by username and analyzes clicked game in player orientation`: type `'hikaru'`, submit `'Oyunları getir'`, click a Black game from the list → board orientation switches to `'black'`, analysis runs on that game's PGN moves, and annotated moves appear.
  - `shows Turkish errors and empty state for Chess.com lookup`: rejected lookup shows `'Kullanıcı bulunamadı.'` alert; empty array shows `'Analiz edilebilir oyun bulunamadı.'`.
- [ ] **Step 2:** Run focused test → FAIL.
- [ ] **Step 3:** Implement Chess.com import section in `AnalysisPage.tsx` and flat dark CSS in `src/styles.css`.
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS (0 errors, 0 new warnings).
- [ ] **Step 5:** Commit `feat: import and analyze games from Chess.com in AnalysisPage`.
