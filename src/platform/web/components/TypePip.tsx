import type { Colour } from '../../../core'
import { Glyph } from '../Glyph'

const TYPE_GLYPH: Record<Colour, string> = { ember: 'flame', moss: 'leaf', tide: 'wave' }

export interface TypePipProps {
    type: Colour
    played: boolean
}

/** "Moss played" or "Moss not played": the pip's accessible label, and the parts of the stat box's tooltip. */
export function typeStatus(type: Colour, played: boolean): string {
    return `${type[0]!.toUpperCase()}${type.slice(1)} ${played ? 'played' : 'not played'}`
}

/** One of the three card types in the "types played" box: an outline with the type's symbol, solid once the type is played. Its look is in `TypePip.css`. */
export function TypePip({ type, played }: TypePipProps) {
    return (
        <span
            class={played ? 'type-pip on' : 'type-pip'}
            style={{ '--c': `var(--${type})` }}
            role="img"
            aria-label={typeStatus(type, played)}
        >
            <Glyph name={TYPE_GLYPH[type]} />
        </span>
    )
}
