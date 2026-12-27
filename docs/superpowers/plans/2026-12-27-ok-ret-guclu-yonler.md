# İyileştirmeler — Ok Çizme, Kare Rengi/Taşan Rozet, Analiz En İyi Ok, Bulmaca Hata Açıklaması ve Güçlü Yönler — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable right-click arrow drawing on the board, color move squares by move quality with overflowing chess.com-style corner badges (`✓`/`✕` in Puzzles, `!!`/`!`/`?!`/`?`/`??` in Analysis), show live best-move arrows while stepping through Analysis, explain wrong puzzle moves by showing the opponent's refutation move + red arrow instead of snapping straight back, and track per-theme puzzle strengths (`1 hamlede mat`, `Feda`, etc.).

**Architecture:** Task 1 upgrades `Board` & `squareStyles` (right-click `allowDrawingArrows`, colored `BoardArrow` objects, `lastMoveColor` square tinting, overflowing `.board-square-badge`). Task 2 saves `startBestMove` & `bestMoveAfter` in `analyzeGame.ts` (zero extra engine calls) and wires live green best-move arrows + tone-tinted move squares in `AnalysisPage`. Task 3 adds per-theme stats (`src/puzzles/stats.ts` + backward-compatible `themeStats` in `progress.ts`), wrong-move Stockfish refutation (`src/puzzles/refutation.ts` + `PuzzlePage` refutation state with red squares, `✕` badge, red opponent arrow, Turkish explanation, and `'Tekrar dene'`), and the `'Konu performansın'` strengths panel in `PuzzlePage`.

**Tech Stack:** Vite, React 19, TypeScript, chess.js 1.x, react-chessboard 5.x, Stockfish 19 single-threaded WASM, Vitest + Testing Library.

**Spec:** User feedback + reference screenshot (`media_1798355854901_594c6cf2.png`) extending `docs/superpowers/specs/2026-12-26-satranc-design.md`.

## Global Constraints

- All UI copy is Turkish.
- Flat colors only: no `box-shadow`, `text-shadow`, CSS gradients (except existing move dots), or CSS keyframe animations. Background `#262421`, panel `#302e2b`, text `#e8e6e3`.
- Move-quality square tint colors (semi-transparent so light/dark square contrast stays visible, like the reference screenshot):
  - `best`: `'rgba(92, 154, 66, 0.45)'`
  - `good`: `'rgba(118, 150, 86, 0.42)'`
  - `inaccuracy`: `'rgba(196, 154, 58, 0.48)'`
  - `mistake`: `'rgba(208, 122, 50, 0.5)'`
  - `blunder`: `'rgba(224, 90, 79, 0.55)'`
- Badge circle overflows the top-right corner of the destination square (`top: -14%; right: -14%;`, border `2px solid #262421`, `pointer-events: none`).
- Puzzles use `✓` (green, `best`) on correct/solved moves and `✕` (red, `blunder`) on wrong moves; Analysis keeps `!!`, `!`, `?!`, `?`, `??`.
- Keep the large viewport-scaled board sizing intact.

## Review Focus

1. Right-click dragging on `<Board>` draws user arrows across Bot, Puzzles, and Analysis without interfering with left-click move selection or clearing programmatic arrows (`arrows` prop). → Task 1 test.
2. Stepping through Analysis at ply 0 (`Başlangıç konumu`), ply `k >= 1` (`fenAfter`), and `Hamle öncesini göster` (`fenBefore`) → green best-move arrow always represents a legal move for the position currently on the board (and hides on terminal checkmate/draw positions where `bestMoveAfter` is `null`). → Task 2 test.
3. Wrong move in `PuzzlePage` → board keeps the player's wrong move visible with red square tint + overflowing `✕` badge, queries Stockfish for opponent's refutation, draws red refutation arrow + Turkish explanation, and does NOT allow playing further moves on the wrong position until `'Tekrar dene'` (or `'İpucu'` / `'Çözümü göster'` / `'Sonraki bulmaca'` / theme change) resets cleanly, cancelling any in-flight refutation search. → Task 3 test.
4. Existing `satranc.bulmaca` saved in `localStorage` without `themeStats` → `loadProgress` migrates cleanly with `themeStats: {}` and no crash. → Task 3 test.
5. Puzzle refutation when Stockfish worker fails or is unavailable → falls back gracefully to `'Yanlış hamle — bu hamle rakibe üstünlük veriyor.'` with `'Tekrar dene'` still functional (never stuck). → Task 3 test.

