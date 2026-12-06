import { useEffect, useState } from "preact/hooks";
import { SCREENS, screenFromHash, type ScreenId } from "./screens";

export function App() {
  const [screen, setScreen] = useState<ScreenId>(() => screenFromHash(location.hash));
  useEffect(() => {
    const onHash = () => {
      setScreen(screenFromHash(location.hash));
    };
    addEventListener("hashchange", onHash);
    return () => {
      removeEventListener("hashchange", onHash);
    };
  }, []);
  const current = SCREENS.find((s) => s.id === screen) ?? SCREENS[0];

  return (
    <div class="shell">
      <main class="screen">
        <h1>{current.label}</h1>
        <p class="empty">Nothing here yet.</p>
      </main>
      <nav class="tabs" aria-label="Main">
        {SCREENS.map((s) => (
          <a
            key={s.id}
            href={`#/${s.id}`}
            aria-current={s.id === screen ? "page" : undefined}
            class="tab"
          >
            {s.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
