# Aşama 4 — Öğren (Dersler) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the interactive Turkish `Öğren` (Lessons) section matching the approved spec: 5 sequential chapters (Özel hamleler, Temel matlar, Taktikler, Açılış prensipleri, Oyunsonu temelleri — skipping basic piece movement since the user already knows how pieces move), 15 bite-sized interactive lessons with visual board explanations + hands-on board exercises, hints, and `localStorage` progress unlocking.

**Architecture:** Pure lesson curriculum & session/progress modules (`src/learn/types.ts`, `src/learn/lessons.ts`, `src/learn/progress.ts`, `src/learn/session.ts`) verified by automated `chess.js` legality/property tests, consumed by `src/pages/LearnPage.tsx` reusing `<Board id="learn-board">` (including right-click arrows, overflowing `✓`/`✕` badges, and tone-tinted squares) and wired into `App.tsx` for the `'ogren'` tab.

**Tech Stack:** Vite, React 19, TypeScript, chess.js 1.x, react-chessboard 5.x, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-26-satranc-design.md` (section: Öğren — sırayla açılan dersler).

## Global Constraints

- All UI copy is Turkish.
- Flat colors only: no `box-shadow`, `text-shadow`, CSS gradients (except existing move dots), or CSS keyframe animations. Background `#262421`, panel `#302e2b`, text `#e8e6e3`.
- Do NOT include basic piece-movement lessons ("taşlar nasıl gider") — spec anti-goal explicitly flags spending time on basic piece movement as failure.
- 5 chapters in exact spec order:
  1. `Özel hamleler` (rok, geçerken alma, terfi / şah-mat-pat farkı)
  2. `Temel matlar` (Vezir+Şah matı, Kale+Şah matı, arka sıra matı)
  3. `Taktikler` (çatal, açmaz ve şiş, açarak / çifte saldırı)
  4. `Açılış prensipleri` (merkez kontrolü, taş geliştirme ve erken rok, yaygın tuzaklar)
  5. `Oyunsonu temelleri` (karşı karşıya gelme / opozisyon, geçer piyon ve şah desteği, karenin kuralı)
- Progress persists in `localStorage` key `'satranc.ogren'`. Lessons unlock sequentially: Lesson 1 is unlocked initially; completing lesson `i` unlocks lesson `i + 1`; completed lessons remain replayable anytime.
- Keep the large viewport-scaled board sizing intact.

## Review Focus

1. Every single lesson FEN and solution move in `LESSONS` must be 100% legal in `chess.js` and demonstrate its exact chess rule (castling flag on castling lesson, en passant flag on en passant lesson, promotion flag on promotion lesson, `isCheckmate()` on checkmate lessons). → Task 1 test `every lesson has valid FEN, legal moves, and verified rule properties`.
2. Locked lessons cannot be opened via UI buttons (`disabled`); completing a lesson unlocks the next lesson immediately and persists to `'satranc.ogren'`. → Task 1 & Task 2 tests.
3. Corrupt or old JSON in `'satranc.ogren'` → falls back cleanly to `{ completedIds: [] }` with no crash. → Task 1 test.
4. Multi-step lesson exercises with opponent replies (`replyDelayMs`) → input blocked while opponent reply is pending, timers cleaned up on unmount / `'Tekrar başlat'` / switching lessons. → Task 2 test.
5. Promotion lesson exercise (`a7a8q` / `a7a8r`) → `<Board>`'s promotion picker works seamlessly and accepts the lesson's valid winning promotion(s). → Task 1 & Task 2 tests.

---

### Task 1: Lesson curriculum, progress storage, and exercise session logic

**Files:**
- Create: `src/learn/types.ts`, `src/learn/lessons.ts`, `src/learn/progress.ts`, `src/learn/session.ts`
- Test: `src/learn/lessons.test.ts`, `src/learn/progress.test.ts`, `src/learn/session.test.ts`

