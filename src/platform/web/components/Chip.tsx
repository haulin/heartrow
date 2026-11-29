import type { ComponentChildren } from 'preact'

export interface ChipProps {
    selected: boolean
    onClick: () => void
    children: ComponentChildren
}

/** A filter that is on or off, with the chosen fill when on. A link to an entry is a `Button`, not a chip. Its look is in `Chip.css`. */
export function Chip({ selected, onClick, children }: ChipProps) {
    return (
        <button type="button" class="tag chip" aria-pressed={selected} onClick={onClick}>
            {children}
        </button>
    )
}

/** A label in a column of its own, with the chips flowing to the right of it, so a second row of chips never wraps under the label. */
export function ChipRow({ label, children }: { label: string; children: ComponentChildren }) {
    return (
        <div class="chip-row" role="group" aria-label={label}>
            <span class="chips-name">{label}</span>
            <div class="chips">{children}</div>
        </div>
    )
}

/** A short tag on a row or a title: the same look as a chip (`.tag` in `Chip.css`), so changing one changes both. */
export function Pill({ children }: { children: ComponentChildren }) {
    return <span class="tag pill">{children}</span>
}
