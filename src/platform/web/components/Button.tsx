import type { JSX } from 'preact'

/**
 * Every plain control that is pressed comes from here, so its fill, shape, hover and selected look are written once, in `Button.css`.
 * `primary` is the one action of a screen, `secondary` is everything else, `menu` and `menuPrimary` are the home screen's big buttons with an
 * icon and two bars in the accent colour, `ghost` is a secondary button with no fill (the close button on a title strip), `mode` is a secondary button tinted with a mode's colour, and `row` is a wide tinted row.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'menu' | 'menuPrimary' | 'mode' | 'row'

/** How much a row is tinted with its accent: level 0 to 3 of a goal, and Long Run. `plain` is an untinted row with the secondary button fill. */
export type RowTier = 'l0' | 'l1' | 'l2' | 'l3' | 'long' | 'plain'

export interface ButtonProps extends Omit<JSX.IntrinsicElements['button'], 'class' | 'size' | 'type'> {
    variant?: ButtonVariant
    /** `small` is a tool button; `compact` is the link to another entry in a list of them (an effect in the compendium). */
    size?: 'small' | 'compact'
    /** A toggle or a choice that is on: the chosen fill. A radio role reports it as checked, anything else as pressed. */
    selected?: boolean
    /** The mode's colour, as any CSS colour. Menu, mode and row buttons draw their accent from it. */
    accent?: string
    tier?: RowTier
    /** Layout hooks only (width, margin, a grid area). A look is a variant, a prop or a custom property, never a screen rule. */
    class?: string
}

export function Button({ variant = 'primary', size, selected, accent, tier, class: hooks, style, role, children, ...rest }: ButtonProps) {
    const classes = ['btn', `btn-${variant}`, size && `btn-${size}`, tier, selected && 'on', hooks].filter(Boolean).join(' ')
    const own = accent ? { '--accent': accent } : undefined
    const checked = selected === undefined ? {} : role === 'radio' ? { 'aria-checked': selected } : { 'aria-pressed': selected }
    return (
        <button type="button" class={classes} role={role} style={own ? { ...(style as object), ...own } : style} {...checked} {...rest}>
            {children}
        </button>
    )
}
