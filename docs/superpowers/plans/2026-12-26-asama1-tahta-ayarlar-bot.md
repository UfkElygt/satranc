# Aşama 1 — Tahta, Ayarlar, Bota Karşı Oyun — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A runnable chess.com-like web app shell with a playable board, persistent board-theme / highlight-color settings, and a game against Stockfish at 5 levels.

**Architecture:** Vite + React + TypeScript SPA, no backend. chess.js holds game state; react-chessboard renders it; Stockfish (single-threaded lite WASM build) runs in a Web Worker behind a small promise-based `Engine` class. Settings live in localStorage behind a React context.

**Tech Stack:** Node 26 LTS, Vite, React 19, TypeScript, chess.js 1.x, react-chessboard 5.x, stockfish (npm, lite single-thread build), Vitest + @testing-library/react + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-26-satranc-design.md` (sections: Bota karşı oyna, Ayarlar, Görünüm). Later stages (Analiz, Bulmacalar, Öğren, Arkadaşla oyna) get their own plans.

## Global Constraints

- All UI copy is Turkish.
- Flat colors only: no shadows, gradients or flashy animation. Dark page background `#262421`, panel `#302e2b`, text `#e8e6e3`.
- Pieces: react-chessboard default set (cburnett-style, free). Never chess.com assets.
- Board themes (exactly 6, ids → light/dark): `yesil` Yeşil `#ebecd0/#739552`, `ahsap` Ahşap `#f0d9b5/#b58863`, `mavi` Mavi `#dee3e6/#8ca2ad`, `gri` Gri `#e0e0e0/#9e9e9e`, `mor` Mor `#e8e0f0/#9077b0`, `koyu` Koyu `#779556/#3d3d3d`. Default `yesil`.
- Highlight colors (exactly 5, rgba used for selected square + last move): `sari` Sarı `rgba(255,255,51,0.5)`, `mavi` Mavi `rgba(80,160,255,0.5)`, `yesil` Yeşil `rgba(110,210,90,0.5)`, `kirmizi` Kırmızı `rgba(235,80,80,0.5)`, `mor` Mor `rgba(170,110,230,0.5)`. Default `sari`.
- Settings persist in localStorage key `satranc.ayarlar`.
- Stockfish must be the single-threaded build (no SharedArrayBuffer / COOP-COEP headers), so it works on GitHub Pages later.
- Sidebar sections: Öğren, Bulmacalar, Bot, Arkadaş, Analiz, Ayarlar. Unbuilt ones show "Yakında".
- On narrow screens (< 900px) sidebar becomes a bottom bar and move list goes under the board.

## Review Focus

1. Pawn reaches last rank (drag or click) → a 4-piece picker (V, K, F, A) appears; the move is not auto-queened or rejected. → Task 3 test `promotion asks for piece`.
2. User moves during the bot's turn or after game over → move ignored, board unchanged. → Task 5 test `ignores moves on bot turn`.
3. Undo / new game while the bot is thinking → the late `bestmove` must not be applied to the new position. → Task 4 test `stale result is discarded`, Task 5 test `undo during thinking`.
4. Corrupt or old-shape JSON in `satranc.ayarlar` → defaults, no crash. → Task 2 test `corrupt storage falls back`.
5. Game ends by stalemate / threefold / insufficient material / 50-move → correct Turkish result text, not just "Mat". → Task 3 test `result texts`.

---

### Task 1: Project scaffold and app shell

**Files:**
- Create: Vite React-TS project in repo root (`package.json`, `vite.config.ts`, `index.html`, `src/main.tsx`)
- Create: `src/App.tsx`, `src/styles.css`, `src/components/Sidebar.tsx`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: `type Section = 'ogren' | 'bulmaca' | 'bot' | 'arkadas' | 'analiz' | 'ayarlar'`; `<Sidebar active={Section} onSelect={(s: Section) => void} />`. `App` renders the page for the active section; default `bot`.

- [ ] **Step 1:** `git init`; `npm create vite@latest . -- --template react-ts`; `npm i chess.js react-chessboard stockfish`; `npm i -D vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`. Add `test: { environment: 'jsdom', setupFiles: './src/test-setup.ts' }` to vite config and `"test": "vitest run"` script. Add `.gitignore` with `node_modules`, `dist`.
- [ ] **Step 2: Write failing test** `src/App.test.tsx`:
  - `renders six sidebar items`: getByRole('button') names include `Öğren`, `Bulmacalar`, `Bot`, `Arkadaş`, `Analiz`, `Ayarlar`.
  - `unbuilt section shows Yakında`: click `Bulmacalar` → text `Yakında` visible.
- [ ] **Step 3:** `npm test` → FAIL.
- [ ] **Step 4:** Implement Sidebar + App + flat dark CSS (CSS grid: sidebar 180px | board area | right panel 300px; media query < 900px stacks).
- [ ] **Step 5:** `npm test` → PASS; `npm run build` → succeeds.
- [ ] **Step 6:** Commit `chore: scaffold app shell`.

### Task 2: Settings (themes, highlight colors, toggles)

