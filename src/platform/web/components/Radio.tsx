/**
 * The mark of a row that works as a radio (the row itself carries `role="radio"`), so it is decoration.
 * It looks exactly like `Checkbox`: the look is in `Choice.css`.
 */
export function Radio({ checked }: { checked: boolean }) {
    return <span class={checked ? 'choice on' : 'choice'} aria-hidden="true" />
}
