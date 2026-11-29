import { useEffect, useState } from 'preact/hooks'
import {
    CUSTOM_EFFECTS,
    CUSTOM_KEYWORDS,
    CUSTOM_PRESETS,
    CUSTOM_RESOURCES,
    CUSTOM_TYPES,
    DEFAULT_CUSTOM,
    EFFECTS,
    EFFECT_FAMILIES,
    GOALS,
    customSummary,
    effectiveEffects,
    effectiveTypes,
    generatorOf,
    unmetNeeds,
} from '../../core'
import type { CustomGenerator, EffectId, GeneratorResource, Keyword } from '../../core'
import { Button } from './components/Button'
import { Field, Select } from './components/Field'
import { Checkbox } from './components/Checkbox'
import { Surface } from './components/Surface'
import { TitleStrip } from './components/TitleStrip'
import { presetIdOf } from './challenges'
import { Glyph } from './Glyph'
import { MAX_STARTER, NEED_NAMES, RESOURCE_NAMES, TYPE_NAMES, effectName } from './custom'
import { COLOUR_ORDER, RESOURCE_ORDER } from './displayOrder'
import { effectTooltip, goalLine } from './text'

const KEYWORD_NAMES: Record<Keyword, string> = { retain: 'Retain' }

const toggle = <T,>(list: readonly T[], all: readonly T[], item: T): T[] => {
    const next = list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
    return all.filter((x) => next.includes(x))
}

/**
 * The custom generator editor, a screen of its own. Every change is reported through `onChange`, so the address always holds the
 * settings (a reload or a copied address gives the same editor). `onBack` leaves without starting a run.
 */
