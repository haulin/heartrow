import './Styleguide.css'
import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { Button, type ButtonVariant } from './components/Button'
import { Checkbox } from './components/Checkbox'
import { Chip, ChipRow, Pill } from './components/Chip'
import { Dot } from './components/Dot'
import { Field, Select, TextArea } from './components/Field'
import { Radio } from './components/Radio'
import { Surface } from './components/Surface'
import { Tabs } from './components/Tabs'
import { TitleStrip } from './components/TitleStrip'

const BUTTON_VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'menu', 'menuPrimary', 'mode', 'row']
const TABS = [
    { id: 'one', label: 'One' },
    { id: 'two', label: 'Two' },
    { id: 'three', label: 'Three' },
]
const NOTHING = () => undefined

/** Dev only, at `#styleguide`: every component with all its variants and states side by side. */
export function Styleguide() {
    const [tab, setTab] = useState('one')
    const [dot, setDot] = useState(0)
    return (
        <main class="styleguide">
            <h1>Components</h1>
            <Section title="Button">
                {BUTTON_VARIANTS.map((variant) => (
                    <div class="sg-row" key={variant}>
                        <code class="sg-name">{variant}</code>
                        <Button variant={variant} accent="var(--tide)" onClick={NOTHING}>
                            Normal
                        </Button>
                        <Button variant={variant} accent="var(--tide)" selected onClick={NOTHING}>
                            Selected
                        </Button>
                        <Button variant={variant} accent="var(--tide)" disabled>
                            Disabled
                        </Button>
                    </div>
                ))}
                <div class="sg-row">
                    <code class="sg-name">small</code>
                    <Button variant="secondary" size="small">
                        Small
                    </Button>
                </div>
            </Section>
            <Section title="Checkbox and Radio">
                <div class="sg-row">
                    <Checkbox name="a" value="a" checked={false} onChange={NOTHING} />
                    <Checkbox name="b" value="b" checked onChange={NOTHING} />
                    <Checkbox name="c" value="c" checked={false} disabled onChange={NOTHING} />
                    <Radio checked={false} />
                    <Radio checked />
                </div>
            </Section>
            <Section title="Field, TextArea and Select">
                <div class="sg-row">
                    <Field name="search" value="" placeholder="Search" />
                    <Field name="number" type="number" value={3} />
                    <Select name="select" value="a" onChange={NOTHING}>
                        <option value="a">Option A</option>
                        <option value="b">Option B</option>
                    </Select>
                </div>
                <TextArea name="text" aria-label="Text" value="Some text" rows={2} />
            </Section>
            <Section title="Tabs">
                <Tabs tabs={TABS} selected={tab} onSelect={setTab} />
            </Section>
            <Section title="Chip, ChipRow, Pill and Dot">
                <ChipRow label="Filters">
                    <Chip selected={false} onClick={NOTHING}>
                        Off
                    </Chip>
                    <Chip selected onClick={NOTHING}>
                        On
                    </Chip>
                    <Button variant="secondary" size="compact" onClick={NOTHING}>
                        Link to an effect
                    </Button>
                </ChipRow>
                <div class="sg-row">
                    <Pill>Pill</Pill>
                    {['info', 'close', 'back'].map((icon, i) => (
                        <Dot key={icon} icon={icon} label={icon} selected={i === dot} onClick={() => setDot(i)} />
                    ))}
                </div>
            </Section>
            <Section title="Surface and TitleStrip">
                <div class="sg-row">
                    <Surface class="sg-tile">panel</Surface>
                    <Surface level="box" class="sg-tile">
                        box
                    </Surface>
                    <Surface level="raised" class="sg-tile">
                        raised
                    </Surface>
                    <Surface small level="box" class="sg-tile">
                        small
                    </Surface>
                    <Surface tint={{ color: 'var(--moss)', percent: 14 }} class="sg-tile">
                        tinted
                    </Surface>
                </div>
                <Surface class="sg-tile">
                    <TitleStrip>Title strip</TitleStrip>
                    <p class="sg-body">A dialog, a fieldset or the game header looks like this.</p>
                </Surface>
            </Section>
        </main>
    )
}

function Section({ title, children }: { title: string; children: ComponentChildren }) {
    return (
        <section class="sg-section">
            <h2>{title}</h2>
            {children}
        </section>
    )
}
