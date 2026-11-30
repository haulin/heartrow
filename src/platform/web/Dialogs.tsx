import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { GOALS, continueTarget } from '../../core'
import type { Card, EffectId, GameState, Move } from '../../core'
import { Button } from './components/Button'
import { Surface } from './components/Surface'
import { Tabs } from './components/Tabs'
import { TitleStrip } from './components/TitleStrip'
import { Select, TextArea } from './components/Field'
import { goalOfMode, hasChangedSettings, isFromOtherVersion, runName } from './challenges'
import { FullscreenButton } from './FullscreenButton'
import { Glyph } from './Glyph'
import { Rich } from './Rich'
import { ANIM_SPEEDS, THEMES } from './settings'
import type { Settings } from './settings'
import { shareQuery } from './mode'
import { SKINS } from './skins'
import type { CardSkin } from './skins'
import { HeartsChart } from './HeartsChart'
import { deckSummary, heartsBreakdown, heartsPerTurn, moveFacts, outcomeLine, sortPile, unrecordedNote } from './text'
import { buildCardView } from './view/cardView'

/** A dialog with a title bar that holds the close button, so a long body scrolls under it. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
    const ref = useRef<HTMLDialogElement>(null)
    // A layout effect opens the dialog before the browser paints. When one dialog replaces another, the old one is removed in the same
    // commit, so a plain effect would leave one frame with no dialog and no backdrop: a flash.
    useLayoutEffect(() => {
        const d = ref.current
        if (!d || d.open) return
        const opener = document.activeElement
        if (typeof d.showModal === 'function') d.showModal()
        else d.setAttribute('open', '')
        return () => {
            if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
        }
    }, [])
    return (
        <Surface as="dialog" surfaceRef={ref} onClose={onClose} onClick={(e: MouseEvent) => e.target === e.currentTarget && onClose()}>
            <div class="dlg">
                <TitleStrip class="dlg-head">
                    <h2>{title}</h2>
                    <Button variant="ghost" class="dlg-close" onClick={onClose}>
                        Close <Glyph name="close" />
                    </Button>
                </TitleStrip>
                <div class="dlg-body">{children}</div>
            </div>
        </Surface>
    )
}

/** Copies text. A LAN page over HTTP is not a secure context, so it cannot promise that the browser clipboard was updated. */
export async function copy(text: string): Promise<boolean> {
    const secure = globalThis.isSecureContext === true
    try {
        if (secure && globalThis.navigator.clipboard) {
            await globalThis.navigator.clipboard.writeText(text)
            return true
        }
    } catch {
        // Try the legacy path below. A browser may expose the API but still reject this write.
    }
    try {
        const box = document.createElement('textarea')
        box.value = text
        box.style.position = 'fixed'
        box.style.opacity = '0'
        document.body.append(box)
        box.focus()
        box.select()
        box.setSelectionRange(0, box.value.length)
        document.execCommand('copy')
        box.remove()
        // The legacy command can return true without making the system clipboard available.
        return false
    } catch {
        return false
    }
}

/**
 * A button that copies `text` and says so for a moment: "Copied", or "Not copied" when the browser refuses.
 * After a refusal the text stays in a selected box under the button, so a phone can copy it by hand.
 */
export function CopyButton({ label, text, title }: { label: string; text: () => string; title?: string }) {
    const [result, setResult] = useState<'copied' | 'failed' | null>(null)
    const [byHand, setByHand] = useState<string | null>(null)
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    useEffect(() => () => clearTimeout(timer.current), [])
    const click = async () => {
        const value = text()
        const copied = await copy(value)
        setResult(copied ? 'copied' : 'failed')
        setByHand(copied ? null : value)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setResult(null), 1500)
    }
    // All three texts share one grid cell and the inactive ones are hidden, so the button keeps the width of the widest and nothing moves
    // when the text changes.
    const shown = result ?? 'idle'
    return (
        <>
            <Button variant="secondary" size="small" class="swap" title={title} onClick={click}>
                <span class={shown === 'idle' ? '' : 'gone'}>{label}</span>
                <span class={shown === 'copied' ? '' : 'gone'}>
                    Copied <Glyph name="check" />
                </span>
                <span class={shown === 'failed' ? '' : 'gone'}>Not copied</span>
            </Button>
            {byHand === null ? null : <CopyByHand text={byHand} />}
        </>
    )
}

