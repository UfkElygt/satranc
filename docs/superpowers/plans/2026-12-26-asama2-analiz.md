# Aşama 2 — Analiz — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Full post-game move-by-move chess analysis with Turkish move labels (`En iyi`, `İyi`, `Hatalı`, `Hata`, `Büyük hata`), best-move suggestion text + board arrow on suboptimal moves, a flat evaluation bar beside the board, PGN input support, and one-click transition from `Bot` to `Analiz`.

**Architecture:** Extend `Engine` with `evaluate(fen, opts)` returning White-normalized centipawn/mate scores and `bestMove` at full strength (`Skill Level 20`). Pure `classifyMove` + async `analyzeGame` evaluate each ply (short-circuiting terminal checkmate/draw positions via `chess.js`), compute win-probability loss, and produce annotated plies. `AnalysisPage` renders `<EvalBar />` + read-only `<Board />` + annotated move list, navigation controls, and PGN loader; `App` wires `BotPage`'s `"Oyunu analiz et"` button directly into `AnalysisPage`.

**Tech Stack:** Vite, React 19, TypeScript, chess.js 1.x, react-chessboard 5.x, Stockfish 19 single-threaded lite WASM, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-26-satranc-design.md` (sections: Analiz, Bota karşı oyna → Analiz geçişi, Görünüm).

## Global Constraints

- All UI copy is Turkish.
- Flat colors only: no `box-shadow`, `text-shadow`, CSS gradients (except existing move-target radial dots in `squareStyles.ts`), or flashy animations/transitions. Dark page background `#262421`, panel `#302e2b`, text `#e8e6e3`.
- Move classification labels (exact 5): `'En iyi'`, `'İyi'`, `'Hatalı'`, `'Hata'`, `'Büyük hata'`.
- Suboptimal moves (`'Hatalı'`, `'Hata'`, `'Büyük hata'`) where played move differs from engine `bestMove` must display `"Daha iyisi: <SAN>"` and draw the `[bestMove.from, bestMove.to]` arrow on the board.
- Evaluation bar sits beside the board and shows White/Black balance + numeric/mate label.
- Keep board large (`calc(100vh - 32px)` desktop sizing) alongside the narrow vertical evaluation bar; stack/fit cleanly under `900px`.

## Review Focus

1. Black-to-move position evaluated by Stockfish → UCI `score cp` / `score mate` is side-to-move relative; must be negated when Black is to move so all `EvalScore` values are White-perspective. → Task 1 test `normalizes score to white perspective on black turn`.
2. Engine previously ran a beginner bot game (`Skill Level 0`) → `evaluate()` must send `setoption name Skill Level value 20` so analysis runs at full strength. → Task 1 test `evaluate resets Skill Level to 20`.
3. Starting a new analysis or unmounting while an analysis is mid-flight → in-flight `analyzeGame` stops cleanly via `AbortSignal` / engine cancel without overwriting state. → Task 2 test `aborts mid-analysis cleanly`, Task 3 test `switching analyzed game cancels previous run`.
4. Game ends by checkmate or draw → terminal position has no engine move (`bestmove (none)`); `analyzeGame` uses `chess.js` terminal detection (`checkmate` / `cp 0` draw) and classifies a checkmating move as `'En iyi'`. → Task 2 test `checkmate move classified as En iyi with checkmate score`.
5. User submits empty or invalid PGN in `Analiz` → shows Turkish error message `'Geçersiz PGN.'` without crashing. → Task 3 test `invalid PGN shows Turkish error`.

---

### Task 1: Engine position evaluation (`Engine.evaluate`)

**Files:**
- Modify: `src/engine/engine.ts`, `src/game/useBotGame.ts` (fix 2 minor oxlint warnings)
- Test: `src/engine/engine.test.ts`