---

### Task 1: Board arrow drawing, colored arrows, tone-tinted move squares, and overflowing badge

**Files:**
- Modify: `src/analysis/classify.ts`, `src/game/squareStyles.ts`, `src/components/Board.tsx`, `src/styles.css`
- Test: `src/game/squareStyles.test.ts`, `src/components/Board.test.tsx`

**Interfaces (Produces):**
- `src/analysis/classify.ts`:
  - `export function badgeToneSquareTint(tone: BadgeTone): string` returning the exact Global Constraints `rgba(...)` tint for each `BadgeTone`.
- `src/game/squareStyles.ts`:
  - Add optional `lastMoveColor?: string` to `SquareStylesArgs`: when `lastMove` is set, color `lastMove.from` and `lastMove.to` with `lastMoveColor ?? highlightColor` (while `selected` and `hintSquare` continue using `highlightColor`).
- `src/components/Board.tsx`:
  - `export type BoardArrow = [string, string] | { from: string; to: string; color?: string }`
  - `BoardProps`: `arrows?: BoardArrow[]`, optional `lastMoveColor?: string`, optional `allowDrawingArrows?: boolean` (default `true`).
  - Pass `allowDrawingArrows`, `clearArrowsOnClick: true`, `clearArrowsOnPositionChange: true` to `Chessboard` `options`, and map each `BoardArrow` to `{ startSquare, endSquare, color: arrow.color ?? ARROW_COLOR }`.
- `src/styles.css`:
  - `.board-square-badge` overflows the square's top-right corner (`top: -14%; right: -14%; width: 34%; height: 34%; min-width: 22px; min-height: 22px;`) and `.board-wrapper` keeps `overflow: visible` so the corner bubble straddles square edges cleanly like chess.com.

- [ ] **Step 1: Write failing tests** in `squareStyles.test.ts` and `Board.test.tsx`:
  - `squareStyles.test.ts`: `lastMoveColor` overrides `highlightColor` on `lastMove.from` and `lastMove.to` while keeping `selected` on `highlightColor`.
  - `Board.test.tsx`: colored `BoardArrow` (`{ from: 'g1', to: 'f3', color: '#e05a4f' }`) renders SVG arrow with `#e05a4f`; `lastMoveColor` colors both `lastMove` squares; right-click drag from `e2` to `e4` (`mouseDown` button 2 → `mouseUp` button 2) draws a user arrow without calling `onMove`.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement in `classify.ts`, `squareStyles.ts`, `Board.tsx`, `styles.css`.
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS (0 errors, 0 new warnings).
- [ ] **Step 5:** Commit `feat: board right-click arrows, colored move tint, and overflowing corner badge`.

### Task 2: Analysis live best-move arrow and tone-tinted move squares

**Files:**
- Modify: `src/analysis/analyzeGame.ts`, `src/pages/AnalysisPage.tsx`
- Test: `src/analysis/analyzeGame.test.ts`, `src/pages/AnalysisPage.test.tsx`

**Interfaces (Produces):**
- `src/analysis/analyzeGame.ts`:
  - Add `startBestMove: EngineMove | null` to `GameAnalysis` (from `startEval.bestMove`).
  - Add `bestMoveAfter: EngineMove | null` to `AnalyzedPly` (from `evalAfter.bestMove`, `null` on terminal checkmate/draw positions).
- `src/pages/AnalysisPage.tsx`:
  - Pass `lastMoveColor={selectedAnalyzedPly && !showBefore ? badgeToneSquareTint(moveLabelBadge(selectedAnalyzedPly.label).tone) : undefined}` to `<Board />` so evaluated moves tint both `from` and `to` squares in green / yellow / orange / red!
  - Always draw a green (`#5c9a42`) best-move arrow (`{ from, to, color: '#5c9a42' }`) for the position currently displayed on the board:
    - If `showBefore` is `true` on a suboptimal ply → `selectedAnalyzedPly.bestMove` (what should have been played on `fenBefore`).
    - Else if `selectedAnalyzedPly` is non-null → `selectedAnalyzedPly.bestMoveAfter` (the best next move on `fenAfter`; `undefined` when terminal/null).
    - Else (ply `0`, `Başlangıç konumu`) → `currentAnalysis?.startBestMove` (the best opening move on `startFen`).

