import { describe, expect, test } from 'vite-plus/test'

import { readStylesheet } from './readStylesheet.mjs'

/**
 * The look of a thing (border, shadow, fill, colour literal) lives in a component's own CSS file. `styles.css` is for layout and for the
 * rules below. Each entry names a selector that may still carry a look, and why. Add to this list only with a reason.
 */
const ALLOWED_SELECTORS: Record<string, string> = {
    ':root': 'token block',
    ":root[data-theme='dark']": 'token block',
    ":root:not([data-theme='light']):not([data-theme='dark']), :root[data-theme='system']": 'token block',
    body: 'page colour',
    '.bd-piece': 'backdrop art',
    '.river-head .chevrons': 'backdrop art',
    '.home-row i': 'home row accent art',
    '.slide::before, .slide::after': 'challenge card art',
    '.row[data-edge]::before': 'card row marker',
    ".row[data-edge='enemy']::before": 'card row marker',
    '.row .gate-lock': 'icon image',
    '.glyph': 'icon mask',
    '.ico': 'icon image',
    '.ico::selection': 'icon image',
    '.ico.g': 'icon image',
    '.ico.p': 'icon image',
    '.ico.h': 'icon image',
    '.ico.r': 'icon image',
    '.rb': 'badge on a stat',
    '.stat:is(.h, .g, .p)::after': 'slanted bars on the solid stat boxes (an experiment, like the home menu)',
    '.bar-track': 'chart bar',
    '.bar-fill': 'chart bar',
    '.msg.warn': 'moving stripes on the exile prompt',
    to: 'keyframe of the stripes',
    '.err-details': 'error screen',
    '.cmp-box:is(.moss, .ember, .tide, .foe)::after': 'corner art',
    '.cmp-box .fact': 'a fact inside a box has no well of its own',
    '.cmp-leans .moss': 'compendium lean tag',
    '.cmp-leans .ember': 'compendium lean tag',
    '.cmp-leans .tide': 'compendium lean tag',
    '.cmp-table': 'table layout',
    '.sr-only': 'visually hidden text',
    'button.crumb': 'link-like button, no fill',
    'button.link': 'link-like button, no fill',
    'button.cmp-row': 'compendium row button, not yet a component',
    'button.step': 'stepper button, not yet a component',
    ':is(button:not(.card), select, textarea, input, .dot, .msg)': 'interaction veil',
    ':is(button:not(.card), select, textarea, input, .dot, .msg):hover:not(:disabled)': 'interaction veil',
    ':is(button:not(.card), select, textarea, input, .dot, .msg):active:not(:disabled)': 'interaction veil',
    ':focus-visible': 'focus ring',
}

const LOOK_PROPERTY = /^(border(?!-radius|-collapse)|box-shadow|background|outline)/
const COLOUR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\(/

interface Rule {
    selector: string
    declarations: string[]
}

function readRules(): Rule[] {
    const css = readStylesheet()
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/@import[^;]*;/g, '')
    const rules: Rule[] = []
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const selector = (match[1] ?? '').trim().replace(/\s+/g, ' ')
        const declarations = (match[2] ?? '')
            .split(';')
            .map((declaration) => declaration.trim())
            .filter(Boolean)
        rules.push({ selector, declarations })
    }
    return rules
}

function isAllowed(selector: string): boolean {
    return selector in ALLOWED_SELECTORS
}

describe('the look belongs to components', () => {
    test('the stylesheet is read', () => {
        expect(readRules().length).toBeGreaterThan(100)
    })

    test('styles.css gives no border, shadow, fill or colour literal outside the allowed selectors', () => {
        const offences = readRules()
            .filter((rule) => !isAllowed(rule.selector))
            .flatMap((rule) =>
                rule.declarations
                    .filter((declaration) => LOOK_PROPERTY.test(declaration) || COLOUR_LITERAL.test(declaration))
                    .map((declaration) => `${rule.selector} { ${declaration} }`),
            )
        expect(offences).toEqual([])
    })

    test('every allowed selector still exists, so the list does not keep dead entries', () => {
        const selectors = new Set(readRules().map((rule) => rule.selector))
        const dead = Object.keys(ALLOWED_SELECTORS).filter((selector) => !selectors.has(selector))
        expect(dead).toEqual([])
    })
})
