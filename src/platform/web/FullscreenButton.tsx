import { useEffect, useState } from 'preact/hooks'
import { Button } from './components/Button'

/** A browser without the Fullscreen API (an iPhone, for one) reports it as not enabled, and the button says so. */
const supportsFullscreen = (): boolean => document.fullscreenEnabled === true

/** Takes the whole page full screen and back. The label follows the browser's own state, so a swipe out of full screen updates it. */
export function FullscreenButton() {
    const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement))
    useEffect(() => {
        const follow = () => setIsFullscreen(Boolean(document.fullscreenElement))
        document.addEventListener('fullscreenchange', follow)
        return () => document.removeEventListener('fullscreenchange', follow)
    }, [])

    const supported = supportsFullscreen()
    const toggle = () => {
        const outcome = isFullscreen ? document.exitFullscreen() : document.documentElement.requestFullscreen()
        // A refused request (the browser can say no) leaves the state as it was.
        outcome.catch(() => undefined)
    }
    return (
        <Button
            variant="secondary"
            disabled={!supported}
            onClick={toggle}
            title={supported ? 'Hides the browser bars while you play.' : 'This browser cannot show a page full screen.'}
        >
            {isFullscreen ? 'Exit full screen' : 'Enter full screen'}
        </Button>
    )
}
