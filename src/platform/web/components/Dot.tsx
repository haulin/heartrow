import { Glyph } from '../Glyph'

export interface DotProps {
    /** The name of a file in `glyphs/`. */
    icon: string
    label: string
    selected: boolean
    onClick: () => void
}

/** A small square button with only an icon, one of a row that picks one item (the challenge cards). Its look is in `Dot.css`. */
export function Dot({ icon, label, selected, onClick }: DotProps) {
    return (
        <button
            type="button"
            class={selected ? 'dot on' : 'dot'}
            title={label}
            aria-label={label}
            aria-current={selected}
            onClick={onClick}
        >
            <Glyph name={icon} />
        </button>
    )
}