**Files:**
- Create: `src/settings/themes.ts`, `src/settings/settings.ts`, `src/settings/SettingsContext.tsx`, `src/pages/SettingsPage.tsx`
- Test: `src/settings/settings.test.ts`, `src/pages/SettingsPage.test.tsx`

**Interfaces:**
- Produces:
  - `BOARD_THEMES: { id: string; name: string; light: string; dark: string }[]`, `HIGHLIGHT_COLORS: { id: string; name: string; color: string }[]` (values from Global Constraints).
  - `type Settings = { boardTheme: string; highlight: string; showMoveDots: boolean; showCoordinates: boolean }`; `DEFAULT_SETTINGS = { boardTheme: 'yesil', highlight: 'sari', showMoveDots: true, showCoordinates: true }`.
  - `loadSettings(storage: Storage): Settings`, `saveSettings(storage: Storage, s: Settings): void`.
  - `<SettingsProvider>`, `useSettings(): { settings: Settings; update(p: Partial<Settings>): void; theme: BoardTheme; highlightColor: string }`.

- [ ] **Step 1: Write failing tests** `settings.test.ts`:
  - `defaults when empty` → `loadSettings(empty)` equals `DEFAULT_SETTINGS`.
  - `round trip` → save `{...DEFAULT_SETTINGS, boardTheme:'mavi'}` then load → `boardTheme === 'mavi'`.
  - `corrupt storage falls back` → storage value `'{bad'` → defaults; value `'{"boardTheme":"yok"}'` → `boardTheme === 'yesil'` (unknown ids replaced), missing keys filled.
  - `exactly 6 themes and 5 highlights`.
- [ ] **Step 2: Write failing test** `SettingsPage.test.tsx`: `clicking Mavi theme persists` → click button `Mavi` in "Tahta teması" group → `localStorage['satranc.ayarlar']` contains `"boardTheme":"mavi"`; toggling `Gidilebilecek kareleri göster` flips `showMoveDots`.
- [ ] **Step 3:** `npm test` → FAIL.
- [ ] **Step 4:** Implement. SettingsPage: preview board (read-only, starting position) on the left; right panel: theme swatches (two-color square + name), highlight swatches, two checkboxes (`Gidilebilecek kareleri göster`, `Koordinatları göster`). Selected swatch gets a 2px light outline. Wrap App in `SettingsProvider`.
- [ ] **Step 5:** `npm test` → PASS.
- [ ] **Step 6:** Commit `feat: board theme and highlight settings`.

### Task 3: Game model and interactive board

**Files:**
- Create: `src/game/squareStyles.ts`, `src/game/result.ts`, `src/components/Board.tsx`, `src/components/PromotionPicker.tsx`, `src/components/MoveList.tsx`
- Test: `src/game/squareStyles.test.ts`, `src/game/result.test.ts`, `src/components/Board.test.tsx`

**Interfaces:**
- Consumes: `useSettings()` from Task 2.
- Produces:
  - `squareStyles(args: { selected: string | null; targets: string[]; lastMove: { from: string; to: string } | null; checkSquare: string | null; highlightColor: string; showDots: boolean }): Record<string, React.CSSProperties>` — selected & lastMove squares get `background: highlightColor`; targets get a centered dot (`radial-gradient(circle, rgba(0,0,0,.2) 22%, transparent 23%)`), capture targets a ring; check square red tint. Dots omitted when `showDots` false.
  - `gameResult(chess: Chess): { over: boolean; text: string }` texts: `Mat — Beyaz kazandı` / `Mat — Siyah kazandı`, `Pat — Berabere`, `Üç kez tekrar — Berabere`, `Yetersiz materyal — Berabere`, `50 hamle kuralı — Berabere`.
  - `<Board fen={string} orientation={'white'|'black'} canMove={(color:'w'|'b') => boolean} onMove={(m: { from: string; to: string; promotion?: 'q'|'r'|'b'|'n' }) => boolean} lastMove arrows?={[string,string][]} />` — supports click-to-move and drag; asks promotion via `PromotionPicker`.
  - `<MoveList sans={string[]} />` numbered pairs `1. e4 e5`.