export function GeneratorScreen({
    initial,
    onChange,
    onStart,
    onBack,
}: {
    initial: CustomGenerator
    onChange: (def: CustomGenerator) => void
    onStart: (def: CustomGenerator) => void
    onBack: () => void
}) {
    const [def, setDef] = useState<CustomGenerator>(initial)
    useEffect(() => onChange(def), [def])
    // Settings that equal a preset show that preset, however they got there, and any other settings show Custom.
    const presetId = presetIdOf(def) ?? ''
    const change = (over: Partial<CustomGenerator>) => setDef((d) => ({ ...d, ...over }))
    const generator = generatorOf(def)
    const hasGold = def.resources.includes('gold')
    const hasPower = def.resources.includes('power')
    const enemiesPossible = hasPower && def.resources.includes('hearts')
    const ready = effectiveTypes(def).length > 0

    const toggleResource = (resource: GeneratorResource) => {
        const resources = toggle(def.resources, CUSTOM_RESOURCES, resource)
        if (resource === 'hearts') return change({ resources })
        // Basic cards that give a switched-off resource would be dead weight, so move them to the other one, and back again.
        const total = def.starterGold + def.starterPower
        const on = resources.includes(resource)
        if (!on && resource === 'gold')
            change({ resources, starterGold: 0, starterPower: resources.includes('power') ? total : def.starterPower })
        else if (!on) change({ resources, starterGold: resources.includes('gold') ? total : def.starterGold, starterPower: 0 })
        else if (resources.includes('gold') && resources.includes('power')) {
            change({ resources, starterGold: DEFAULT_CUSTOM.starterGold, starterPower: DEFAULT_CUSTOM.starterPower })
        } else change({ resources })
    }

    const loadPreset = (id: string) => {
        const picked = CUSTOM_PRESETS.find((p) => p.id === id)
        if (picked) setDef({ ...picked.generator, goalLevel: def.goalLevel })
    }

    const starterInput = (key: 'starterGold' | 'starterPower', label: string, disabled: boolean) => (
        <label class={`pick wide${disabled ? ' off' : ''}`} title={disabled ? 'The resource is switched off.' : undefined}>
            {label}{' '}
            <Field
                type="number"
                name={key}
                min={0}
                max={MAX_STARTER}
                value={def[key]}
                disabled={disabled}
                onChange={(e) => change({ [key]: Math.max(0, Math.min(MAX_STARTER, Math.floor(Number(e.currentTarget.value)) || 0)) })}
            />
        </label>
    )

    return (
        <main class="gen">
            <header>
                <Button variant="secondary" onClick={onBack}>
                    <Glyph name="back" />
                    Back
                </Button>
            </header>
            <h1>Custom generator</h1>
            <p class="rules">
                Choose what the generator may make. The settings go into the link, so you can open several tabs or share one.
            </p>
            <div class="col">
                <label>
                    Preset{' '}
                    <Select name="preset" value={presetId} onChange={(e) => loadPreset(e.currentTarget.value)}>
                        <option value="">Custom</option>
                        {CUSTOM_PRESETS.map((p) => (
                            <option key={p.id} value={p.id}>
                                {p.name}
                            </option>
                        ))}
                    </Select>
                </label>
                <p class="rules">{customSummary(def)}</p>
                <label>
                    Goal{' '}
                    <Select name="goalLevel" value={def.goalLevel} onChange={(e) => change({ goalLevel: Number(e.currentTarget.value) })}>
                        {GOALS.map((goal, level) => (
                            <option key={goal.key} value={level}>
                                {goal.name}: {goalLine(goal)}
                            </option>
                        ))}
                    </Select>
                </label>
            </div>

            <Surface as="fieldset" class="picks">
                <TitleStrip as="legend">Card types</TitleStrip>
                {[...COLOUR_ORDER, 'foe' as const].map((type) => {
                    const off = type === 'foe' && !enemiesPossible
                    return (
                        <label
                            key={type}
                            class={`pick ${type}`}
                            title={off ? 'Enemies need power to defeat and hearts to pay out.' : undefined}
                        >
                            <Checkbox
                                name="type"
                                value={type}
                                checked={def.types.includes(type)}
                                disabled={off}
                                onChange={() => change({ types: toggle(def.types, CUSTOM_TYPES, type) })}
                            />
                            {TYPE_NAMES[type]}
                        </label>
                    )
                })}
            </Surface>

            <Surface as="fieldset" class="picks">
                <TitleStrip as="legend">Cards give</TitleStrip>
                {RESOURCE_ORDER.map((resource) => (
                    <label
                        key={resource}
                        class="pick"
                        title={resource === 'gold' ? 'Recruits cost gold, so without it only enemies can be beaten.' : undefined}
                    >
                        <Checkbox
                            name="resource"
                            value={resource}
                            checked={def.resources.includes(resource)}
                            onChange={() => toggleResource(resource)}
                        />
                        {RESOURCE_NAMES[resource]}
                    </label>
                ))}
            </Surface>

            <Surface as="fieldset" class="picks">
                <TitleStrip as="legend">Start with</TitleStrip>
                {starterInput('starterGold', 'Basic ●', !hasGold)}
                {starterInput('starterPower', 'Basic ⚔', !hasPower)}
            </Surface>

            <Surface as="fieldset" class="picks">
                <TitleStrip as="legend">
                    Effects ({effectiveEffects(def).length} of {CUSTOM_EFFECTS.length}){' '}
                    <Button variant="secondary" size="small" onClick={() => change({ effects: [...CUSTOM_EFFECTS] })}>
                        All
                    </Button>{' '}
                    <Button variant="secondary" size="small" onClick={() => change({ effects: [] })}>
                        None
                    </Button>
                </TitleStrip>
                <div class="families">
                    {EFFECT_FAMILIES.map((family) => (
                        <div key={family.id} class="family">
                            <span class="family-name">{family.name}</span>
                            {EFFECTS.filter((effect) => effect.family === family.id).map((effect) => {
                                const unmet = unmetNeeds(generator, effect.id)
                                const off = unmet.length > 0
                                const text = effectTooltip(effect.id)
                                const title = off ? `${text}\nNeeds ${unmet.map((need) => NEED_NAMES[need]).join(', ')}.` : text
                                return (
                                    <label key={effect.id} class={`pick${off ? ' off' : ''}`} title={title}>
                                        <Checkbox
                                            name="effect"
                                            value={effect.id}
                                            checked={def.effects.includes(effect.id)}
                                            disabled={off}
                                            onChange={() => change({ effects: toggle<EffectId>(def.effects, CUSTOM_EFFECTS, effect.id) })}
                                        />
                                        {effectName(effect.id)}
                                    </label>
                                )
                            })}
                        </div>
                    ))}
                </div>
            </Surface>

            <Surface as="fieldset" class="picks">
                <TitleStrip as="legend">Keywords</TitleStrip>
                {CUSTOM_KEYWORDS.map((keyword) => (
                    <label key={keyword} class="pick" title="A card can keep itself in your hand for the next turn.">
                        <Checkbox
                            name="keyword"
                            value={keyword}
                            checked={def.keywords.includes(keyword)}
                            onChange={() => change({ keywords: toggle<Keyword>(def.keywords, CUSTOM_KEYWORDS, keyword) })}
                        />
                        {KEYWORD_NAMES[keyword]}
                    </label>
                ))}
            </Surface>

            <p class="rules">
                {ready
                    ? 'Hover an effect to see what it does. A greyed choice keeps its tick but does nothing while something it needs is switched off.'
                    : 'Pick at least one card type.'}
            </p>
            <div class="bar">
                <Button disabled={!ready} onClick={() => onStart(def)}>
                    Start a new run
                </Button>
            </div>
        </main>
    )
}
