/** Text with `backticks` shown as Estonian code. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((piece, i) =>
        i % 2 === 1 ? (
          <code key={i} lang="et">
            {piece}
          </code>
        ) : (
          piece
        ),
      )}
    </>
  );
}