**Interfaces:**
- Produces:
  - `export type EvalScore = { type: 'cp'; value: number } | { type: 'mate'; value: number } | { type: 'checkmate'; winner: 'w' | 'b' }` (always White's perspective: `+` favors White, `-` favors Black; `-0` normalized to `0`).
  - `export type PositionEvaluation = { score: EvalScore; bestMove: EngineMove | null }`.
  - `engine.evaluate(fen: string, opts?: { depth?: number }): Promise<PositionEvaluation | null>` on `Engine`:
    - Sends `setoption name Skill Level value 20`, `position fen ${fen}`, `go depth ${opts?.depth ?? 10}`.
    - Parses UCI `info ... score cp <int>` and `info ... score mate <int>` lines for the active request (ignoring lines without `score`, keeping the latest `info` score before `bestmove`, and ignoring upperbound/lowerbound-only noise only if needed or taking latest `score (cp|mate) (-?\d+)`). Negates `<int>` when `fen.split(' ')[1] === 'b'`. If `score mate 0` ever arrives from UCI, maps to `{ type: 'checkmate', winner: turn === 'w' ? 'b' : 'w' }`.
    - On `bestmove ...`, resolves `{ score, bestMove }` (defaulting `score` to `{ type: 'cp', value: 0 }` if no `info score` arrived).
    - Shares the same cancellation (`cancel()`), overlapping-request auto-cancel, `terminate()`, and `onerror` recovery mechanics as `bestMove()` — resolving `null` when cancelled/errored/terminated.

- [ ] **Step 1: Write failing tests** in `src/engine/engine.test.ts`:
  - `evaluate resets Skill Level to 20 and parses cp score + bestMove on white turn`.
  - `normalizes score to white perspective on black turn` (e.g. Black turn `info depth 10 score cp -150` → `{ type: 'cp', value: 150 }`; Black turn `info depth 10 score mate 2` → `{ type: 'mate', value: -2 }`).
  - `evaluate cancellation and stale bestmove discard` (`evaluate` cancelled, followed by `bestMove` or another `evaluate` → first resolves `null`, stale `info`/`bestmove` discarded, second resolves cleanly).
- [ ] **Step 2:** Run focused test → FAIL.
- [ ] **Step 3:** Implement `evaluate` in `src/engine/engine.ts`. Also clean up the 2 oxlint warnings in `src/game/useBotGame.ts` (sync `botDelayRef.current` in `useEffect`, include `clearDelayTimer` in `undo` deps).
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS (0 errors, only the 1 pre-existing `SettingsContext.tsx` warning).
- [ ] **Step 5:** Commit `feat: add engine position evaluation for analysis`.

### Task 2: Move classifier and game analysis runner

**Files:**
- Create: `src/analysis/classify.ts`, `src/analysis/analyzeGame.ts`
- Test: `src/analysis/classify.test.ts`, `src/analysis/analyzeGame.test.ts`

**Interfaces:**
- Consumes: `Engine`, `EngineMove`, `EvalScore`, `PositionEvaluation` (`src/engine/engine.ts`).
- Produces:
  - `export type MoveLabel = 'En iyi' | 'İyi' | 'Hatalı' | 'Hata' | 'Büyük hata'`
  - `export const MOVE_LABELS: readonly MoveLabel[] = ['En iyi', 'İyi', 'Hatalı', 'Hata', 'Büyük hata']`
  - `export function isSuboptimalLabel(label: MoveLabel): boolean` (`true` iff `label` is `'Hatalı' | 'Hata' | 'Büyük hata'`).
  - `export function scoreToWhiteWinProb(score: EvalScore): number` (`checkmate` w→1 / b→0; `mate > 0`→1, `mate < 0`→0, `mate === 0`→0.5; `cp`→`1 / (1 + Math.exp(-0.00368208 * cp))`).
  - `export function classifyMove(args: { mover: 'w' | 'b'; played: EngineMove; bestMove: EngineMove | null; scoreBefore: EvalScore; scoreAfter: EvalScore }): MoveLabel` — returns `'En iyi'` when `bestMove` matches `played` (`from`, `to`, and `promotion ?? undefined`); otherwise computes mover's win-probability loss `wpLoss = Math.max(0, moverWpBefore - moverWpAfter)` with thresholds: `<= 0.02` `'En iyi'`, `<= 0.06` `'İyi'`, `<= 0.12` `'Hatalı'`, `<= 0.20` `'Hata'`, `> 0.20` `'Büyük hata'`.
  - `export type AnalyzedPly = { ply: number; moveNumber: number; color: 'w' | 'b'; san: string; played: EngineMove; fenBefore: string; fenAfter: string; scoreBefore: EvalScore; scoreAfter: EvalScore; label: MoveLabel; bestMove: EngineMove | null; bestSan: string | null }`.
  - `export type GameAnalysis = { startFen: string; startScore: EvalScore; plies: AnalyzedPly[]; counts: { w: Record<MoveLabel, number>; b: Record<MoveLabel, number> } }`.
  - `export function parsePgnOrSans(input: string): string[] | null` — parses pasted PGN (or space-separated move list like `1. e4 e5 2. Nf3`) using `chess.js` `loadPgn`, returning `chess.history()` if at least 1 valid move was parsed, else `null`.
  - `export function analyzeGame(args: { sans: string[]; engine: Pick<Engine, 'evaluate' | 'cancel'>; depth?: number; signal?: AbortSignal; onProgress?: (done: number, total: number) => void }): Promise<GameAnalysis | null>` — replays `sans` via `chess.js`, evaluates non-terminal positions via `engine.evaluate(fen, { depth: depth ?? 10 })` and terminal positions directly via `chess.isCheckmate()` (`{ type: 'checkmate', winner }`) / `chess.isDraw()` (`{ type: 'cp', value: 0 }`), computes `bestSan` via `chess.js` on `fenBefore`, classifies each ply, tallies per-color `counts`, reports `onProgress(done, total)`, and returns `null` (calling `engine.cancel()`) if `signal?.aborted` or `evaluate` returns `null`.

- [ ] **Step 1: Write failing tests** in `classify.test.ts` and `analyzeGame.test.ts`:
  - `classifyMove`: exact `bestMove` match → `'En iyi'`; small loss → `'İyi'`; moderate loss → `'Hatalı'`; larger loss → `'Hata'`; hanging a piece (`+30` cp to `-300` cp for White, and symmetric `-30` cp to `+300` cp for Black) → `'Büyük hata'`.
  - `analyzeGame`: 4-ply Fool's Mate (`f3`, `e5`, `g4`, `Qh4#`) → `Qh4#` gets `scoreAfter: { type: 'checkmate', winner: 'b' }` and `label: 'En iyi'` without calling `engine.evaluate` on the checkmated terminal FEN; `g4` gets `'Büyük hata'` with `bestSan` populated; `onProgress` reaches `(total, total)`.
  - `aborts mid-analysis cleanly`: aborting `AbortController` after ply 1 calls `engine.cancel()` and resolves `null`.
  - `parsePgnOrSans`: valid PGN with headers & result token returns `sans`; empty/garbage string returns `null`.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement `src/analysis/classify.ts` and `src/analysis/analyzeGame.ts`.
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS.
- [ ] **Step 5:** Commit `feat: move classifier and game analysis runner`.

### Task 3: Evaluation bar and Analysis page

**Files:**
- Create: `src/components/EvalBar.tsx`, `src/pages/AnalysisPage.tsx`
- Modify: `src/styles.css`
- Test: `src/components/EvalBar.test.tsx`, `src/pages/AnalysisPage.test.tsx`

**Interfaces:**
- Consumes: `Board` (`src/components/Board.tsx`), `Engine` (`src/engine/engine.ts`), `analyzeGame`, `parsePgnOrSans`, `isSuboptimalLabel`, `MOVE_LABELS`, `EvalScore`, `GameAnalysis` (`src/analysis/*`).
- Produces:
  - `export function formatEvalScore(score: EvalScore): string` — e.g. `cp: 140` → `'+1.4'`, `cp: -80` → `'-0.8'`, `cp: 0` → `'0.0'`, `mate: 3` → `'M3'`, `mate: -2` → `'-M2'`, `checkmate: 'w'` → `'1-0'`, `checkmate: 'b'` → `'0-1'`.
  - `<EvalBar score={EvalScore} orientation={'white' | 'black'} />` — flat vertical bar (`#e8e6e3` white fill vs `#1e1d1a` black fill, no gradients/shadows) with accessible label and formatted score text (`scoreToWhiteWinProb(score) * 100`, clamped `5..95%` for non-terminal `cp`, `98%/2%` for `mate`, `100%/0%` for `checkmate`).
  - `export type AnalysisGameInput = { id: number; sans: string[]; orientation?: 'white' | 'black' }`
  - `<AnalysisPage game?: AnalysisGameInput | null engine?: Engine />`:
    - Center `.board-area`: `.analysis-stage` holding `<EvalBar />` + read-only `<Board />` (`canMove={() => false}`).
    - Right `.right-panel`:
      - Title `'Oyun analizi'`.
      - Progress text `'Analiz ediliyor… (X / Y)'` while analyzing, or error alert `'Analiz tamamlanamadı.'` with `'Tekrar dene'` if engine fails.
      - Empty state when no game is loaded yet: `'Analiz edilecek oyun yok. Bota karşı bir oyun oynayın veya PGN yapıştırın.'`
      - Selected-move detail box: at ply 0 `'Başlangıç konumu'`; at ply `k >= 1`, shows move (`'1. f3'` / `'1... e5'`), classification badge (`En iyi` / `İyi` / `Hatalı` / `Hata` / `Büyük hata`), and when `isSuboptimalLabel(ply.label)` and `ply.bestMove` differs from `ply.played` with `ply.bestSan`, shows `'Daha iyisi: <bestSan>'` and passes `arrows={[[ply.bestMove.from, ply.bestMove.to]]}` to `<Board />`!
      - Navigation row: `'İlk'`, `'Önceki'`, `'Sonraki'`, `'Son'` buttons (properly disabled at boundaries) + `ArrowLeft` / `ArrowRight` keyboard navigation (ignored when focus is inside `<textarea>`/`<input>`).
      - Per-color summary counts table (`Beyaz` / `Siyah` counts for each of the 5 labels) + clickable annotated move list (each move button shows SAN + short badge/label and selects that ply).
      - Collapsible or compact PGN input section: `<textarea aria-label="PGN metni" />` + `'PGN analiz et'` button + `'Geçersiz PGN.'` validation alert on bad input.

- [ ] **Step 1: Write failing tests** in `EvalBar.test.tsx` and `AnalysisPage.test.tsx`:
  - `EvalBar`: formats `+1.5`, `-0.5`, `M2`, `-M3`, `1-0`, `0-1` and sets white fill height %.
  - `AnalysisPage`:
    - empty state renders Turkish prompt and PGN form; invalid PGN shows `'Geçersiz PGN.'`; valid PGN runs analysis and populates annotated moves.
    - stepping to a `'Büyük hata'` ply displays `'Büyük hata'`, `'Daha iyisi: ...'`, and renders the best-move SVG arrow on the board; `'Önceki'` / `'Sonraki'` / clicking a move updates the board position and eval bar.
    - `switching analyzed game cancels previous run`: passing a new `game` prop with incremented `id` while first analysis is pending cancels the first and displays the second.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement `EvalBar.tsx`, `AnalysisPage.tsx`, and flat dark CSS in `src/styles.css` (preserving large board sizing alongside the 28px eval bar).
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS.
- [ ] **Step 5:** Commit `feat: evaluation bar and game analysis page`.

### Task 4: Wire BotPage one-click transition to AnalysisPage

**Files:**
- Modify: `src/pages/BotPage.tsx`, `src/App.tsx`, `src/pages/BotPage.test.tsx`, `src/App.test.tsx`

**Interfaces:**
- Consumes: `AnalysisPage`, `AnalysisGameInput` (`src/pages/AnalysisPage.tsx`); `BotPage` (`src/pages/BotPage.tsx`).
- Produces:
  - `BotPageProps` extended with `onAnalyze?: (data: { sans: string[]; orientation: 'white' | 'black' }) => void`.
  - When `onAnalyze` is provided:
    - Game-over banner (`result.over`) includes an `'Oyunu analiz et'` button calling `onAnalyze({ sans, orientation: playerColor === 'b' ? 'black' : 'white' })`.
    - Bot right panel also includes an `'Oyunu analiz et'` button (disabled when `sans.length === 0`) so players can jump to analysis after any played moves.
  - `App.tsx` renders `<AnalysisPage game={analysisGame} />` when `active === 'analiz'` (kept mounted or mounted cleanly with `analysisGame`), switches `active` to `'analiz'` when `onAnalyze` fires, and leaves `'ogren'`, `'bulmaca'`, `'arkadas'` showing `'Yakında'`.

- [ ] **Step 1: Write failing tests** in `BotPage.test.tsx` and `App.test.tsx`:
  - `BotPage`: `'Oyunu analiz et'` disabled at 0 moves, enabled after a move, and present in the checkmate result banner; clicking it calls `onAnalyze` with `{ sans, orientation }`.
  - `App`: playing a move in `Bot` and clicking `'Oyunu analiz et'` switches active sidebar item to `'Analiz'` and renders `'Oyun analizi'` with the game's moves instead of `'Yakında'`.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement wiring in `BotPage.tsx` and `App.tsx`.
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS.
- [ ] **Step 5:** Commit `feat: wire bot game into one-click analysis`.