/** The text in a read-only box, selected, for a browser that does not let the page write to the clipboard. */
function CopyByHand({ text }: { text: string }) {
    const box = useRef<HTMLTextAreaElement>(null)
    useEffect(() => {
        box.current?.focus()
        box.current?.select()
        box.current?.setSelectionRange(0, text.length)
    }, [text])
    return (
        <TextArea
            fieldRef={box}
            class="copybox"
            name="copyByHand"
            aria-label="Text to copy by hand"
            rows={4}
            readOnly
            value={text}
            onFocus={(e) => e.currentTarget.select()}
        />
    )
}

/** `run` gives the saved-run record (the address and the moves) as text, for a bug report: replaying it rebuilds the run. */
export function SeedLine({ state, run }: { state: GameState; run?: () => string }) {
    const link = `${globalThis.location?.origin ?? ''}${globalThis.location?.pathname ?? ''}${shareQuery(state.config, state.seed)}`
    return (
        <p class="rules">
            Seed <code>{state.seed}</code> <CopyButton label="Copy seed" text={() => String(state.seed)} />{' '}
            <CopyButton label="Copy link" text={() => link} />
            {run ? (
                <>
                    {' '}
                    <CopyButton
                        label="Copy run"
                        text={run}
                        title="Copies the link and every move of this run, to replay it for a bug report."
                    />
                </>
            ) : null}
        </p>
    )
}

/** What kind of run this is: the mode, its goal and length, the generator settings of a custom run, and the seed. */
export function RunDialog({
    state,
    run,
    onLoad,
    onEdit,
    onClose,
}: {
    state: GameState
    run: () => string
    onLoad: () => void
    onEdit: () => void
    onClose: () => void
}) {
    const goalName = GOALS[state.config.goalIndex]!.name
    const name = runName(state.config)
    return (
        <Modal title={name === goalName ? name : `${name} · ${goalName}`} onClose={onClose}>
            <p>
                <Rich text={`Goal: ${state.goal} ♥ in ${state.maxTurns} turns.`} />
            </p>
            {state.config.description ? <p class="rules">Generator: {state.config.description}.</p> : null}
            {hasChangedSettings(state.config) ? (
                <p class="rules">
                    * This run was started as {name.replace('*', '')}
                    {state.config.version ? ` in version ${state.config.version}` : ''}, and that mode has other settings now. You can play
                    on, but it does not count towards any goal and may not play as it did.
                </p>
            ) : isFromOtherVersion(state.config) ? (
                <p class="rules">
                    * This run was started in version {state.config.version}. It has the same settings as {name.replace('*', '')} has now,
                    so it counts towards goals, but it may not play as it did.
                </p>
            ) : goalOfMode(state.config) ? null : (
                <p class="rules">These settings match no preset, so this run does not count towards any goal.</p>
            )}
            <p>
                <Button
                    variant="secondary"
                    onClick={onEdit}
                    title="Opens the generator editor with these settings. Back returns to the run."
                >
                    Open in the generator editor…
                </Button>
            </p>
            <p>
                <Button variant="secondary" onClick={onLoad} title="Replaces this run with a pasted saved or bot replay.">
                    Paste replay…
                </Button>
            </p>
            <SeedLine state={state} run={run} />
        </Modal>
    )
}

/** What a paste box says after a try: a refusal, or news of what it did. */
export interface PasteFeedback {
    message: string
    ok: boolean
}

interface PasteDialogProps {
    title: string
    hint: string
    ariaLabel: string
    placeholder: string
    button: string
    onSubmit: (text: string) => PasteFeedback | null
    onClose: () => void
}

