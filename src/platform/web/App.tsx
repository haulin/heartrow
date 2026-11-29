import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { DEFAULT_CUSTOM, canContinue, continueTarget, customMode, customOfMode } from '../../core'
import type { CustomGenerator, EffectId, ModeConfig, Move } from '../../core'
import {
    FRESH_VIEW,
    challengeList,
    challengeQuery,
    heartsAtDeadline,
    importResults,
    improvementLines,
    loadImprovements,
    loadResults,
    recordFinished,
    resultsText,
    runLook,
    saveImprovements,
    saveResults,
    viewFromSearch,
} from './challenges'
import { Button } from './components/Button'
import { Surface } from './components/Surface'
import type { ChallengeView } from './challenges'
import { Compendium } from './Compendium'
import { FRESH_COMPENDIUM, compendiumQuery, compendiumViewFromSearch } from './compendiumView'
import type { CompendiumView } from './compendiumView'
import { editorQuery } from './custom'
import { RESOURCE_ORDER } from './displayOrder'
import { AboutDialog, LoadResultsDialog, LoadRunDialog, LogDialog, PilesDialog, RunDialog, SettingsDialog, SummaryDialog } from './Dialogs'
import type { PasteFeedback } from './Dialogs'
import { Backdrop } from './Backdrop'
import { GeneratorScreen } from './GeneratorScreen'
import { Glyph } from './Glyph'
import { ChallengeScreen } from './ChallengeScreen'
import { Home } from './Home'
import { StandardScreen } from './StandardScreen'
import { Rich } from './Rich'
import { Stats } from './Stats'
import { flip, loopTimeFactor, resolveSpeed, snapshotSlots } from './anim'
import { autoplayKind, playsInAutoplay } from './autoplay'
import { previewHand } from './handPreview'
import type { HandPreview } from './handPreview'
import { HAND_SORTS, arrangeHand, nextHandSort } from './handView'
import type { HandSort } from './handView'
import { browserReducedMotion, createPresenter } from './anim/presenter'
import { parseStartParams, randomSeed, routeFor, shareQuery } from './mode'
import { parseRunText, runOf } from './resume'
import { applyTheme, loadSettings, saveSettings } from './settings'
import { SKIN_IDS, getSkin } from './skins'
import type { GameStore } from './store'
import type { AppStorage } from './storage'
import { spoken, statusMessage, unrecordedNote } from './text'
import { useHoldRepeat } from './useHoldRepeat'
import { buildCardView, edgeMark } from './view/cardView'

type DialogName = 'about' | 'load' | 'log' | 'loadResults' | 'piles' | 'run' | 'settings' | 'summary'
type Screen = 'home' | 'game' | 'custom' | 'standard' | 'challenges' | 'compendium'

export interface AppProps {
    store: GameStore
    storage: AppStorage
    /** `game` when the address starts a run, `custom` for the generator editor, `home` otherwise. */
    initial: Screen
    /** Whether a run is already in memory (the default is that one exists when the app opens on the game). */
    started?: boolean
}

/** The session the view draws. It can trail the latest one while an animation plays. */
const RESOURCE_SYMBOL = { gold: '●', power: '⚔', hearts: '♥' } as const
const PREVIEW_RESOURCES = RESOURCE_ORDER.map((key) => ({ key, symbol: RESOURCE_SYMBOL[key] }))

const NOTHING_IN_HAND: HandPreview = { gold: 0, power: 0, hearts: 0, atLeast: { gold: false, power: false, hearts: false } }

function useShownSession(store: GameStore) {
    const [, setTick] = useState(0)
    useEffect(() => store.subscribe(() => setTick((n) => n + 1)), [store])
    return store.getShown()
}