**Interfaces (Produces):**
- `src/learn/types.ts`:
  - `export type LessonChapterId = 'ozel' | 'matlar' | 'taktik' | 'acilis' | 'oyunsonu'`
  - `export type LessonChapter = { id: LessonChapterId; title: string; subtitle: string }`
  - `export type LessonArrow = { from: string; to: string; color?: string }`
  - `export type LessonStep = { acceptedMoves: string[]; /* UCI strings e.g. 'e1g1', 'a7a8q' */ reply?: string; /* optional opponent UCI reply */ wrongHint: string; successNote?: string }`
  - `export type Lesson = { id: string; chapterId: LessonChapterId; title: string; summary: string; explanation: string[]; introFen: string; introArrows?: LessonArrow[]; exerciseFen: string; playerColor: 'w' | 'b'; prompt: string; steps: LessonStep[]; takeaway: string; checkRule?: 'castle' | 'enPassant' | 'promotion' | 'checkmate' }`
  - `export type LearnProgress = { completedIds: string[] }`
  - `export type LessonSession = { lesson: Lesson; fen: string; stepIndex: number; awaitingReply: boolean; status: 'playing' | 'completed'; lastMove: { from: string; to: string } | null; mistakes: number }`
- `src/learn/lessons.ts`:
  - `export const LESSON_CHAPTERS: readonly LessonChapter[]` (exact 5 chapters).
  - `export const LESSONS: readonly Lesson[]` (15 lessons, 3 per chapter, all verified against `chess.js` with authentic chess positions, intro arrows, Turkish explanations, clear prompts, and `wrongHint` feedback!).
  - `export function isLessonUnlocked(lessonId: string, completedIds: readonly string[]): boolean` — index 0 is always unlocked; index `i > 0` is unlocked iff `completedIds.includes(LESSONS[i - 1].id)` or `completedIds.includes(lessonId)`.
  - `export function getNextLesson(lessonId: string): Lesson | null`.
- `src/learn/progress.ts`:
  - `export const LEARN_STORAGE_KEY = 'satranc.ogren'`
  - `export function loadLearnProgress(storage?: Storage): LearnProgress` (validates known lesson IDs, deduplicates, handles corrupt JSON & throwing `Storage`).
  - `export function saveLearnProgress(storage: Storage, progress: LearnProgress): void`.
  - `export function markLessonCompleted(progress: LearnProgress, lessonId: string): LearnProgress`.
- `src/learn/session.ts` (pure, immutable):
  - `export function startLessonSession(lesson: Lesson): LessonSession`
  - `export function playLessonMove(session: LessonSession, move: { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' }): { session: LessonSession; result: 'correct' | 'wrong' | 'completed'; hint?: string }` — validates legality with `chess.js` (illegal/out-of-turn/completed returns `'wrong'` with unchanged session), accepts UCI match against `step.acceptedMoves` OR checkmate on final step when `lesson.checkRule === 'checkmate'`; if matched and `step.reply` exists sets `awaitingReply = true` (`result: 'correct'`), else advances `stepIndex` (if past last step → `status = 'completed'`, `result: 'completed'`).
  - `export function applyLessonReply(session: LessonSession): LessonSession` — applies `steps[stepIndex].reply`, advances `stepIndex`, clears `awaitingReply` (if past last step → `status = 'completed'`).
  - `export function lessonHintSquare(session: LessonSession): string | null` and `export function lessonExpectedMove(session: LessonSession): { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' } | null` (from `steps[stepIndex].acceptedMoves[0]`).

- [ ] **Step 1: Write failing tests** in `lessons.test.ts`, `progress.test.ts`, `session.test.ts`:
  - `lessons.test.ts`: exact 5 chapters and 15 lessons (3 per chapter); every lesson has valid `introFen` and `exerciseFen` in `chess.js`; replaying every `step.acceptedMoves[0]` + `step.reply` succeeds legally and satisfies `checkRule` (`castle` → `isKingsideCastle() || isQueensideCastle()`, `enPassant` → `isEnPassant()`, `promotion` → `isPromotion()`, `checkmate` → `isCheckmate()`); `isLessonUnlocked` unlocks Lesson 1 initially and Lesson `i+1` after completing Lesson `i`.
  - `progress.test.ts`: defaults `{ completedIds: [] }`, round trip, corrupt JSON, unknown ID filtering, deduplication, throwing `Storage`.
  - `session.test.ts`: single-step lesson completion, multi-step lesson with opponent reply, wrong move returns `wrongHint` without changing FEN and increments `mistakes`, illegal move leaves `mistakes` unchanged, `lessonHintSquare` / `lessonExpectedMove`.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement `types.ts`, `lessons.ts`, `progress.ts`, `session.ts`.
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS (0 errors, 0 new warnings).
- [ ] **Step 5:** Commit `feat: lesson curriculum, sequential unlock progress, and exercise session`.