- [ ] **Step 1: Write failing tests** in `analyzeGame.test.ts` and `AnalysisPage.test.tsx`:
  - `analyzeGame.test.ts`: populates `startBestMove` and each ply's `bestMoveAfter` (`null` on checkmate terminal ply).
  - `AnalysisPage.test.tsx`:
    - At ply 0, green arrow (`#5c9a42`) renders for `startBestMove`.
    - Stepping to ply 1 (`fenAfter`) renders green arrow for `bestMoveAfter` AND tints `from`/`to` squares with `badgeToneSquareTint(...)`.
    - Stepping to checkmate terminal ply (`Qh4#`, `bestMoveAfter: null`) shows green `En iyi` square tint & `!!` badge with no arrow.
    - Toggling `'Hamle öncesini göster'` on a suboptimal move switches the green arrow to `ply.bestMove` on `fenBefore` and clears `lastMove` / `squareBadge`.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement in `analyzeGame.ts` and `AnalysisPage.tsx`.
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS.
- [ ] **Step 5:** Commit `feat: live best-move arrow and tone-tinted move squares in Analysis`.

### Task 3: Puzzle mistake refutation (opponent reply + explanation) and theme strengths

**Files:**
- Create: `src/puzzles/stats.ts`, `src/puzzles/refutation.ts`
- Modify: `src/puzzles/types.ts`, `src/puzzles/progress.ts`, `src/pages/PuzzlePage.tsx`, `src/styles.css`
- Test: `src/puzzles/stats.test.ts`, `src/puzzles/refutation.test.ts`, `src/puzzles/progress.test.ts`, `src/pages/PuzzlePage.test.tsx`

**Interfaces (Produces):**
- `src/puzzles/types.ts` & `src/puzzles/progress.ts`:
  - `export type ThemeStat = { solved: number; attempted: number }`
  - Add `themeStats: Record<string, ThemeStat>` to `PuzzleProgress` (default `{}`). `loadProgress` validates `themeStats` defensively and migrates older saved JSON without `themeStats` to `{}`.
- `src/puzzles/stats.ts`:
  - `export type ThemeSummaryItem = { id: string; label: string; solved: number; attempted: number; accuracy: number }`
  - `export function recordThemeResult(themeStats: Record<string, ThemeStat>, puzzleThemes: string[], solved: boolean): Record<string, ThemeStat>` — updates counts only for themes present in `THEME_FILTERS` (excluding `'all'`).
  - `export function summarizeThemeStrengths(themeStats: Record<string, ThemeStat>): { strengths: ThemeSummaryItem[]; weaknesses: ThemeSummaryItem[] }`:
    - `strengths`: themes with `attempted >= 2 && accuracy >= 0.7` (or if none have `attempted >= 2`, fallback to `solved >= 1 && accuracy >= 0.7`), sorted by `accuracy` desc then `solved` desc, top 3.
    - `weaknesses`: themes with `attempted >= 2 && accuracy < 0.6`, sorted by `accuracy` asc then `attempted` desc, top 3.
- `src/puzzles/refutation.ts`:
  - `export type WrongMoveRefutation = { fenAfterWrong: string; played: { from: string; to: string }; refutationMove: { from: string; to: string; san: string } | null; explanation: string }`
  - `export function describeRefutation(fenAfterWrong: string, reply: { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' } | null): { refutationMove: { from: string; to: string; san: string } | null; explanation: string }` — uses `chess.js` on `fenAfterWrong` to build Turkish explanation:
    - checkmate → `'Yanlış hamle — rakip <san> ile mat ediyor.'`
    - capture (`p`→`'piyonunu'`, `n`→`'atını'`, `b`→`'filini'`, `r`→`'kaleni'`, `q`→`'vezirini'`) → `'Yanlış hamle — rakip <san> ile <taş> alıyor.'`
    - check → `'Yanlış hamle — rakip <san> ile şah çekerek üstünlük kuruyor.'`
    - other legal reply → `'Yanlış hamle — rakip <san> ile karşı hamle yapıp üstünlük kuruyor.'`
    - null / illegal reply → `'Yanlış hamle — bu hamle rakibe üstünlük veriyor.'`
