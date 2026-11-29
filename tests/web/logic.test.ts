import { describe, expect, it } from 'vite-plus/test'
import { DEFAULT_CUSTOM, LONG_MODE, legalMoves, standardMode, standardRun } from '../../src/core'
import type { Card, GameState, Move } from '../../src/core'
import { departingIds } from '../../src/platform/web/anim'
import { customQuery } from '../../src/platform/web/custom'
import { parseStartParams, shareQuery } from '../../src/platform/web/mode'
import { startSession, stepSession, undoSession } from '../../src/platform/web/session'
import type { Session } from '../../src/platform/web/session'
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../../src/platform/web/settings'
import { GameStore } from '../../src/platform/web/store'
import { createJsonStorage, createMemoryStorage } from '../../src/platform/web/storage'
import {
    deckSummary,
    heartsBreakdown,
    heartsSummary,
    movesPerTurn,
    movesSummary,
    richParts,
    sortPile,
    spoken,
    statusMessage,
} from '../../src/platform/web/text'
import { cardArt } from '../../src/platform/web/view/art'
import { buildCardView } from '../../src/platform/web/view/cardView'

const card = (over: Partial<Card> = {}): Card => ({
    id: 900,
    type: 'moss',
    kind: 'recruit',
    cost: 3,
    gold: 2,
    power: 0,
    hearts: 0,
    fx: [],
    main: 'gold',
    ...over,
})

function withHand(hand: Card[], over: Partial<GameState> = {}): Session {
    const s = startSession(standardMode(0), 7)
    return { ...s, state: { ...s.state, hand, deck: [card({ id: 901 }), card({ id: 902 })], discard: [], ...over } }
}

describe('pile order', () => {
    it('lists basics first, then Ember, Moss, Tide and enemies, the strongest card first within a type', () => {
        const pile = [
            card({ id: 1, type: 'foe' }),
            card({ id: 2, type: 'tide' }),
            card({ id: 3, type: 'moss', gold: 1 }),
            card({ id: 4, type: 'moss', gold: 5 }),
            card({ id: 5, type: 'ember' }),
            card({ id: 6, type: 'plain' }),
        ]
        expect(sortPile(pile).map((c) => c.id)).toEqual([6, 5, 4, 3, 2, 1])
    })
})

describe('card view model', () => {
    const state = startSession(standardMode(0), 3).state

    it('shows discounted cost, affordability and edge flags in the row', () => {
        const s = {
            ...state,
            gold: 2,
            recruitDiscount: 1,
            row: [card({ cost: 3 }), card({ id: 2, kind: 'enemy', type: 'foe', cost: 4, hearts: 2, gold: 0 })],
        }
        const v = buildCardView(s.row[0]!, 'row', 0, s)
        expect(v.cost).toEqual({ text: '2 ●', currency: 'gold' })
        expect(v.affordable).toBe(true)
        expect(v.edge).toBeNull()
        const e = buildCardView(s.row[1]!, 'row', 1, s)
        expect(e.affordable).toBe(false)
        expect(e.edge).toBe('enemy')
        expect(e.label).toBe('Enemy Enemy card. power to defeat. +2 hearts')
    })

    it('splits gains, effect lines and the retain line', () => {
        const c = card({ gold: 1, hearts: 1, fx: ['draw'], fxParams: { drawCount: 2 }, retain: true, played: true })
        const v = buildCardView(c, 'hand', 0, state)
        expect(v.gains.map((g) => g.text)).toEqual(['+1 ●', '+1 ♥'])
        expect(v.effects).toEqual(['Draw 2'])
        expect(v.retain).toContain('Retain')
        expect(v.played).toBe(true)
        expect(v.label).toContain('Already played this turn.')
    })

    it('marks recruit river exile targets and blocks enemies and the edge card', () => {
        const s = { ...state, pendingExile: 1, row: [card(), card({ kind: 'enemy', type: 'foe' }), card()] }
        const target = buildCardView(s.row[0]!, 'row', 0, s)
        const enemy = buildCardView(s.row[1]!, 'row', 1, s)
        const edge = buildCardView(s.row[2]!, 'row', 2, s)
        expect([target.pendingExile, target.exileBlocked]).toEqual([true, false])
        expect([enemy.pendingExile, enemy.exileBlocked]).toEqual([false, true])
        expect([edge.pendingExile, edge.exileBlocked]).toEqual([false, true])
    })

    it('spoken() replaces symbols', () => {
        expect(spoken('Need 2 more ●. +1 ⚔ and +2 ♥')).toBe('Need 2 more gold. +1 power and +2 hearts')
        expect(richParts('a ● b').map((p) => p.sym)).toEqual([null, 'g', null])
    })
})