### Task 2: `LearnPage` UI and `App` wiring

**Files:**
- Create: `src/pages/LearnPage.tsx`
- Modify: `src/App.tsx`, `src/styles.css`
- Test: `src/pages/LearnPage.test.tsx`, update `src/App.test.tsx`

**Interfaces (Produces):**
- `LearnPageProps = { storage?: Storage; replyDelayMs?: number }` (defaults: safe `localStorage`, `import.meta.env.MODE === 'test' ? 0 : 400`).
- Layout:
  - Center `.board-area`: `<Board id="learn-board" boardKey={`${activeLesson.id}:${phase}:${resetKey}`} ... />`:
    - In `'intro'` phase: read-only board showing `activeLesson.introFen`, `orientation={activeLesson.playerColor === 'b' ? 'black' : 'white'}`, `arrows={activeLesson.introArrows}` (green `#5c9a42`).
    - In `'practice'` phase: interactive board showing `session.fen`, `canMove` enabled when `status === 'playing' && !awaitingReply`, right-click arrows enabled, 2-stage `'İpucu'` (1st press highlights `hintSquare`, 2nd press draws arrow), green `✓` + `best` tint on correct/completed moves, red `✕` + `blunder` tint on wrong moves (clears on next move / hint / reset).
  - Right `.right-panel`:
    - Header `'Öğren'` + progress counter `'Tamamlanan: X / 15'`.
    - Two-mode switcher inside the panel (or `'Ders listesi'` back button when inside a lesson):
      - **List view** (default when opening `Öğren`): 5 chapters with their 3 lessons each; completed lessons show `'Tamamlandı'` / `✓`, unlocked lessons clickable, locked lessons `disabled` with `'Kilitli'` label. Clicking an unlocked lesson opens it in `'intro'` phase.
      - **Active lesson view**: `'← Ders listesi'` button, lesson title & chapter label:
        - `'intro'` phase: paragraphs from `explanation`, `'Alıştırmaya geç'` primary button.
        - `'practice'` phase: exercise `prompt`, feedback status (`wrongHint`, `'Doğru! Devam et.'`, or `'Ders tamamlandı!'` + `takeaway`), `'İpucu'`, `'Tekrar başlat'`, `'Anlatıma dön'`, and on completion `'Sonraki ders'` (when `getNextLesson` exists) + `'Ders listesi'`.
- `App.tsx`: lazy-mount `LearnPage` on first visit to `'ogren'` and keep it mounted (`display: contents/none` + `hidden`), leaving only `'arkadas'` showing `'Yakında'`.
- Update `src/App.test.tsx`: `'unbuilt section shows Yakında'` clicks `'Arkadaş'`, and add a test confirming `'Öğren'` opens `LearnPage` without `'Yakında'`.

- [ ] **Step 1: Write failing tests** in `LearnPage.test.tsx` and `App.test.tsx`:
  - `LearnPage.test.tsx`:
    - Renders 5 chapter headings, progress `'Tamamlanan: 0 / 15'`, Lesson 1 unlocked and Lesson 2 disabled (`'Kilitli'`).
    - Opening Lesson 1 shows explanation paragraphs and `'Alıştırmaya geç'`; clicking `'Alıştırmaya geç'` starts interactive practice; wrong move shows `wrongHint` + red `✕` badge; hint 1st press highlights square & 2nd press draws arrow; playing correct move completes Lesson 1, shows `'Ders tamamlandı!'`, updates progress to `'Tamamlanan: 1 / 15'`, persists to storage, and unlocks Lesson 2 (`'Sonraki ders'` opens Lesson 2).
    - Multi-step lesson with `replyDelayMs: 400` (fake timers) blocks input during opponent reply and cleans up timers on `'Tekrar başlat'` / unmount.
  - `App.test.tsx`: `'Öğren'` sidebar opens `LearnPage` (no `'Yakında'`), `'Arkadaş'` still shows `'Yakında'`.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement `LearnPage.tsx`, `App.tsx`, and flat dark CSS in `styles.css`.
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS (0 errors, 0 new warnings).
- [ ] **Step 5:** Commit `feat: interactive Learn page with 5 chapters and 15 lessons`.