- `src/pages/PuzzlePage.tsx`:
  - Add optional `engine?: Pick<Engine, 'bestMove' | 'cancel' | 'terminate'>` prop (when omitted, lazily creates an owned `Engine` only when the first wrong move happens and terminates it on unmount, StrictMode-safe — zero wasted Stockfish worker when the player doesn't make mistakes!).
  - On a legal wrong move (`playerMove` returns `'wrong'` and `next.mistakes > session.mistakes`):
    - Compute `fenAfterWrong` by applying `move` to `new Chess(session.fen)`.
    - Enter `wrongAttempt` state: keep `fenAfterWrong` on `<Board>` (`canMove={() => false}`), set `lastMove={move}`, `lastMoveColor={badgeToneSquareTint('blunder')}`, `squareBadge={{ square: move.to, symbol: '✕', label: 'Yanlış hamle', tone: 'blunder' }}`.
    - Show `'Rakibin yanıtı inceleniyor…'` while querying `engine.bestMove(fenAfterWrong, refutationLevel)` (`skill: 20, depth: 8`), then draw a **red arrow** `{ from: ref.from, to: ref.to, color: '#e05a4f' }` and display `explanation` + a **`Tekrar dene`** button that clears `wrongAttempt` (reverting to `session.fen` so the player can try again!).
    - Clicking `'İpucu'`, `'Çözümü göster'`, `'Sonraki bulmaca'`, or changing theme cancels any in-flight refutation search (`engine.cancel()` + request ID guard) and exits `wrongAttempt` cleanly.
  - On correct / solved player moves: tint `lastMove` green (`badgeToneSquareTint('best')`) and show overflowing green `✓` badge on `move.to`!
  - Record `themeStats` whenever a puzzle outcome is finalized (`recordThemeResult`), save to storage, and display a flat `'Konu performansın'` card in the right panel showing `'Güçlü yönlerin'` (e.g. `1 hamlede mat (%100 · 3/3)`) and `'Geliştirilebilir'` (clicking a weak theme filters directly to it!), or `'Birkaç bulmaca çözdükçe güçlü olduğun konular burada görünür.'` when empty.

- [ ] **Step 1: Write failing tests** in `stats.test.ts`, `refutation.test.ts`, `progress.test.ts`, and `PuzzlePage.test.tsx`:
  - `progress.test.ts`: migrates legacy JSON missing `themeStats` to `themeStats: {}` and round-trips `themeStats`.
  - `stats.test.ts`: `recordThemeResult` ignores unknown themes / `'all'`, tracks `solved`/`attempted`; `summarizeThemeStrengths` ranks strengths (`>= 70%`) and weaknesses (`< 60%`, `>= 2` attempts).
  - `refutation.test.ts`: produces exact Turkish explanations for checkmate, capture (queen/rook/bishop/knight/pawn), check, quiet reply, and `null` reply.
  - `PuzzlePage.test.tsx`:
    - Wrong move keeps `fenAfterWrong` on board with red square tint + `✕` badge, queries `engine.bestMove` for refutation, renders red refutation arrow (`#e05a4f`) + Turkish explanation, and clicking `'Tekrar dene'` restores `session.fen` so the player can solve the puzzle.
    - Wrong move fallback when engine resolves `null` / rejects still shows `'Yanlış hamle — bu hamle rakibe üstünlük veriyor.'` and `'Tekrar dene'`.
    - Solving puzzles updates `themeStats` in storage and displays Turkish theme strengths (e.g. `'1 hamlede mat'`) in `'Konu performansın'`; weak themes appear under `'Geliştirilebilir'` and clicking one switches the theme filter.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement `stats.ts`, `refutation.ts`, `types.ts`, `progress.ts`, `PuzzlePage.tsx`, `styles.css`.
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS (0 errors, 0 new warnings).
- [ ] **Step 5:** Commit `feat: puzzle wrong-move refutation explanation and theme strengths`.