describe('card art', () => {
    it('is deterministic and varies with the card', () => {
        const a = cardArt(card())
        expect(cardArt(card())).toEqual(a)
        expect(a).toHaveLength(8)
        expect(cardArt(card({ cost: 4 }))).not.toEqual(a)
        expect(cardArt(card({ type: 'plain', kind: 'basic', cost: 0 }))).toHaveLength(7)
        expect(cardArt(card({ type: 'foe', kind: 'enemy' }))[0]!.tag).toBe('polygon')
    })
})

describe('undo', () => {
    const fx = (id: Card['fx'][number], extra: Partial<Card> = {}) => card({ id: 10, gold: 0, fx: [id], ...extra })
    const play = (s: Session, i = 0) => stepSession(s, { type: 'play', handIndex: i }).session

    it('restores state, log and message after a plain play', () => {
        const start = withHand([card({ id: 1 })])
        const after = play(start)
        expect(after.state.gold).toBe(2)
        expect(after.undo).toHaveLength(1)
        const back = undoSession(after)
        expect(back.state).toBe(start.state)
        expect(back.history).toEqual(start.history)
        expect(back.undo).toEqual([])
    })

    it.each([['draw'], ['flip'], ['cycle']] as const)('is allowed after %s and replays the same outcome', (id) => {
        const start = withHand([fx(id), card({ id: 2 })])
        const first = play(start)
        expect(first.undo).toHaveLength(1)
        expect(play(undoSession(first)).state).toEqual(first.state)
    })

    it('stacks several moves in a turn and undoes them one by one', () => {
        const start = withHand([card({ id: 1 }), card({ id: 2 })])
        const one = play(start, 0)
        const two = play(one, 1)
        expect(two.undo).toHaveLength(2)
        expect(undoSession(two).state).toBe(one.state)
        expect(undoSession(undoSession(two)).state).toBe(start.state)
    })

    it('undoes an exile effect step by step', () => {
        const played = play(withHand([fx('exile'), card({ id: 2 })]))
        expect(played.state.pendingExile).toBe(1)
        const exiled = stepSession(played, { type: 'exile', handIndex: 1 }).session
        expect(exiled.state.exile).toHaveLength(1)
        expect(undoSession(exiled).state.pendingExile).toBe(1)
        const skipped = stepSession(played, { type: 'skipExile' }).session
        expect(undoSession(undoSession(skipped)).state.hand[0]!.played).toBeFalsy()
    })

    it('is cleared by endTurn, allowed after flush, and untouched by a rejected move', () => {
        const played = play(withHand([card({ id: 1 })]))
        expect(stepSession(played, { type: 'endTurn' }).session.undo).toEqual([])
        expect(stepSession(played, { type: 'flush' }).session.undo).toHaveLength(2)
        const rejected = stepSession(played, { type: 'play', handIndex: 0 })
        expect(rejected.rejected).toBe(true)
        expect(rejected.session.undo).toBe(played.undo)
        expect(rejected.session.message).toBe('That card is already played this turn.')
        expect(rejected.session.history).toEqual(played.history)
    })

    it('restores RNG so the replayed game is identical', () => {
        const s = startSession(standardMode(0), 11)
        const first = stepSession(s, { type: 'flush' })
        const again = stepSession(undoSession(first.session), { type: 'flush' })
        expect(again.session.state).toEqual(first.session.state)
    })
})