function PasteDialog({ title, hint, ariaLabel, placeholder, button, onSubmit, onClose }: PasteDialogProps) {
    const [text, setText] = useState('')
    const [feedback, setFeedback] = useState<PasteFeedback | null>(null)
    return (
        <Modal title={title} onClose={onClose}>
            <p class="rules">{hint}</p>
            <TextArea
                name="paste"
                aria-label={ariaLabel}
                rows={8}
                value={text}
                onInput={(e) => setText(e.currentTarget.value)}
                placeholder={placeholder}
            />
            {feedback ? <p class={feedback.ok ? 'rules' : 'replaces'}>{feedback.message}</p> : null}
            <p>
                <Button onClick={() => setFeedback(onSubmit(text))} disabled={!text.trim()}>
                    {button}
                </Button>
            </p>
        </Modal>
    )
}

export function LoadRunDialog({ onLoad, onClose }: { onLoad: (text: string) => string | null; onClose: () => void }) {
    const submit = (text: string): PasteFeedback | null => {
        const error = onLoad(text)
        return error === null ? null : { message: error, ok: false }
    }
    return (
        <PasteDialog
            title="Paste replay"
            hint="Paste a saved run or bot replay as JSON. This replaces the run in progress."
            ariaLabel="Replay JSON"
            placeholder='{"version":"…","query":"?…","moves":[…]}'
            button="Load replay"
            onSubmit={submit}
            onClose={onClose}
        />
    )
}

export function LoadResultsDialog({ onImport, onClose }: { onImport: (text: string) => PasteFeedback; onClose: () => void }) {
    return (
        <PasteDialog
            title="Paste results"
            hint="Paste results copied from another device. The better record of each goal is kept, and nothing is removed."
            ariaLabel="Results JSON"
            placeholder='{"results":{…}}'
            button="Import results"
            onSubmit={onImport}
            onClose={onClose}
        />
    )
}

export function AboutDialog({ state, onClose }: { state?: GameState | undefined; onClose: () => void }) {
    return (
        <Modal title="About Heartrow" onClose={onClose}>
            <p class="rules">Version {__APP_VERSION__}</p>
            <p>
                <Rich text="Heartrow is a small, single-player roguelike deckbuilder. Click a hand card to play it, or a river card to buy it. Recruits cost gold ●, go to your discard and work whenever you draw them. Enemies cost power ⚔: defeating one gives its hearts ♥ and effects once, and if one gets past the Gate at the end of the river you lose that many." />
            </p>
            <p>
                Standard levels last 24 turns, and a won run can keep playing to turn 42. Long Run lasts 42 turns and records a high score
                instead of ending when you reach a heart target. In every run costs and enemy pressure increase after turn 24.
            </p>
            <p>
                Every card is generated as it appears. Moss leans gold and rewards a larger deck, Ember leans power and enemies, Tide leans
                draw, cycling and hearts, and all three lean exile.
            </p>
            <p class="rules">
                Standard can produce 26,572 distinct recruits and 1,567 distinct enemies. Custom generators change the card pool and its
                variety.
            </p>
            {state ? <SeedLine state={state} /> : null}
        </Modal>
    )
}

/** The log of the run, with the way to its summary on top. Copying the seed, the link and the run is in the run dialog (`RunDialog`). */
export function LogDialog({ history, onSummary, onClose }: { history: string[]; onSummary: () => void; onClose: () => void }) {
    return (
        <Modal title="Log (newest first)" onClose={onClose}>
            <Button class="dlg-primary" onClick={onSummary} title="The figures of this run so far, or of the finished run.">
                Run summary
            </Button>
            <div class="logbox">
                {history
                    .slice()
                    .reverse()
                    .map((line, i) => (
                        <div key={i} class="logline">
                            <Rich text={line} />
                        </div>
                    ))}
            </div>
        </Modal>
    )
}

/** The labelled figures of a run, in the order the summary lists them. */
function runFacts(state: GameState, moves: readonly Move[]): [label: string, value: string][] {
    const s = state.stats
    const pace = moveFacts(moves)
    return [
        ['Defeated', String(s.kills)],
        ['Recruited', String(s.recruited)],
        ['Exiled', String(s.exiled)],
        ['Lost to escapes', `${s.lostToEscapes} ♥`],
        ['Wasted gold', `${s.wastedGold} ●`],
        ['Wasted power', `${s.wastedPower} ⚔`],
        ['Flushes left', String(state.flushes)],
        ...(pace
            ? ([
                  ['Moves', String(pace.total)],
                  ['Moves per turn', pace.perTurn],
                  ['Busiest turn', `${pace.busiest} (T${pace.busiestTurn})`],
              ] as [string, string][])
            : []),
    ]
}