- [ ] **Step 1: Write failing tests:**
  - `squareStyles`: selected `e2` gets highlightColor; with `showDots:false` target `e4` has no style; lastMove both squares colored.
  - `result texts`: FENs → expected strings. Mate `rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3` → `Mat — Siyah kazandı`; stalemate `7k/5Q2/6K1/8/8/8/8/8 b - - 0 1` → `Pat — Berabere`; insufficient `8/8/8/8/8/8/k7/K7 w - - 0 1` → `Yetersiz materyal — Berabere`; starting position → `over:false`.
  - `promotion asks for piece` (Board.test): fen `8/P7/8/8/8/8/k7/K7 w - - 0 1`, click `a7` then `a8` → picker with 4 buttons shows; click `Kale` → `onMove` called with `{from:'a7',to:'a8',promotion:'r'}`.
  - `click-to-move`: start fen, click `e2` then `e4` → `onMove({from:'e2',to:'e4'})`; clicking an illegal square deselects without calling `onMove`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Board uses react-chessboard's `options` prop (v5: `position`, `boardOrientation`, `onPieceDrop`, `onSquareClick`, `squareStyles`, `lightSquareStyle`, `darkSquareStyle`, `showNotation`, `arrows`); verify prop names against installed version's types. Board tests query squares via the `data-square` attribute react-chessboard renders.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: interactive board with promotion and highlights`.

### Task 4: Stockfish engine wrapper

**Files:**
- Create: `public/stockfish/` (copy lite single-thread `.js` + `.wasm` from `node_modules/stockfish`, via `scripts/copy-stockfish.mjs` run on `postinstall`), `src/engine/engine.ts`, `src/engine/levels.ts`
- Test: `src/engine/engine.test.ts`

**Interfaces:**
- Produces:
  - `type BotLevel = { id: string; name: string; skill: number; depth?: number; movetime?: number }`; `BOT_LEVELS` = `yeni` Yeni başlayan (skill 0, depth 1), `kolay` Kolay (3, depth 3), `orta` Orta (8, depth 6), `zor` Zor (14, depth 10), `usta` Usta (20, movetime 1500).
  - `class Engine { constructor(createWorker: () => WorkerLike); bestMove(fen: string, level: BotLevel): Promise<{ from: string; to: string; promotion?: string } | null>; cancel(): void; terminate(): void }` where `WorkerLike = { postMessage(m: string): void; onmessage: ((e: { data: string }) => void) | null; terminate(): void }`.
  - Engine sends `uci`, waits `uciok`, then per request: `setoption name Skill Level value N`, `ucinewgame`-free `position fen F`, `go depth D` or `go movetime T`. Parses `bestmove e7e8q` → `{from:'e7',to:'e8',promotion:'q'}`; `bestmove (none)` → `null`.
  - `cancel()` sends `stop` and makes the pending promise resolve `null`; any later `bestmove` for a cancelled request is ignored.

- [ ] **Step 1: Write failing tests** with a `FakeWorker` recording messages and letting the test emit lines:
  - `sends uci handshake then position and go depth` for level `kolay`.
  - `parses promotion` (`bestmove e7e8q ponder ...`).
  - `stale result is discarded`: request A, `cancel()`, request B, emit `bestmove a2a3` (A's) then `bestmove h2h3` → B resolves `h2h3`, A resolved `null`. (Track how many `stop`s are outstanding: drop one `bestmove` per cancel.)
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement; real factory `() => new Worker('/stockfish/<file>.js')` (respect `import.meta.env.BASE_URL`).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: stockfish engine wrapper and bot levels`.

### Task 5: Play vs Bot page

**Files:**
- Create: `src/pages/BotPage.tsx`, `src/game/useBotGame.ts`
- Test: `src/game/useBotGame.test.ts`, `src/pages/BotPage.test.tsx`

**Interfaces:**
- Consumes: `Board`, `MoveList`, `gameResult` (Task 3); `Engine`, `BOT_LEVELS` (Task 4); `useSettings` (Task 2).
- Produces: `useBotGame(engine: Engine): { fen; sans: string[]; lastMove; playerColor: 'w'|'b'; level: BotLevel; thinking: boolean; result: { over: boolean; text: string }; hint: [string,string] | null; play(m): boolean; newGame(opts: { color: 'w'|'b'|'random'; levelId: string }): void; undo(): void; showHint(): void }`. Later Analiz stage consumes `sans`/PGN from here.

- [ ] **Step 1: Write failing tests** (`useBotGame` with a fake `Engine` whose `bestMove` returns controllable promises):
  - `bot replies after player move`: play `e2e4` → engine called with the post-move fen → resolve `e7e5` → `sans` = `['e4','e5']`.
  - `ignores moves on bot turn`: while `thinking`, `play` returns false and fen unchanged; after `result.over`, same.
  - `undo during thinking`: play `e2e4`, call `undo()` before engine resolves → `engine.cancel` called, fen back to start, late resolution doesn't change fen.
  - `undo removes player+bot pair` when not thinking.
  - `black player`: `newGame({color:'b'})` → engine asked immediately on start position; board orientation black (BotPage test).
  - `hint`: `showHint()` asks engine at level `usta` and sets `hint` arrow; cleared on next move.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. BotPage layout: board center; right panel: level select (5 buttons), color buttons (Beyaz / Siyah / Rastgele), `Yeni oyun`, `Geri al`, `İpucu`, MoveList, result banner + `Yeni oyun` when over. "Bot düşünüyor…" small text while thinking. Guard against stale engine replies by comparing fen at request time vs now.
- [ ] **Step 4:** `npm test` → PASS; `npm run build` → succeeds.
- [ ] **Step 5: Manual smoke** — `npm run dev`, play a full game vs `yeni` in a browser: drag + click moves, promotion picker, undo, hint arrow, theme change in Ayarlar reflects on Bot board, reload keeps settings.
- [ ] **Step 6:** Commit `feat: play against bot`.