describe('store and session', () => {
    it('records history lines with a turn prefix and queues event batches', () => {
        const store = new GameStore(standardMode(0), 5)
        const idx = store.getState().hand.findIndex((c) => c.fx.length === 0)
        store.dispatch({ type: 'play', handIndex: idx })
        store.dispatch({ type: 'endTurn' })
        expect(store.getSession().history[0]).toMatch(/^T1 · Played a /)
        expect(store.getSession().history.some((l) => l.startsWith('T2 · Turn 2.'))).toBe(true)
    })

    it('counts a card that is discarded and drawn straight back as leaving the hand', () => {
        // A ten-card deck: every second end turn reshuffles the cards just discarded, so some come back at once.
        const store = new GameStore(standardMode(0), 5)
        let comeBack = 0
        for (let turn = 0; turn < 8; turn++) {
            const frame = store.dispatch({ type: 'endTurn' })
            const expected = frame.before.state.hand.filter((c) => !(c.retain && !c.played)).map((c) => c.id)
            expect(departingIds(frame)).toEqual(expected)
            const after = new Set(frame.after.state.hand.map((c) => c.id))
            comeBack += expected.filter((id) => after.has(id)).length
        }
        expect(comeBack).toBeGreaterThan(0)
    })

    it('holds a resource number until released, and clears holds on a jump', () => {
        const store = new GameStore(standardMode(0), 5)
        store.hold('gold', 0)
        store.hold('gold', 7)
        expect(store.getHolds()).toEqual({ gold: 0 })
        let emitted = 0
        store.subscribe(() => emitted++)
        store.release('gold')
        expect(store.getHolds()).toEqual({})
        expect(emitted).toBe(1)
        store.hold('gold', 3)
        store.bump('gold', 1)
        store.bump('gold', 1)
        expect(store.getHolds()).toEqual({ gold: 5 })
        store.bump('hearts', 1)
        expect(store.getHolds()).toEqual({ gold: 5 })
        store.hold('power', 1)
        store.newGame(standardMode(0), 6)
        expect(store.getHolds()).toEqual({})
    })

    it('keeps shown behind latest until frames are committed, and flushes on undo and new game', () => {
        const store = new GameStore(standardMode(0), 5)
        const first = store.getShown()
        const idx = store.getState().hand.findIndex((c) => c.fx.length === 0)
        store.dispatch({ type: 'play', handIndex: idx })
        store.dispatch({ type: 'endTurn' })
        expect(store.pendingFrames()).toBe(2)
        expect(store.getShown()).toBe(first)
        expect(store.getState().turn).toBe(2)
        store.commit()
        expect(store.pendingFrames()).toBe(1)
        expect(store.getShown()).not.toBe(first)
        store.newGame(standardMode(0), 6)
        expect(store.pendingFrames()).toBe(0)
        expect(store.getShown()).toBe(store.getSession())
        store.dispatch({ type: 'play', handIndex: store.getState().hand.findIndex((c) => c.fx.length === 0) })
        store.commit()
        const epoch = store.getEpoch()
        store.undo()
        expect(store.pendingFrames()).toBe(0)
        expect(store.getEpoch()).toBeGreaterThan(epoch)
        expect(store.getShown()).toBe(store.getSession())
    })

    it('plays a whole Long Run through legal moves and finishes', () => {
        const store = new GameStore(LONG_MODE, 9)
        let guard = 0
        while (store.getState().status === 'playing' && guard++ < 5000) {
            const moves = legalMoves(store.getState())
            const pick: Move = moves.find((m) => m.type === 'skipExile') ?? moves.find((m) => m.type === 'play') ?? { type: 'endTurn' }
            store.dispatch(pick)
        }
        expect(store.getState().turn).toBe(42)
        expect(store.getState().status).toBe('lost')
        expect(statusMessage(store.getState())).toContain('Out of turns')
        expect(store.getSession().history.at(-1)).toContain('Out of turns')
        expect(store.getSession().history.at(-1)).toContain(`${store.getMoves().length} moves,`)
    })

    it('counts the moves of each turn, ending a turn with its endTurn move', () => {
        const play: Move = { type: 'play', handIndex: 0 }
        const end: Move = { type: 'endTurn' }
        expect(movesPerTurn([play, play, end, end, play])).toEqual([3, 1, 1])
        expect(movesPerTurn([])).toEqual([])
        expect(movesSummary([play, play, end, end, play])).toBe('5 moves, 1.7 per turn; the most in one turn: 3 (T1).')
    })

    it('names the sources of hearts, most first', () => {
        const state = startSession(standardMode(0), 1).state
        state.stats.heartsFrom = { plain: 6, vault: 9, reapG: 3, defeat: 4 }
        expect(heartsSummary(state)).toBe('Hearts from: Vault 9, Plain gains 6, Enemies 4, ReapG 3.')
        expect(heartsSummary(startSession(standardMode(0), 1).state)).toBe('')
    })

    it('explains every source of hearts, and links an effect to its compendium page', () => {
        const state = startSession(standardMode(0), 1).state
        state.stats.heartsFrom = { plain: 6, hoard: 9, defeat: 4 }
        const lines = heartsBreakdown(state)
        expect(lines.map((line) => line.effect)).toEqual(['hoard', null, null])
        for (const line of lines) expect(line.hint).not.toBe('')
    })

    it('summarises the deck', () => {
        const d = deckSummary(startSession(standardMode(0), 1).state)
        expect(d).toMatchObject({ total: 10, gold: 7, power: 3, plain: 10 })
    })

    it('counts an effect under the resource its card rolled', () => {
        const state = startSession(standardMode(0), 1).state
        state.discard.push(card({ fx: ['hoard'], fxParams: { currency: 'power', amount: 1, perCards: 4 } }))
        state.discard.push(card({ fx: ['draw'] }))
        expect(deckSummary(state)).toMatchObject({ fxPower: 1, fxGold: 0, fxOther: 1 })
    })
})