/** Opens by itself when a run ends: how it ended, where the hearts came from, and the figures of the run. */
export function SummaryDialog({
    state,
    moves,
    records,
    onPlayOn,
    onOpenEffect,
    onClose,
}: {
    state: GameState
    moves: readonly Move[]
    /** What this run improved in its goal's record, if anything. */
    records: readonly string[]
    /** Offered after a win with turns left; null when the run cannot go on. */
    onPlayOn: (() => void) | null
    /** Opens the compendium page of an effect that paid hearts. */
    onOpenEffect: (effect: EffectId) => void
    onClose: () => void
}) {
    const sources = heartsBreakdown(state)
    const largest = Math.max(1, ...sources.map((source) => source.amount))
    const turns = heartsPerTurn(state)
    const panels = [
        { id: 'stats', name: 'Stats', present: true },
        { id: 'hearts', name: 'Hearts', present: turns.length > 0 || sources.length > 0 },
    ].filter((panel) => panel.present)
    const [tab, setTab] = useState('stats')
    return (
        <Modal title="Run summary" onClose={onClose}>
            <p class={`outcome ${state.status}`}>
                <Rich text={outcomeLine(state) ?? `So far: ${state.hearts} ♥ on turn ${state.turn}.`} />
            </p>
            {onPlayOn ? (
                <p>
                    <Button title={unrecordedNote(state) ?? undefined} onClick={onPlayOn}>
                        Keep playing to turn {continueTarget(state)}
                    </Button>
                    {unrecordedNote(state) ? <small class="play-on-note">{unrecordedNote(state)}</small> : null}
                </p>
            ) : null}
            {records.length > 0 ? (
                <ul class="records">
                    {records.map((line) => (
                        <li key={line}>
                            <Rich text={line} />
                        </li>
                    ))}
                </ul>
            ) : null}
            <div class="sum-box">
                <div class="sum-body">
                    <Tabs
                        tabs={panels.map((panel) => ({ id: panel.id, label: <Rich text={panel.name} /> }))}
                        selected={tab}
                        onSelect={setTab}
                    />
                    <section class={`sum-panel sum-run${tab === 'stats' ? '' : ' off'}`} role="tabpanel">
                        <h3>Run</h3>
                        <dl class="facts">
                            {runFacts(state, moves).map(([label, value]) => (
                                <Surface key={label} level="box" small class="fact">
                                    <dt>{label}</dt>
                                    <dd>
                                        <Rich text={value} />
                                    </dd>
                                </Surface>
                            ))}
                        </dl>
                    </section>
                    {panels.length > 1 ? (
                        <section class={`sum-panel sum-hearts${tab === 'hearts' ? '' : ' off'}`} role="tabpanel">
                            {turns.length > 0 ? (
                                <div class="sum-turns">
                                    <h3>Hearts per turn</h3>
                                    <HeartsChart turns={turns} />
                                </div>
                            ) : null}
                            {sources.length > 0 ? (
                                <div>
                                    <h3>Hearts from</h3>
                                    <ul class="bars">
                                        {sources.map(({ name, amount, hint, effect }) => (
                                            <li key={name} title={hint}>
                                                <span class="bar-name">
                                                    {effect ? (
                                                        <button
                                                            type="button"
                                                            class="link"
                                                            aria-label={`${name}: ${hint} Opens its compendium page.`}
                                                            onClick={() => onOpenEffect(effect)}
                                                        >
                                                            {name}
                                                        </button>
                                                    ) : (
                                                        name
                                                    )}
                                                </span>
                                                <span class="bar-track">
                                                    <span class="bar-fill" style={{ width: `${(amount / largest) * 100}%` }} />
                                                </span>
                                                <span class="bar-value">
                                                    <Rich text={`${amount} ♥`} />
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ) : null}
                        </section>
                    ) : null}
                </div>
            </div>
        </Modal>
    )
}

const PILES: [keyof Pick<GameState, 'deck' | 'discard' | 'exile'>, string][] = [
    ['deck', 'Draw pile (sorted; order hidden)'],
    ['discard', 'Discard'],
    ['exile', 'Exile'],
]

/** A number and its resource symbol, in the resource's colour, so the figure you look for is easy to find. */
function Count({ cls, n, sym }: { cls: 'g' | 'p' | 'h'; n: number; sym: string }) {
    return (
        <span class={`${cls} cnt`}>
            <Rich text={`${n} ${sym}`} />
        </span>
    )
}

export function PilesDialog({ state, skin, onClose }: { state: GameState; skin: CardSkin; onClose: () => void }) {
    const d = deckSummary(state)
    return (
        <Modal title="Card piles" onClose={onClose}>
            <div class="summary">
                <div>
                    <b>Your deck:</b> {d.total} cards
                </div>
                <div>
                    <span class="lab">plain gains</span> <Count cls="p" n={d.power} sym="⚔" /> <Count cls="g" n={d.gold} sym="●" />{' '}
                    <Count cls="h" n={d.hearts} sym="♥" />
                </div>
                <div>
                    <span class="lab">effects</span> <Count cls="p" n={d.fxPower} sym="⚔" /> <Count cls="g" n={d.fxGold} sym="●" />{' '}
                    <Count cls="h" n={d.fxHearts} sym="♥" /> {d.fxOther} other
                </div>
                <div>
                    <span class="lab">types</span> <span class="cnt ember">{d.ember} Ember</span>{' '}
                    <span class="cnt moss">{d.moss} Moss</span> <span class="cnt tide">{d.tide} Tide</span>{' '}
                    <span class="cnt">{d.plain} Basic</span>
                </div>
            </div>
            {PILES.map(([name, title]) => {
                const cards: Card[] = sortPile(state[name])
                return (
                    <section key={name}>
                        <h2>
                            {title} · {state[name].length}
                        </h2>
                        <Surface level="box" class="mini">
                            {cards.length === 0 ? <span class="rules">Empty.</span> : null}
                            {cards.map((c) => (
                                <div key={c.id} class="slot">
                                    <skin.Card view={buildCardView(c, 'pile', 0, state)} />
                                </div>
                            ))}
                        </Surface>
                    </section>
                )
            })}
        </Modal>
    )
}

const LABEL: Record<string, string> = {
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    off: 'Off',
    fast: 'Fast',
    normal: 'Normal',
    slow: 'Extra slow',
}

export function SettingsDialog({
    settings,
    onChange,
    results,
    onPasteResults,
    onClose,
}: {
    settings: Settings
    onChange: (s: Settings) => void
    /** The results as text, to copy to another device. */
    results: () => string
    onPasteResults: () => void
    onClose: () => void
}) {
    return (
        <Modal title="Settings" onClose={onClose}>
            <div class="col">
                <label>
                    Theme{' '}
                    <Select
                        name="theme"
                        value={settings.theme}
                        onChange={(e) => onChange({ ...settings, theme: e.currentTarget.value as Settings['theme'] })}
                    >
                        {THEMES.map((t) => (
                            <option key={t} value={t}>
                                {LABEL[t]}
                            </option>
                        ))}
                    </Select>
                </label>
                <label title="Always off when your system asks for reduced motion.">
                    Animations{' '}
                    <Select
                        name="animations"
                        value={settings.anim}
                        onChange={(e) => onChange({ ...settings, anim: e.currentTarget.value as Settings['anim'] })}
                    >
                        {ANIM_SPEEDS.map((t) => (
                            <option key={t} value={t}>
                                {LABEL[t]}
                            </option>
                        ))}
                    </Select>
                </label>
                <label>
                    Card style{' '}
                    <Select name="cardStyle" value={settings.skin} onChange={(e) => onChange({ ...settings, skin: e.currentTarget.value })}>
                        {SKINS.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </Select>
                </label>
                <label>
                    Full screen <FullscreenButton />
                </label>
                <p class="rules">
                    Challenge results{' '}
                    <CopyButton label="Copy results" text={results} title="Copies your results to paste on another device." />{' '}
                    <Button variant="secondary" size="small" onClick={onPasteResults} title="Merges results copied from another device.">
                        Paste results…
                    </Button>
                </p>
            </div>
        </Modal>
    )
}
