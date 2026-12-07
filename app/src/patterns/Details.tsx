import { Fragment } from "preact";
import type { AudioPlayer } from "../card/audio";
import type { Curriculum } from "../content/load";
import type { DetailBlock, TableCell, TableForm } from "../content/schema";
import { Rich } from "./Rich";
import { SentenceRow } from "./SentenceRow";

/** A form with its endings marked: `linna-s` shows the stem, then `-s` in bold. */
function Form({ form }: { form: TableForm }) {
  const [stem, ...endings] = form.et.split("-");
  return (
    <span lang="et" class="gform">
      {stem}
      {endings.map((ending, i) => (
        <b key={i}>-{ending}</b>
      ))}
    </span>
  );
}

function Cell({ cell }: { cell: TableCell }) {
  if (typeof cell === "string") return <Rich text={cell} />;
  if (Array.isArray(cell))
    return (
      <>
        {cell.map((form, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <Form form={form} />
          </Fragment>
        ))}
      </>
    );
  return <Form form={cell} />;
}

export interface DetailsProps {
  blocks: readonly DetailBlock[];
  curriculum: Curriculum;
  player?: AudioPlayer | undefined;
}

/** A pattern's longer explanation: paragraphs, tables, and example sentences from the course. */
export function Details({ blocks, curriculum, player }: DetailsProps) {
  return (
    <div class="details">
      {blocks.map((block, index) => {
        if ("text" in block)
          return (
            <p key={index} class="explanation">
              <Rich text={block.text} />
            </p>
          );
        if ("table" in block) {
          const { caption, head, rows } = block.table;
          return (
            <div key={index} class="gtable-wrap">
              <table class="gtable">
                {caption !== undefined && <caption>{caption}</caption>}
                <thead>
                  <tr>
                    {head.map((cell, i) => (
                      <th key={i} scope="col">
                        <Cell cell={cell} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, r) => (
                    <tr key={r}>
                      {row.map((cell, i) =>
                        i === 0 ? (
                          <th key={i} scope="row">
                            <Cell cell={cell} />
                          </th>
                        ) : (
                          <td key={i}>
                            <Cell cell={cell} />
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <Fragment key={index}>
            <h3 class="examples-title">Examples</h3>
            <ul class="slist examples" aria-label="Examples from the course">
              {block.examples.map((id) => {
                const sentence = curriculum.sentences.get(id);
                return sentence ? (
                  <SentenceRow
                    key={id}
                    sentence={sentence}
                    patterns={curriculum.patterns}
                    forms={curriculum.forms}
                    player={player}
                  />
                ) : null;
              })}
            </ul>
          </Fragment>
        );
      })}
    </div>
  );
}
