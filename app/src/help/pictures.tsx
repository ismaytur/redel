// Small drawings for the intro and Help, coloured by the design tokens so they follow dark mode.

const RUNGS = [
  { before: "Ma olen kodus.", word: "", after: "", en: "I am at home." },
  { before: "", word: "Sa oled", after: " kodus.", en: "You are at home." },
  { before: "Sa oled ", word: "koolis", after: ".", en: "You are at school." },
  { before: "Sa oled ", word: "täna", after: " koolis.", en: "You are at school today." },
] as const;

/** A ladder whose rungs are sentences, each after the first with one new thing (in bold), climbing upwards. */
export function LadderPicture() {
  const rungY = (index: number) => 182 - index * 48;
  return (
    <svg
      class="picture"
      viewBox="0 0 320 200"
      role="img"
      aria-label={`A ladder of four sentences, each with one new thing: ${RUNGS.map((r) => r.before + r.word + r.after).join(" ")}`}
    >
      <line x1="16" y1="8" x2="16" y2="196" class="picture-line" />
      <line x1="56" y1="8" x2="56" y2="196" class="picture-line" />
      {RUNGS.map((rung, index) => (
        <g key={rung.en}>
          <line x1="16" y1={rungY(index)} x2="56" y2={rungY(index)} class="picture-line" />
          <text x="68" y={rungY(index) - 6} class="picture-text" lang="et">
            {rung.before}
            <tspan class="picture-new">{rung.word}</tspan>
            {rung.after}
          </text>
          <text x="68" y={rungY(index) + 10} class="picture-small" lang="en">
            {rung.en}
          </text>
        </g>
      ))}
    </svg>
  );
}

const MODES = [
  { name: "Read", when: "when new", what: "text and parts" },
  { name: "Listen", when: "from day 4", what: "hear it first" },
  { name: "Recall", when: "from week 4", what: "say it yourself" },
] as const;

/** Read → Listen → Recall, with when each comes when every answer is Good. */
export function ModesPicture() {
  return (
    <svg
      class="picture"
      viewBox="0 0 320 112"
      role="img"
      aria-label="Read, then Listen, then Recall. Read for a new sentence: text, sound and parts. Listen from about day 4: hear it first. Recall from about week 4: say it from the English."
    >
      {MODES.map((mode, index) => {
        const x = 4 + index * 108;
        return (
          <g key={mode.name}>
            <rect x={x} y="4" width="96" height="44" rx="10" class="picture-box" />
            <text x={x + 48} y="31" class="picture-text picture-middle picture-strong">
              {mode.name}
            </text>
            <text x={x + 48} y="70" class="picture-small picture-middle">
              {mode.when}
            </text>
            <text x={x + 48} y="88" class="picture-small picture-middle">
              {mode.what}
            </text>
            {index < MODES.length - 1 && (
              <path d={`M${String(x + 98)} 26 h8 m-4 -4 l4 4 l-4 4`} class="picture-line" />
            )}
          </g>
        );
      })}
    </svg>
  );
}
