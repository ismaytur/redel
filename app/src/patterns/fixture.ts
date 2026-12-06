import { buildCurriculum } from "../content/load";

const sentence = (id: string, et: string, en: string, patterns: string[], audio?: string) => ({
  id,
  et,
  en,
  words: et
    .replace(/[.?!]/g, "")
    .split(" ")
    .map((text) => ({ text, base: text.toLowerCase(), parts: [{ text, meaning: text }] })),
  patterns,
  ...(audio ? { audio } : {}),
});

/** Two patterns (listed out of order), four sentences, one of them with sound. */
export const patternsCurriculum = buildCurriculum(
  {
    patterns: [
      {
        id: "case-where",
        title: "In, at",
        explanation: "`-s` = in.",
        kind: "P",
        ladder: "u01-l02",
      },
      { id: "olema", title: "To be", explanation: "`olen, oled`.", kind: "P", ladder: "u01-l01" },
    ],
  },
  [
    {
      id: "u01-l01",
      sentences: [
        sentence("u01-l01-s01", "Ma olen kodus.", "I am at home.", ["olema"], "u01-l01-s01.mp3"),
        sentence("u01-l01-s02", "Sa oled õpetaja.", "You are a teacher.", ["olema"]),
      ],
    },
    {
      id: "u01-l02",
      sentences: [
        sentence("u01-l02-s01", "Ma käin koolis.", "I go to school.", ["case-where"]),
        sentence("u01-l02-s02", "Ta on kodus.", "She is at home.", ["olema", "case-where"]),
      ],
    },
  ],
);
