import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useState } from "preact/hooks";
import type { Curriculum } from "./load";
import type { ContentSource } from "./source";

export const LOAD_FAILED = "The sentences could not be loaded. Close the app and open it again.";

export interface ContentHandle {
  curriculum: Curriculum;
  failed: boolean;
  /** Runs `then` once these units are loaded: at once when they already are. */
  need: (units: readonly number[], then?: (curriculum: Curriculum) => void) => void;
}

export function useContent(source: ContentSource): ContentHandle {
  const [curriculum, setCurriculum] = useState(() => source.current());
  const [failed, setFailed] = useState(false);
  const need = useCallback<ContentHandle["need"]>(
    (units, then) => {
      if (source.isLoaded(units)) {
        then?.(source.current());
        return;
      }
      source.load(units).then(
        (next) => {
          setFailed(false);
          setCurriculum(next);
          then?.(next);
        },
        () => {
          setFailed(true);
        },
      );
    },
    [source],
  );
  return { curriculum, failed, need };
}

/** A screen that reads every sentence: its heading and a wait until they are all there. */
export function AllContent(props: {
  title: string;
  source: ContentSource;
  handle: ContentHandle;
  children: ComponentChildren;
}) {
  const { title, source, handle, children } = props;
  const ready = source.isLoaded(source.units);
  const { need, failed } = handle;
  useEffect(() => {
    if (!ready) need(source.units);
  }, [ready, need, source]);
  if (ready) return <>{children}</>;
  return (
    <>
      <h1>{title}</h1>
      <p class="empty" role="status">
        {failed ? LOAD_FAILED : "Loading…"}
      </p>
    </>
  );
}