describe('mode and url params', () => {
    it('reads the goal of a link, and falls back to the first goal', () => {
        expect(parseStartParams('?seed=1&goal=long').config.goal).toBe(200)
        expect(parseStartParams('?seed=1&goal=3').config.goal).toBe(80)
        expect(parseStartParams('?seed=1').config.goal).toBe(48)
        expect(parseStartParams('?seed=1&goal=nonsense').config.goal).toBe(48)
        expect(parseStartParams('?seed=1&goal=9').config.goal).toBe(48)
    })
    it('parses seed and generator, and spells the generator out in the link of every run', () => {
        expect(parseStartParams('?seed=abc', () => 42).seed).toBe(42)
        expect(parseStartParams('?seed=5&mode=standard&goal=2').config.goal).toBe(64)
        const standard = `${customQuery({ ...DEFAULT_CUSTOM, goalLevel: 2 })}`
        expect(shareQuery(standardRun(2), 7)).toBe(`?screen=play&seed=7&mode=standard&${standard}&v=${__APP_VERSION__}`)
        expect(shareQuery(standardMode(2), 7)).toBe(shareQuery(standardRun(2), 7))
        expect(shareQuery(LONG_MODE, 123)).toContain(
            'screen=play&seed=123&mode=standard&goal=long&types=moss,ember,tide,foe&res=gold,power,hearts',
        )
        expect(parseStartParams(shareQuery(standardRun(1), 7))).toEqual({
            config: { ...standardRun(1), preset: 'standard', version: __APP_VERSION__ },
            seed: 7,
        })
        expect(parseStartParams(shareQuery(LONG_MODE, 123), () => 1)).toEqual({
            config: { ...standardRun(4), preset: 'standard', version: __APP_VERSION__ },
            seed: 123,
        })
    })
})

describe('storage and settings', () => {
    it('round-trips JSON and tolerates corrupt data', () => {
        const s = createMemoryStorage({ bad: '{nope' })
        expect(s.get('bad', 5)).toBe(5)
        s.set('k', { a: 1 })
        expect(s.get('k', null)).toEqual({ a: 1 })
        s.remove('k')
        expect(s.get('k', 'x')).toBe('x')
    })

    it('never throws when the backend is missing or throws', () => {
        const missing = createJsonStorage(() => null)
        missing.set('a', 1)
        expect(missing.get('a', 2)).toBe(2)
        const broken = createJsonStorage(() => {
            throw new Error('blocked')
        })
        broken.set('a', 1)
        broken.remove('a')
        expect(broken.get('a', 3)).toBe(3)
        const full = createJsonStorage(() => ({
            getItem: () => null,
            setItem: () => {
                throw new Error('quota')
            },
            removeItem: () => undefined,
        }))
        expect(() => full.set('a', 1)).not.toThrow()
    })

    it('validates stored settings', () => {
        const s = createMemoryStorage()
        expect(loadSettings(s)).toEqual(DEFAULT_SETTINGS)
        saveSettings(s, { theme: 'dark', anim: 'fast', skin: 'default' })
        expect(loadSettings(s)).toEqual({ theme: 'dark', anim: 'fast', skin: 'default' })
        s.set('settings', { theme: 'neon', anim: 3, skin: 'gone' })
        expect(loadSettings(s)).toEqual(DEFAULT_SETTINGS)
    })
})
