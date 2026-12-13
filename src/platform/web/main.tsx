import '@fontsource-variable/bricolage-grotesque/index.css'
import './styles.css'
import { render } from 'preact'
import * as core from '../../core'
import type { Move } from '../../core'
import { App } from './App'
import { watchAttention } from './attention'
import { ErrorBoundary } from './ErrorBoundary'
import { installFatalErrorDialog } from './fatalErrors'
import { createLocalStorage, createTabStorage } from './localStorageStore'
import { shareQuery } from './mode'
import { openStore, runOf } from './resume'
import { applyTheme, loadSettings } from './settings'
import { SKIN_IDS } from './skins'

installFatalErrorDialog()
watchAttention(document, window)

const storage = createLocalStorage()
applyTheme(document.documentElement, loadSettings(storage, SKIN_IDS).theme)

const { store, screen, started } = openStore(storage, window.location.search, __APP_VERSION__, undefined, createTabStorage())
// A game address always names its seed, so a reload (or a tab the browser dropped) finds the same run.
if (screen === 'game') window.history.replaceState(null, '', shareQuery(store.getState().config, store.getState().seed))

if (import.meta.env.DEV) {
    Object.assign(window, {
        heartrow: {
            getState: store.getState,
            dispatch: (move: Move) => store.dispatch(move).events,
            newGame: (goalKey: string, newSeed: number) => store.newGame(core.standardRun(core.goalIndexOfKey(goalKey) ?? 0), newSeed),
            legalMoves: () => core.legalMoves(store.getState()),
            /** The saved-run record: the address and the accepted moves. Replaying it rebuilds this run. */
            run: () => runOf(store, __APP_VERSION__),
            core,
        },
    })
}

const FONT_WAIT_MS = 1500

/** The font is a file of its own. The page is drawn at once, with its backdrop, and the screen content stays hidden (see `fonts-loading` in styles.css) until the font is ready, so it never shows in a fallback font and never jumps. A slow or failed load hides the content for no longer than FONT_WAIT_MS. */
function fontReady(): Promise<unknown> {
    const load = document.fonts?.load('800 1em "Bricolage Grotesque Variable"', 'Heartrow') ?? Promise.resolve()
    const giveUp = new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS))
    return Promise.race([load, giveUp]).catch(() => undefined)
}

const root = document.getElementById('app')
if (root && import.meta.env.DEV && window.location.hash === '#styleguide') {
    // Dev only: a page that shows every component, for looking at the look in one place.
    void import('./Styleguide').then(({ Styleguide }) => render(<Styleguide />, root))
} else if (root) {
    render(
        <ErrorBoundary>
            <App store={store} storage={storage} initial={screen} started={started} />
        </ErrorBoundary>,
        root,
    )
    void fontReady().then(() => document.documentElement.classList.remove('fonts-loading'))
}
