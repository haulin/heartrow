import type { ComponentChildren, GenericEventHandler, RefObject, TargetedEvent } from 'preact'

type Handler<E extends HTMLElement> = GenericEventHandler<E> | undefined

export interface FieldProps {
    type?: 'search' | 'number'
    name: string
    value: string | number
    min?: number | undefined
    max?: number | undefined
    placeholder?: string | undefined
    'aria-label'?: string | undefined
    disabled?: boolean | undefined
    onInput?: Handler<HTMLInputElement>
    onChange?: Handler<HTMLInputElement>
    /** Layout hooks only (width, padding). */
    class?: string | undefined
}

/** A one-line text field: a fill step and no border. Its look is in `Field.css`. */
export function Field({ class: hooks, type = 'search', ...rest }: FieldProps) {
    // The props are the typed contract above; the cast only lets them pass through to the element, whose own typing is a union per input type.
    const attributes: object = { ...rest, type, class: hooks ? `field ${hooks}` : 'field' }
    return <input {...attributes} />
}

export interface TextAreaProps {
    name: string
    value: string
    rows: number
    readOnly?: boolean | undefined
    placeholder?: string | undefined
    'aria-label': string
    fieldRef?: RefObject<HTMLTextAreaElement | null> | undefined
    onInput?: Handler<HTMLTextAreaElement>
    onFocus?: Handler<HTMLTextAreaElement>
    class?: string | undefined
}

/** A multi-line field with the same look as `Field`. */
export function TextArea({ class: hooks, fieldRef, ...rest }: TextAreaProps) {
    const attributes: object = { ...rest, class: hooks ? `field ${hooks}` : 'field' }
    return <textarea {...attributes} ref={fieldRef ?? null} />
}

export interface SelectProps {
    name: string
    value: string | number
    onChange: (event: TargetedEvent<HTMLSelectElement, Event>) => void
    children: ComponentChildren
}

/** A drop-down with the same look as `Field`. The open list is the browser's own, in the panel colours. */
export function Select({ name, value, onChange, children }: SelectProps) {
    return (
        <select class="field" name={name} value={value} onChange={onChange}>
            {children}
        </select>
    )
}
