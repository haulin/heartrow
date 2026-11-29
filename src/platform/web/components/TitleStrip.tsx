import type { ComponentChildren } from 'preact'

export interface TitleStripProps {
    /** A fieldset title must be a legend and a dialog or game head a header. */
    as?: 'header' | 'legend'
    /** Layout hooks only (width, margin, position); the look is owned here. */
    class?: string
    children: ComponentChildren
}

/** The strip across the top of a container: one fill, padding and weight for the dialog head, the fieldset title and the game header. */
export function TitleStrip({ as = 'header', class: layout, children }: TitleStripProps) {
    const Tag = as as 'header'
    return <Tag class={layout ? `title-strip ${layout}` : 'title-strip'}>{children}</Tag>
}
