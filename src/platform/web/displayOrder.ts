import type { Colour, GeneratorResource } from '../../core'

/** Red, green, blue: the order the UI lists the three card types (the compendium, the hand sort, the pile text, the generator editor). Display only; the link and the core keep their own order. */
export const COLOUR_ORDER: readonly Colour[] = ['ember', 'moss', 'tide']

/** The resources in the same order, each next to the type that leans on it: power is Ember, gold is Moss, hearts are Tide. */
export const RESOURCE_ORDER: readonly GeneratorResource[] = ['power', 'gold', 'hearts']
