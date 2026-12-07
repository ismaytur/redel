// The six place endings: into, in, out of a box; onto, on, off a surface.

interface LabelProps {
  x: number;
  y: number;
  ending: string;
  meaning: string;
  example: string;
}

function Label({ x, y, ending, meaning, example }: LabelProps) {
  return (
    <g transform={`translate(${String(x)} ${String(y)})`}>
      <text class="d-ending">{ending}</text>
      <text y="18">{meaning}</text>
      <text class="d-muted" y="35">
        {example}
      </text>
    </g>
  );
}

/** An arrow along a path, with its head at the end point, pointing at `angle` degrees. */
function Arrow({ path, end, angle }: { path: string; end: [number, number]; angle: number }) {
  return (
    <>
      <path class="d-arrow" d={path} />
      <path
        class="d-head"
        d="M0 0 L-10 -6 L-10 6 Z"
        transform={`translate(${String(end[0])} ${String(end[1])}) rotate(${String(angle)})`}
      />
    </>
  );
}

export function PlaceCases() {
  return (
    <>
      {/* Inside: the arrows pass through the box's walls. */}
      <rect class="d-box" x="112" y="12" width="96" height="104" rx="8" />
      <circle class="d-dot" cx="160" cy="88" r="7" />
      <Arrow path="M30 88 H142" end={[148, 88]} angle={0} />
      <Arrow path="M172 88 H286" end={[292, 88]} angle={0} />
      <Label x={52} y={28} ending="-sse" meaning="into" example="linna-sse" />
      <Label x={160} y={28} ending="-s" meaning="in" example="linna-s" />
      <Label x={268} y={28} ending="-st" meaning="out of" example="linna-st" />

      {/* On: the arrows land on and lift off the top of the block. */}
      <rect class="d-box" x="104" y="240" width="112" height="48" rx="4" />
      <circle class="d-dot" cx="160" cy="232" r="7" />
      <Arrow path="M30 206 Q100 194 143 228" end={[148, 232]} angle={38} />
      <Arrow path="M172 232 Q220 194 286 205" end={[292, 206]} angle={10} />
      <Label x={52} y={150} ending="-le" meaning="onto" example="laua-le" />
      <Label x={160} y={150} ending="-l" meaning="on" example="laua-l" />
      <Label x={268} y={150} ending="-lt" meaning="off" example="laua-lt" />
    </>
  );
}
