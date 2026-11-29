import { Button } from './components/Button'
import { Glyph } from './Glyph'

/** The one-line pitch. The page's description and preview tags in `index.html` carry the same sentence; a test keeps them equal. */
export const GAME_DESCRIPTION =
    'A roguelike deckbuilder: recruit from a river of cards, defeat enemies and collect hearts before the turns run out.'

export interface HomeProps {
    canResume: boolean
    onResume: () => void
    onStandard: () => void
    onChallenges: () => void
    onCompendium: () => void
    onSettings: () => void
    onAbout: () => void
}

/** The home screen. Standard (with Long Run) is the plain way to start; Challenges has the generator presets and Custom. */
export function Home({ canResume, onResume, onStandard, onChallenges, onCompendium, onSettings, onAbout }: HomeProps) {
    return (
        <main class="home">
            <h1 aria-label="Heartrow">
                <span>Heart</span>
                <span class="row-part">row</span>
            </h1>
            <div class="home-row" aria-hidden="true">
                <i class="dim" />
                <i class="ember" />
                <i class="moss" />
                <i class="tide" />
                <i class="foe" />
            </div>
            <p class="rules">{GAME_DESCRIPTION}</p>
            <nav class="menu" aria-label="Main menu">
                {canResume ? (
                    <Button variant="menuPrimary" accent="var(--heart)" class="lead" onClick={onResume}>
                        <Glyph name="chevron" />
                        Resume game
                    </Button>
                ) : null}
                <Button variant={canResume ? 'menu' : 'menuPrimary'} accent="var(--heart)" class="lead" onClick={onStandard}>
                    <Glyph name="play" />
                    Standard
                </Button>
                <Button variant="menu" accent="var(--ember)" onClick={onChallenges}>
                    <Glyph name="trophy" />
                    Challenges
                </Button>
                <Button variant="menu" accent="var(--moss)" onClick={onCompendium}>
                    <Glyph name="book" />
                    Compendium
                </Button>
                <Button variant="menu" accent="var(--tide)" onClick={onSettings}>
                    <Glyph name="sliders" />
                    Settings
                </Button>
                <Button variant="menu" accent="var(--foe)" onClick={onAbout}>
                    <Glyph name="info" />
                    About
                </Button>
            </nav>
        </main>
    )
}
