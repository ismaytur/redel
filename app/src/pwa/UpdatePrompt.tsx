import { useEffect, useState } from "preact/hooks";
import type { UpdateWatch } from "./offers";

export function UpdatePrompt({ watch }: { watch: UpdateWatch | undefined }) {
  const [apply, setApply] = useState<() => void>();
  useEffect(
    () =>
      watch?.((next) => {
        setApply(() => next);
      }),
    [watch],
  );
  if (!apply) return null;
  return (
    <div class="offer" role="status">
      <p>A new version is ready.</p>
      <button type="button" class="button button--primary" onClick={apply}>
        Update
      </button>
    </div>
  );
}
