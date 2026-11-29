import type { ComponentChildren, RefObject } from 'preact'

export type SurfaceLevel = 'panel' | 'box' | 'raised'

export interface SurfaceTint {
    /** Any colour value, usually a custom property such as `var(--moss)`. */
    color: string
    /** How much of the colour is mixed into the panel colour. */
    percent: number
}

export interface SurfaceProps {
    /** The element to render. A dialog or a fieldset needs its own tag. */
    as?: 'div' | 'section' | 'fieldset' | 'dialog' | 'button' | 'p' | 'span'
    /** `panel` is the container colour, `box` a step toward the text colour (a well inside a panel), `raised` a larger step (a control). */
    level?: SurfaceLevel
    tint?: SurfaceTint | undefined
    /** The small corner radius, for a surface inside another surface. */
    small?: boolean
    /** Layout hooks only (width, padding, grid area); the look is owned here. */
    class?: string
    style?: Record<string, string | number | undefined>
    surfaceRef?: RefObject<HTMLElement | null>
    children?: ComponentChildren
    /** Anything else (id, title, role, data-*, aria-*, handlers) goes to the element as it is. */
    [attribute: string]: unknown
}

/** A raised container: one fill, one radius, no border. Its look is in `Surface.css`. */
export function Surface({ as = 'div', level = 'panel', tint, small, class: layout, style, surfaceRef, children, ...rest }: SurfaceProps) {
    const Tag = as as 'div'
    const classes = ['surface', `surface-${level}`, tint ? 'surface-tinted' : '', small ? 'surface-small' : '', layout ?? '']
        .filter(Boolean)
        .join(' ')
    const tintStyle = tint ? { '--tint': tint.color, '--tint-percent': `${tint.percent}%` } : {}
    const attributes: object = rest
    return (
        <Tag
            ref={(surfaceRef ?? null) as RefObject<HTMLDivElement> | null}
            class={classes}
            style={{ ...tintStyle, ...style }}
            {...attributes}
        >
            {children}
        </Tag>
    )
}
