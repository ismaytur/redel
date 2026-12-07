import { Fragment } from "preact";

/** Text with `backticks` shown as Estonian code; each word stays on one line. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((piece, i) =>
        i % 2 === 1 ? (
          <code key={i} lang="et">
            {piece.split(" ").map((word, j) => (
              <Fragment key={j}>
                {j > 0 && " "}
                <span class="et-word">{word}</span>
              </Fragment>
            ))}
          </code>
        ) : (
          piece
        ),
      )}
    </>
  );
}
