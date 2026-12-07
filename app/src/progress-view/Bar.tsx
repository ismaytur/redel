export function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div
      class="bar"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div class="bar-fill" style={{ width: `${String(max === 0 ? 0 : (value / max) * 100)}%` }} />
    </div>
  );
}
