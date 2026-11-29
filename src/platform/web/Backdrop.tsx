type Family = 'moss' | 'ember' | 'tide' | 'foe' | 'dim' | 'heart'

interface Piece {
    family: Family
    /** Position in percent of the viewport. */
    x: number
    y: number
    /** Width in `--unit`s, which follow the shorter side of the window. */
    size: number
    turn?: number
    /** Seconds of one drift; the pieces never move in step. */
    drift: number
    /** How far the piece follows a screen's slide. Near pieces move more than far ones. */
    depth: number
}

/** The screens that slide the field: the field itself never changes. */
export type Scene = 'home' | 'play' | 'pick' | 'lore' | 'forge'

const FIELD: Piece[] = [
    { family: 'moss', x: 86, y: 8, size: 13, drift: 9, depth: 1 },
    { family: 'tide', x: 4, y: 24, size: 10, drift: 11, depth: 1.2 },
    { family: 'ember', x: 74, y: 40, size: 11, turn: 24, drift: 8, depth: 0.8 },
    { family: 'foe', x: 10, y: 72, size: 9, turn: -14, drift: 10, depth: 1.4 },
    { family: 'heart', x: 44, y: 92, size: 6, turn: -10, drift: 7, depth: 0.5 },
    { family: 'dim', x: 8, y: 3, size: 10, turn: 8, drift: 12, depth: 0.6 },
    { family: 'tide', x: 62, y: 84, size: 5, drift: 6, depth: 1.6 },
    { family: 'foe', x: 94, y: 62, size: 6, turn: 30, drift: 9, depth: 1.1 },
    { family: 'moss', x: 28, y: 46, size: 6, drift: 10, depth: 0.9 },
    { family: 'ember', x: 26, y: 8, size: 6, turn: -20, drift: 13, depth: 1.3 },
    { family: 'heart', x: 90, y: 86, size: 8, turn: 14, drift: 8, depth: 0.7 },
    { family: 'dim', x: 50, y: 20, size: 6, turn: -16, drift: 11, depth: 1 },
    { family: 'moss', x: 50, y: 66, size: 5, drift: 7, depth: 1.5 },
    { family: 'tide', x: 74, y: 12, size: 4, drift: 9, depth: 0.6 },
    { family: 'ember', x: 18, y: 90, size: 7, turn: 18, drift: 10, depth: 1.1 },
]

/** How far the whole field slides on each screen, in percent of the viewport width and height. */
const SLIDES: Record<Scene, [number, number]> = {
    home: [0, 0],
    play: [2, 3],
    pick: [-2.5, 5],
    lore: [2, -4],
    forge: [-1.5, 7],
}

export function Backdrop({ scene }: { scene: Scene }) {
    const [dx, dy] = SLIDES[scene]
    return (
        <div class="bd-field" aria-hidden="true" style={{ '--dx': dx, '--dy': dy }}>
            {FIELD.map((piece, i) => (
                <div key={i} class="bd-slide" style={{ '--x': `${piece.x}%`, '--y': `${piece.y}%`, '--depth': piece.depth }}>
                    <i
                        class={`bd-piece bd-${piece.family}`}
                        style={{
                            '--size': piece.size,
                            '--turn': `${piece.turn ?? 0}deg`,
                            '--drift': `${piece.drift}s`,
                            '--delay': `${-i * 1.7}s`,
                        }}
                    />
                </div>
            ))}
        </div>
    )
}
