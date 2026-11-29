import type { ComponentChildren } from 'preact'

export interface TabsProps<Id extends string> {
    tabs: { id: Id; label: ComponentChildren }[]
    selected: Id
    onSelect: (id: Id) => void
    /** Layout hooks only (a grid area, a margin). */
    class?: string | undefined
}

/** A row of segmented tabs in an inset trough. The selected one is the chosen fill with a bold label. Its look is in `Tabs.css`. */
export function Tabs<Id extends string>({ tabs, selected, onSelect, class: hooks }: TabsProps<Id>) {
    return (
        <div class={hooks ? `tabs ${hooks}` : 'tabs'} role="tablist">
            {tabs.map((tab) => (
                <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={tab.id === selected}
                    class={tab.id === selected ? 'on' : ''}
                    onClick={() => onSelect(tab.id)}
                >
                    {tab.label}
                </button>
            ))}
        </div>
    )
}