### Task 3: Chess sound effects and small mute toggle button

**Files:**
- Create: `src/game/sound.ts`, `src/game/sound.test.ts`
- Modify: `src/settings/settings.ts`, `src/settings/settings.test.ts`, `src/components/Sidebar.tsx`, `src/pages/SettingsPage.tsx`, `src/pages/BotPage.tsx`, `src/pages/PuzzlePage.tsx`, `src/pages/AnalysisPage.tsx`, `src/pages/LearnPage.tsx`, `src/styles.css`, `src/App.test.tsx`

**Interfaces (Produces):**
- `src/game/sound.ts`:
  - `export type SoundType = 'move' | 'capture' | 'castle' | 'check' | 'promote' | 'gameEnd' | 'wrong'`
  - `export function classifyMoveSound(move: { captured?: string; promotion?: string; san?: string; flags?: string }, state?: { inCheck?: boolean; isGameOver?: boolean }): SoundType` — priority: `isGameOver` → `'gameEnd'`, `inCheck` or `san` ending in `+`/`#` → `'check'`, `promotion` → `'promote'`, `flags` containing `'k'`/`'q'` or `san` starting with `'O-O'` → `'castle'`, `captured` or `san` containing `'x'` → `'capture'`, else `'move'`.
  - `export function playSound(type: SoundType, enabled = true): void` — synthesizes clean subtle wooden chess board tones via Web Audio API (`AudioContext` / `webkitAudioContext`), no-op when `!enabled` or `AudioContext` unavailable (jsdom-safe, catches autoplay/suspended errors gracefully).
- `src/settings/settings.ts`:
  - Add `soundEnabled: boolean` (default `true`) to `Settings` & `DEFAULT_SETTINGS`, persisted in `'satranc.ayarlar'`, backward-compatible migration in `normalizeSettings`.
- `src/components/Sidebar.tsx` & `src/pages/SettingsPage.tsx`:
  - Add a compact icon toggle button in `Sidebar` (`aria-label={settings.soundEnabled ? 'Sesi kapat' : 'Sesi aç'}`, `aria-pressed={!settings.soundEnabled}`) with a clean flat inline SVG speaker/muted icon so sound can be muted/unmuted from any page in 1 click.
  - Add `'Ses efektleri'` checkbox in `SettingsPage.tsx`.
- Wire `playSound` (respecting `settings.soundEnabled`) into:
  - `BotPage` (player move, bot reply, game over),
  - `PuzzlePage` (setup move, player correct/solved/wrong move, opponent reply, solution step),
  - `LearnPage` (correct/completed/wrong move, opponent reply),
  - `AnalysisPage` (stepping to a ply `k >= 1` via button/click/keyboard).

- [ ] **Step 1: Write failing tests** in `src/game/sound.test.ts`, `src/settings/settings.test.ts`, and `src/App.test.tsx`:
  - `sound.test.ts`: `classifyMoveSound` returns `'gameEnd'`, `'check'`, `'promote'`, `'castle'`, `'capture'`, `'move'` in priority order; `playSound` calls Web Audio oscillators when enabled and does nothing when `enabled === false` or `AudioContext` is absent.
  - `settings.test.ts`: `soundEnabled` defaults to `true`, persists round-trip, falls back to `true` on legacy JSON missing `soundEnabled` or non-boolean value.
  - `App.test.tsx`: clicking the small sidebar mute button (`'Sesi kapat'`) toggles to `'Sesi aç'` and persists `"soundEnabled":false` in `localStorage`.
- [ ] **Step 2:** Run focused tests → FAIL.
- [ ] **Step 3:** Implement `sound.ts`, settings update, Sidebar mute button, SettingsPage toggle, and sound triggers across Bot/Puzzles/Learn/Analysis.
- [ ] **Step 4:** `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` → PASS (0 errors, 0 new warnings).
- [ ] **Step 5:** Commit `feat: add Web Audio chess sound effects and sidebar mute toggle`.