export function App({ store, storage, initial, started: startedAtOpen = initial === 'game' }: AppProps) {
    const session = useShownSession(store)
    const { state } = session
    const [settings, setSettings] = useState(() => loadSettings(storage, SKIN_IDS))
    const [dialog, setDialog] = useState<DialogName | null>(null)
    const [screen, setScreen] = useState<Screen>(initial)
    const [results, setResults] = useState(() => loadResults(storage))
    const [improvements, setImprovements] = useState(() => loadImprovements(storage))
    const [challengeView, setChallengeView] = useState(() =>
        initial === 'challenges' ? viewFromSearch(window.location.search, challengeList(DEFAULT_CUSTOM)) : FRESH_VIEW,
    )
    // Where the player was in the compendium (tab, effect, search and filters). It outlives the screen, so coming back finds the same place.
    const [compendiumView, setCompendiumView] = useState<CompendiumView>(() =>
        initial === 'compendium' ? compendiumViewFromSearch(window.location.search) : FRESH_COMPENDIUM,
    )
    // How the hand is laid out. This is only the view: the game never sees it.
    const [handSort, setHandSort] = useState<HandSort>('draw')
    const [hidePlayed, setHidePlayed] = useState(false)
    // The store always holds a game, but a run only counts once it was started from a link or the menu.
    const [started, setStarted] = useState(startedAtOpen)
    // The editor's settings come from the address, so it opens the same after a reload. The key makes a new visit start from fresh settings.
    const [editor, setEditor] = useState<{ def: CustomGenerator; key: number }>(() => ({
        def: initial === 'custom' ? (routeFor(window.location.search, null) as { def: CustomGenerator }).def : DEFAULT_CUSTOM,
        key: 0,
    }))
    // The Custom card starts from the settings of the latest run, so editing and starting again picks up where it left off.
    const customSettings = started ? customOfMode(state.config) : DEFAULT_CUSTOM
    const challenges = challengeList(customSettings)
    const look = runLook(state.config)
    const rootRef = useRef<HTMLDivElement>(null)
    const settingsRef = useRef(settings)
    settingsRef.current = settings
    const presenter = useMemo(
        () =>
            createPresenter(store, {
                root: () => rootRef.current,
                speed: () => settingsRef.current.anim,
                reducedMotion: browserReducedMotion,
            }),
        [store],
    )
    useEffect(() => () => presenter.dispose(), [presenter])
    const skin = getSkin(settings.skin)

    useEffect(() => applyTheme(document.documentElement, settings.theme), [settings.theme])

    const changeSettings = (next: typeof settings) => {
        setSettings(next)
        saveSettings(storage, next)
    }

    useLayoutEffect(() => presenter.rendered())

    // Where the cards were before a sort or hide, so the cards that moved slide to their new place.
    const handBefore = useRef<Map<number, DOMRect> | null>(null)
    useLayoutEffect(() => {
        const before = handBefore.current
        handBefore.current = null
        if (before && rootRef.current) flip(rootRef.current, before, resolveSpeed(settings.anim, browserReducedMotion()), false)
    }, [handSort, hidePlayed])
    const rearrangeHand = (change: () => void) => {
        if (rootRef.current) handBefore.current = snapshotSlots(rootRef.current)
        change()
    }

    // A finished run counts for its challenge goal. A replay does not, since someone else played it.
    useEffect(() => {
        if (store.getReplayProgress()) return
        const before = loadResults(storage)
        const next = recordFinished(storage, state, __APP_VERSION__)
        if (!next) return
        setResults(next)
        const lines = improvementLines(before, next, state.config)
        if (lines.length === 0) return
        const improvements = { run: shareQuery(state.config, state.seed), lines }
        saveImprovements(storage, improvements)
        setImprovements(improvements)
    }, [state.status, state.seed, heartsAtDeadline(state)])

    // The summary opens when a run ends in front of the player. A run that was already over when the page opened, and a replay, do not open it.
    const lastSeen = useRef({ seed: state.seed, status: state.status })
    useEffect(() => {
        const before = lastSeen.current
        lastSeen.current = { seed: state.seed, status: state.status }
        const justEnded = state.status !== 'playing' && before.seed === state.seed && before.status === 'playing'
        if (justEnded && screen === 'game' && !store.getReplayProgress()) setDialog('summary')
    }, [state.status, state.seed])

    const dispatch = (move: Move) => store.dispatch(move)
    const holdNext = useHoldRepeat(() => store.replayNext() !== null)
    const holdUndo = useHoldRepeat(() => {
        if (!store.canUndo()) return false
        store.undo()
        return true
    })
    const playing = state.status === 'playing'
    const autoKind = playing && !state.pendingExile ? autoplayKind(state.hand) : undefined

    /** Clicks are resolved by card id against the latest state, so a card that shifts while an animation plays is never clicked by mistake. */
    const takeCard = (id: number) => {
        const s = store.getState()
        const rowIndex = s.row.findIndex((c) => c.id === id)
        if (rowIndex < 0) return
        if (s.pendingExile) {
            dispatch({ type: 'exile', rowIndex })
            return
        }
        dispatch({ type: 'take', rowIndex })
    }
    const handCard = (id: number) => {
        const s = store.getState()
        const handIndex = s.hand.findIndex((c) => c.id === id)
        if (handIndex >= 0) dispatch(s.pendingExile ? { type: 'exile', handIndex } : { type: 'play', handIndex })
    }

    // Left to right. The presenter plays the queued moves as a quick stagger.
    const autoplay = () => {
        const kind = autoplayKind(store.getState().hand)
        if (!kind) return
        // Played cards stay in the hand, so the hand only grows while playing and index i is always the next unvisited card.
        for (let i = 0; i < store.getState().hand.length; i++) {
            const s = store.getState()
            if (s.status !== 'playing' || s.pendingExile) return
            const c = s.hand[i]
            if (c && playsInAutoplay(kind, c)) dispatch({ type: 'play', handIndex: i })
        }
    }

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const target = e.target as Element | null
            if (screen !== 'game' || e.code !== 'Space' || target?.closest?.('button, select, input, textarea, dialog, [role="button"]'))
                return
            e.preventDefault()
            autoplay()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    })

    // Back and forward move between the screens: home, the run in memory, the generator editor, or the run a game address names.
    useEffect(() => {
        const onPop = () => {
            const run = started ? shareQuery(store.getState().config, store.getState().seed) : null
            const route = routeFor(window.location.search, run)
            setDialog(null)
            if (route.screen === 'challenges') setChallengeView(viewFromSearch(window.location.search, challenges))
            if (route.screen === 'compendium') setCompendiumView(compendiumViewFromSearch(window.location.search))
            if (route.screen !== 'game' && route.screen !== 'custom') return setScreen(route.screen)
            if (route.screen === 'custom') {
                setEditor((e) => ({ def: route.def, key: e.key + 1 }))
                return setScreen('custom')
            }
            if (route.start) {
                store.newGame(route.start.config, route.start.seed)
                setStarted(true)
            }
            setScreen('game')
        }
        window.addEventListener('popstate', onPop)
        return () => window.removeEventListener('popstate', onPop)
    })

    /** Every screen change is a new history entry (marked as ours), so Back returns to the screen you came from. */
    const push = (query: string) => globalThis.history?.pushState({ in: true }, '', query)

    const startNew = (config: ModeConfig) => {
        const seed = randomSeed()
        setDialog(null)
        store.newGame(config, seed)
        // Keep the address in step with the run, so a reload or a copied address gives the same game.
        push(shareQuery(config, seed))
        setStarted(true)
        setScreen('game')
    }

    const goHome = () => {
        setDialog(null)
        push(window.location.pathname)
        setScreen('home')
    }

    const resume = () => {
        push(shareQuery(state.config, state.seed))
        setScreen('game')
    }

    /** Opens the editor with the settings of `def`. */
    const openEditor = (def: CustomGenerator) => {
        setDialog(null)
        push(editorQuery(def))
        setEditor((e) => ({ def, key: e.key + 1 }))
        setScreen('custom')
    }

    const openStandard = () => {
        push('?screen=standard')
        setScreen('standard')
    }

    const openChallenges = () => {
        push(challengeQuery(challenges, challengeView, results))
        setScreen('challenges')
    }

    const openCompendium = () => {
        push(compendiumQuery(compendiumView))
        setScreen('compendium')
    }

    /** From the run summary. Back returns to the game; the summary itself is reopened from the log. */
    const openEffectPage = (effect: EffectId) => {
        const view: CompendiumView = { ...FRESH_COMPENDIUM, tab: 'effects', effect }
        setDialog(null)
        push(compendiumQuery(view))
        setCompendiumView(view)
        setScreen('compendium')
    }

    /** Moving to another tab or effect is a new history entry, so Back returns to where the player was. The same place twice is not. */
    const navigateCompendium = (view: CompendiumView) => {
        setCompendiumView(view)
        if (compendiumQuery(view) !== window.location.search) push(compendiumQuery(view))
    }

    /** The search and the filters change in place, and stay in the address, so Back keeps them. */
    const adjustCompendium = (view: CompendiumView) => {
        setCompendiumView(view)
        globalThis.history?.replaceState(globalThis.history.state, '', compendiumQuery(view))
    }

    /** The address follows the card and goal, so a reload (or a tab the browser dropped) and a shared link open the same place. */
    const changeChallengeView = (view: ChallengeView) => {
        setChallengeView(view)
        globalThis.history?.replaceState(globalThis.history.state, '', challengeQuery(challenges, view, results))
    }

    const importPastedResults = (text: string): PasteFeedback => {
        const outcome = importResults(results, text)
        if ('error' in outcome) return { message: outcome.error, ok: false }
        saveResults(storage, outcome.results)
        setResults(outcome.results)
        const { improved } = outcome
        return {
            message:
                improved === 0 ? 'Nothing new in that record.' : `Imported: ${improved} ${improved === 1 ? 'goal' : 'goals'} improved.`,
            ok: true,
        }
    }

    const loadReplay = (text: string): string | null => {
        const saved = parseRunText(text, __APP_VERSION__)
        if (!saved) return 'This is not a valid replay for this game version.'
        const start = parseStartParams(saved.query)
        if (!store.loadReplay(start.config, start.seed, saved.moves)) return 'The replay contains a move the rules reject.'
        setDialog(null)
        push(shareQuery(start.config, start.seed))
        setStarted(true)
        setScreen('game')
        return null
    }

    /** Leaves the editor or the level picker the way the browser's Back would. Without an entry of ours behind it (a pasted address), it goes to the menu. */
    const leaveEditor = () => {
        if (globalThis.history?.state?.in) return globalThis.history.back()
        globalThis.history?.replaceState({ in: true }, '', window.location.pathname)
        setScreen('home')
    }

    const over = statusMessage(state, session.moves)
    const exilePrompt =
        state.pendingExile > 1 ? `Exile ${state.pendingExile} cards or river recruits, or skip.` : 'Exile a card or river recruit, or skip.'
    const text = over ?? (state.pendingExile ? exilePrompt : session.message)
    const label = `${spoken(text)}${over !== null ? ' Activate to open the full log.' : state.pendingExile ? ' Select a card to exile, or skip.' : ' Activate to open the full log.'}`

    const shownHand = arrangeHand(state.hand, handSort, hidePlayed)
    const n = shownHand.length
    const overlap = n > 5 ? (n - 5) / (n - 1) : 0
    const nextSort = HAND_SORTS.find((sort) => sort.id === nextHandSort(handSort))!
    const currentSort = HAND_SORTS.find((sort) => sort.id === handSort)!
    const replay = store.getReplayProgress()
    // Once a run is over, End turn, Play simple, Flush and Undo have nothing left to do, so the summary takes their place.
    const finished = !playing && !replay
    // Once the run is over nothing is left to play, but the zeros stay so the row keeps its shape.
    const preview = useMemo(() => previewHand(state) ?? NOTHING_IN_HAND, [state])
    const close = () => setDialog(null)
    const playOn =
        canContinue(state) && !replay
            ? () => {
                  close()
                  dispatch({ type: 'continue' })
              }
            : null
    const recordsOfThisRun = improvements?.run === shareQuery(state.config, state.seed) && !playing ? improvements.lines : []
    const dialogs = (
        <>
            {dialog === 'about' ? <AboutDialog state={screen === 'game' ? state : undefined} onClose={close} /> : null}
            {dialog === 'log' ? <LogDialog history={session.history} onSummary={() => setDialog('summary')} onClose={close} /> : null}
            {dialog === 'run' ? (
                <RunDialog
                    state={state}
                    run={() => JSON.stringify(runOf(store, __APP_VERSION__))}
                    onLoad={() => setDialog('load')}
                    onEdit={() => openEditor(customOfMode(state.config))}
                    onClose={close}
                />
            ) : null}
            {dialog === 'summary' ? (
                <SummaryDialog
                    state={state}
                    moves={session.moves}
                    records={recordsOfThisRun}
                    onPlayOn={playOn}
                    onOpenEffect={openEffectPage}
                    onClose={close}
                />
            ) : null}
            {dialog === 'load' ? <LoadRunDialog onLoad={loadReplay} onClose={close} /> : null}
            {dialog === 'piles' ? <PilesDialog state={state} skin={skin} onClose={close} /> : null}
            {dialog === 'loadResults' ? <LoadResultsDialog onImport={importPastedResults} onClose={close} /> : null}
            {dialog === 'settings' ? (
                <SettingsDialog
                    settings={settings}
                    onChange={changeSettings}
                    results={() => resultsText(results)}
                    onPasteResults={() => setDialog('loadResults')}
                    onClose={close}
                />
            ) : null}
        </>
    )

    if (screen === 'home') {
        return (
            <div ref={rootRef} class="app">
                <Backdrop scene="home" />
                <Home
                    canResume={started}
                    onResume={resume}
                    onStandard={openStandard}
                    onChallenges={openChallenges}
                    onCompendium={openCompendium}
                    onSettings={() => setDialog('settings')}
                    onAbout={() => setDialog('about')}
                />
                {dialogs}
            </div>
        )
    }

    if (screen === 'challenges') {
        return (
            <div ref={rootRef} class="app">
                <Backdrop scene="pick" />
                <ChallengeScreen
                    challenges={challenges}
                    results={results}
                    replaces={started}
                    onStart={startNew}
                    onEdit={() => openEditor(customSettings)}
                    onBack={leaveEditor}
                    view={challengeView}
                    onView={changeChallengeView}
                />
                {dialogs}
            </div>
        )
    }

    if (screen === 'compendium') {
        return (
            <div ref={rootRef} class="app">
                <Backdrop scene="lore" />
                <Compendium
                    view={compendiumView}
                    skin={skin}
                    animSpeed={resolveSpeed(settings.anim, browserReducedMotion())}
                    onNavigate={navigateCompendium}
                    onAdjust={adjustCompendium}
                    onHome={goHome}
                />
                {dialogs}
            </div>
        )
    }

    if (screen === 'standard') {
        return (
            <div ref={rootRef} class="app">
                <Backdrop scene="pick" />
                <StandardScreen results={results} replaces={started} onPick={startNew} onBack={leaveEditor} />
                {dialogs}
            </div>
        )
    }

    if (screen === 'custom') {
        return (
            <div ref={rootRef} class="app">
                <Backdrop scene="forge" />
                <GeneratorScreen
                    key={editor.key}
                    initial={editor.def}
                    onChange={(def) => globalThis.history?.replaceState(globalThis.history.state, '', editorQuery(def))}
                    onStart={(def) => startNew(customMode(def))}
                    onBack={leaveEditor}
                />
                {dialogs}
            </div>
        )
    }

    return (
        <div ref={rootRef} class="app" data-anim={settings.anim} style={{ '--loop-time': loopTimeFactor(settings.anim) }}>
            <Backdrop scene="play" />
            <main>
                <header>
                    <Button variant="secondary" onClick={goHome} title="Back to the menu. The run stays in memory.">
                        <Glyph name="back" />
                        Home
                    </Button>
                    <Button
                        variant="mode"
                        accent={look.accent}
                        onClick={() => setDialog('run')}
                        aria-haspopup="dialog"
                        title="Mode, goal, seed and settings of this run"
                    >
                        <Glyph name={look.icon} />
                        {look.name}
                        <Glyph name="info" />
                    </Button>
                </header>
                <Stats
                    state={{ ...state, ...store.getHolds() }}
                    onFlush={() => dispatch({ type: 'flush' })}
                    onPiles={() => setDialog('piles')}
                />

                <div class="river-head">
                    <h2>River</h2>
                    <span class="chevrons" aria-hidden="true" />
                    <span class="gate-name">Gate</span>
                </div>
                <div class="cards row" data-zone="row" data-edge={edgeMark(state.row[state.row.length - 1])}>
                    <span class="gate-lock" role="img" title="This card stays when you flush" aria-label="This card stays when you flush" />
                    {state.row.map((card, i) => (
                        <div class="slot" key={card.id}>
                            <skin.Card view={buildCardView(card, 'row', i, state)} onActivate={() => takeCard(card.id)} />
                        </div>
                    ))}
                </div>

                <div class="bar">
                    {replay ? (
                        replay.done < replay.total ? (
                            <Button
                                variant="secondary"
                                class="hold"
                                title="Hold to keep going."
                                {...holdNext.pointerProps}
                                onClick={holdNext.onClickOnce(() => store.replayNext())}
                            >
                                Next move {replay.done + 1}/{replay.total}
                            </Button>
                        ) : (
                            <span class="rules">Replay complete · {replay.total} moves</span>
                        )
                    ) : null}
                    {playOn ? (
                        <Button title={unrecordedNote(state) ?? undefined} onClick={playOn}>
                            Keep playing to turn {continueTarget(state)}
                        </Button>
                    ) : null}
                    {finished ? (
                        <Button variant={playOn ? 'secondary' : 'primary'} onClick={() => setDialog('summary')}>
                            Run summary
                        </Button>
                    ) : null}
                    {replay || finished ? null : (
                        <>
                            <Button disabled={!playing || state.pendingExile > 0} onClick={() => dispatch({ type: 'endTurn' })}>
                                End turn
                            </Button>
                            <Button
                                variant="secondary"
                                class="autoplay"
                                disabled={!autoKind}
                                title={
                                    autoKind === 'rest'
                                        ? 'Plays every card still in your hand, including cards with effects and Retain cards. Shortcut: space.'
                                        : 'Plays every card that needs no decision, such as plain gains, Draw and Flip, except Retain cards. When none are left it plays the rest. Shortcut: space.'
                                }
                                onClick={autoplay}
                            >
                                {autoKind === 'rest' ? 'Play rest' : 'Play simple'}
                            </Button>
                            <Button
                                variant="secondary"
                                disabled={!playing || state.pendingExile > 0 || state.flushes < 1}
                                title="Replaces the four left cards of the river; the card at the Gate stays."
                                onClick={() => dispatch({ type: 'flush' })}
                            >
                                Flush
                            </Button>
                        </>
                    )}
                    {finished ? null : (
                        <Button
                            variant="secondary"
                            class="hold"
                            disabled={!store.canUndo()}
                            title={
                                replay
                                    ? 'Undo the last replay move. Hold to keep going.'
                                    : 'Undo your last move this turn. Random outcomes replay the same way. Hold to keep going.'
                            }
                            {...holdUndo.pointerProps}
                            onClick={holdUndo.onClickOnce(store.undo)}
                        >
                            Undo
                        </Button>
                    )}
                    {replay ? (
                        <Button title="Stop the replay here and play on yourself." onClick={store.takeOverReplay}>
                            Take over
                        </Button>
                    ) : null}
                </div>

                <div class="hand-head">
                    <h2>Your hand · {state.hand.length}</h2>
                    <span
                        class="hand-preview"
                        title="What the cards in your hand add when played, in hand order. A + means at least: a Flip counts low and drawn cards are not counted."
                    >
                        {PREVIEW_RESOURCES.map(({ key, symbol }) => (
                            <span key={key}>
                                <Rich text={`${preview[key]}${preview.atLeast[key] ? '+' : ''} ${symbol}`} />
                            </span>
                        ))}
                    </span>
                    <Button
                        variant="secondary"
                        class="hand-tool"
                        aria-label={`Hand sorted by ${currentSort.name}. Sort by ${nextSort.name}.`}
                        title={`Sorted by ${currentSort.name}. Click to sort by ${nextSort.name}.`}
                        onClick={() => rearrangeHand(() => setHandSort(nextHandSort(handSort)))}
                    >
                        <Glyph name="sort" />
                        <sub>{currentSort.letter}</sub>
                    </Button>
                    <Button
                        variant="secondary"
                        class="hand-tool"
                        selected={hidePlayed}
                        aria-label={hidePlayed ? 'Show played cards' : 'Hide played cards'}
                        title={hidePlayed ? 'Played cards are hidden. Click to show them.' : 'Click to hide the cards you have played.'}
                        onClick={() => rearrangeHand(() => setHidePlayed(!hidePlayed))}
                    >
                        <Glyph name={hidePlayed ? 'eye-off' : 'eye'} />
                    </Button>
                </div>
                <div class={`cards hand${n >= 10 ? ' large' : ''}`} data-zone="hand" style={{ '--k': overlap }}>
                    {shownHand.map((card, i) => (
                        <div class="slot" key={card.id}>
                            <skin.Card view={buildCardView(card, 'hand', i, state)} onActivate={() => handCard(card.id)} />
                        </div>
                    ))}
                </div>

                <div class="msg-row">
                    <Surface
                        id="msg"
                        class={`msg${state.pendingExile ? ' warn' : ''}${settings.anim === 'off' ? ' calm' : ''}`}
                        title="Click for the full log"
                        role="button"
                        tabIndex={0}
                        aria-haspopup="dialog"
                        aria-label={label}
                        onClick={() => setDialog('log')}
                        onKeyDown={(e: KeyboardEvent) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                setDialog('log')
                            }
                        }}
                    >
                        <Rich text={text} />
                    </Surface>
                    {state.pendingExile ? <Button onClick={() => dispatch({ type: 'skipExile' })}>Skip exile</Button> : null}
                </div>
                <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">
                    {spoken(text)}
                </div>
            </main>

            {dialogs}
        </div>
    )
}
