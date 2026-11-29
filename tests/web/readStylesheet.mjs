// Vitest blanks a CSS file imported with ?raw, so the guard test reads the stylesheet from disk here.
import { readFileSync } from 'node:fs'

export function readStylesheet() {
    return readFileSync(new URL('../../src/platform/web/styles.css', import.meta.url), 'utf8')
}
