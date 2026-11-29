export interface CheckboxProps {
    name: string
    value: string
    checked: boolean
    disabled?: boolean | undefined
    onChange: () => void
}

/** The one checkbox: a square with a fill and no border, and a tick in the chosen fill when set. Its look is in `Choice.css`, shared with `Radio`. */
export function Checkbox({ name, value, checked, disabled, onChange }: CheckboxProps) {
    return <input type="checkbox" class="choice" name={name} value={value} checked={checked} disabled={disabled} onChange={onChange} />
}
