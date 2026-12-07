// Two clock faces: Estonian counts towards the coming hour.
import { handAngles, point } from "./hands";

interface FaceProps {
  x: number;
  hour: number;
  minute: number;
  words: string;
  digits: string;
  meaning: string;
}

const R = 68;
const Y = 80;

function Face({ x, hour, minute, words, digits, meaning }: FaceProps) {
  const angles = handAngles(hour, minute);
  const [hx, hy] = point(angles.hour, R * 0.5);
  const [mx, my] = point(angles.minute, R * 0.68);
  const [sx, sy] = point(angles.minute, R);
  return (
    <g transform={`translate(${String(x)} 0)`}>
      <g transform={`translate(0 ${String(Y)})`}>
        <circle class="d-box" r={R} />
        {/* The part of the third hour already gone. */}
        <path
          class="d-gone"
          d={`M0 0 V${String(-R)} A${String(R)} ${String(R)} 0 0 1 ${String(sx)} ${String(sy)} Z`}
        />
        {Array.from({ length: 12 }, (_, i) => {
          const [tx, ty] = point((i + 1) * 30, R - 12);
          return (
            <text key={i} class="d-number" x={tx} y={ty}>
              {i + 1}
            </text>
          );
        })}
        <line class="d-hour" x2={hx} y2={hy} data-hand="hour" />
        <line class="d-minute" x2={mx} y2={my} data-hand="minute" />
        <circle class="d-dot" r="4" />
      </g>
      <text class="d-ending" y="172">
        {words}
      </text>
      <text y="191">{digits}</text>
      <text class="d-muted" y="209">
        {meaning}
      </text>
    </g>
  );
}

export function Clock() {
  return (
    <>
      <Face
        x={80}
        hour={2}
        minute={30}
        words="pool kolm"
        digits="2:30"
        meaning="half of hour three"
      />
      <Face
        x={240}
        hour={2}
        minute={15}
        words="veerand kolm"
        digits="2:15"
        meaning="¼ of hour three"
      />
    </>
  );
}
