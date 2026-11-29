import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'
import { GOALS } from '../../core'
import type { ModeConfig } from '../../core'
import { Button } from './components/Button'
import { Dot } from './components/Dot'
import { Radio } from './components/Radio'
import { Surface } from './components/Surface'
import { levelClass, resultOf, selectedGoal } from './challenges'
import type { Challenge, ChallengeView, Result, Results } from './challenges'
import { Glyph } from './Glyph'
import { Rich } from './Rich'
import { ResultNote } from './ResultNote'
import { goalLine } from './text'

/** The row counts as stopped when it has not scrolled for this long. */
const SCROLL_STOP_MS = 120

/** A mouse press that moves less than this is still a click. */
const CLICK_SLOP_PX = 5

/** A player who asks for less motion gets a jump instead of a glide. */
const scrollBehavior = (): ScrollBehavior => (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

/** One star per goal, filled when won. */
function Stars({ challenge, results }: { challenge: Challenge; results: Results }) {
    if (!challenge.tracked) return <div class="stars" />
    const won = GOALS.map((_, goal) => resultOf(results, challenge.id, goal).won)
    const count = won.filter(Boolean).length
    return (
        <div class="stars" role="img" aria-label={`${count} of ${GOALS.length} goals done`}>
            {won.map((on, i) => (
                <Glyph key={i} name={on ? 'star' : 'star-outline'} />
            ))}
        </div>
    )
}

/**
 * The cards: a scroll-snapping row, so touch and the wheel are the browser's own. A mouse drag moves the row and lets the
 * browser snap it on release. `index` is the card in the middle once the row stops, and a change of `index` from outside
 * scrolls to it. Reporting only when the row stops keeps a jump over several cards from flickering through the ones in between.
 */
function Cards({
    challenges,
    results,
    index,
    onIndex,
}: {
    challenges: Challenge[]
    results: Results
    index: number
    onIndex: (i: number) => void
}) {
    const ref = useRef<HTMLDivElement>(null)
    const stopTimer = useRef(0)
    const drag = useRef<{ startX: number; startScroll: number } | null>(null)
    const dragged = useRef(false)

    const stepOf = (el: HTMLDivElement): number => {
        const first = el.children[0] as HTMLElement | undefined
        const second = el.children[1] as HTMLElement | undefined
        return (first && second ? second.offsetLeft - first.offsetLeft : el.clientWidth) || 1
    }
    const clampIndex = (i: number) => Math.max(0, Math.min(challenges.length - 1, i))
    const nearest = (el: HTMLDivElement) => clampIndex(Math.round(el.scrollLeft / stepOf(el)))

    // The first position is set at once, so a screen that is shown again opens on the card it was left on.
    useLayoutEffect(() => {
        const el = ref.current
        if (el) el.scrollLeft = index * stepOf(el)
    }, [])

    useEffect(() => {
        const el = ref.current
        if (el && nearest(el) !== index) el.scrollTo?.({ left: index * stepOf(el), behavior: scrollBehavior() })
    }, [index])

    useEffect(() => () => clearTimeout(stopTimer.current), [])

    const onDown = (e: PointerEvent) => {
        const el = ref.current
        dragged.current = false
        if (!el || e.pointerType !== 'mouse' || e.button !== 0) return
        el.setPointerCapture(e.pointerId)
        el.style.scrollSnapType = 'none'
        drag.current = { startX: e.clientX, startScroll: el.scrollLeft }
    }
    const onMove = (e: PointerEvent) => {
        const el = ref.current
        const d = drag.current
        if (!el || !d) return
        if (Math.abs(e.clientX - d.startX) > CLICK_SLOP_PX) dragged.current = true
        el.scrollLeft = d.startScroll - (e.clientX - d.startX)
    }
    // A click on a card that is not in the middle brings it there. A drag that ends over a card is not a click on it.
    // The slide is found by position, because a captured mouse sends the click to the row and not to the card under it.
    const onClick = (e: MouseEvent) => {
        const el = ref.current
        if (!el || dragged.current) return
        const hit = [...el.children].findIndex((slide) => {
            const box = slide.getBoundingClientRect()
            return e.clientX >= box.left && e.clientX <= box.right
        })
        if (hit >= 0 && hit !== index) onIndex(hit)
    }
    const onUp = () => {
        const el = ref.current
        if (!el || !drag.current) return
        drag.current = null
        // Snapping back on makes the browser settle on the nearest card. The scroll is the fallback for one that does not.
        el.style.scrollSnapType = ''
        el.scrollTo?.({ left: nearest(el) * stepOf(el), behavior: scrollBehavior() })
    }

    const onScroll = () => {
        clearTimeout(stopTimer.current)
        stopTimer.current = window.setTimeout(() => {
            const el = ref.current
            if (el && nearest(el) !== index) onIndex(nearest(el))
        }, SCROLL_STOP_MS)
    }

    return (
        <div
            ref={ref}
            class="cards-scroll"
            onScroll={onScroll}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onClick={onClick}
        >
            {challenges.map((c) => (
                <Surface
                    class="slide"
                    key={c.id}
                    tint={{ color: 'var(--accent)', percent: 16 }}
                    aria-label={c.name}
                    data-a={c.shapes[0]}
                    data-b={c.shapes[1]}
                    style={{ '--accent': c.accent }}
                >
                    <div class="slide-icon">
                        <Glyph name={c.icon} />
                    </div>
                    <div class="slide-name">{c.name}</div>
                    <p class="slide-blurb">
                        <Rich text={c.blurb} />
                    </p>
                    <Stars challenge={c} results={results} />
                </Surface>
            ))}
        </div>
    )
}

/** Round miniature icons, one per challenge, that shrink to fit when there are many. Tapping one scrolls the cards to it. */
function IconDots({ challenges, index, onJump }: { challenges: Challenge[]; index: number; onJump: (i: number) => void }) {
    return (
        <nav class="dots" aria-label="Challenges">
            {challenges.map((c, i) => (
                <Dot key={c.id} icon={c.icon} label={c.name} selected={i === index} onClick={() => onJump(i)} />
            ))}
        </nav>
    )
}

function GoalRow({
    goal,
    label,
    detail,
    result,
    selected,
    onSelect,
}: {
    /** The goal's index, which sets the tint. */
    goal: number
    label: string
    detail: string
    result: Result | null
    selected: boolean
    onSelect: () => void
}) {
    return (
        <Button
            variant="row"
            tier={levelClass(goal)}
            class={`goalrow${result?.won ? ' won' : ''}`}
            role="radio"
            selected={selected}
            onClick={onSelect}
        >
            <Radio checked={selected} />
            <span class="goalrow-text">
                <span class="goalrow-label">{label}</span>
                <span class="goalrow-detail">
                    <Rich text={detail} />
                </span>
            </span>
            {result ? (
                <span class="goalrow-result">
                    <ResultNote result={result} />
                </span>
            ) : null}
        </Button>
    )
}

/** The goals of one challenge, in a list that scrolls, so any number of goals fits. */
function GoalList({
    challenge,
    results,
    selected,
    onSelect,
    onEdit,
}: {
    challenge: Challenge
    results: Results
    selected: number
    onSelect: (goal: number) => void
    onEdit: () => void
}) {
    return (
        <div class="goals" role="radiogroup" aria-label="Goal">
            {GOALS.map((goal, index) => (
                <GoalRow
                    key={goal.key}
                    goal={index}
                    label={goal.name}
                    detail={goalLine(goal)}
                    result={challenge.tracked ? resultOf(results, challenge.id, index) : null}
                    selected={selected === index}
                    onSelect={() => onSelect(index)}
                />
            ))}
            {challenge.tracked ? null : (
                <Button variant="row" tier="plain" class="goalrow edit" onClick={onEdit}>
                    <span class="goalrow-text">
                        <span class="goalrow-label">Generator</span>
                        <span class="goalrow-detail">{challenge.mode(0).description}</span>
                    </span>
                    <span class="goalrow-result">
                        Edit
                        <Glyph name="chevron" />
                    </span>
                </Button>
            )}
        </div>
    )
}

export interface ChallengeScreenProps {
    challenges: Challenge[]
    results: Results
    /** A run is in progress, and starting a challenge replaces it. */
    replaces: boolean
    onStart: (config: ModeConfig) => void
    /** Opens the generator editor with the custom settings. */
    onEdit: () => void
    onBack: () => void
    /** Where the player was: the card in the middle and the goal picked on each card. Kept by the caller, so leaving and coming back finds the same place. */
    view: ChallengeView
    onView: (view: ChallengeView) => void
}

/** The challenge picker: cards to scroll through, the goals of the current card, and Start pinned at the bottom. */
export function ChallengeScreen({ challenges, results, replaces, onStart, onEdit, onBack, view, onView }: ChallengeScreenProps) {
    const current = challenges[view.index]!
    const selected = selectedGoal(view, results, current.id)
    return (
        <main class="challenges" style={{ '--accent': current.accent }}>
            <header>
                <Button variant="secondary" onClick={onBack}>
                    <Glyph name="back" />
                    Back
                </Button>
                <h1>Challenges</h1>
            </header>
            <Cards challenges={challenges} results={results} index={view.index} onIndex={(index) => onView({ ...view, index })} />
            <IconDots challenges={challenges} index={view.index} onJump={(index) => onView({ ...view, index })} />
            <GoalList
                challenge={current}
                results={results}
                selected={selected}
                onSelect={(goal) => onView({ ...view, picked: { ...view.picked, [current.id]: goal } })}
                onEdit={onEdit}
            />
            <Button class="start" onClick={() => onStart(current.mode(selected))}>
                Start {current.name} · {GOALS[selected]!.name}
            </Button>
            {replaces ? <p class="replaces">Starting replaces the run in progress.</p> : null}
        </main>
    )
}
