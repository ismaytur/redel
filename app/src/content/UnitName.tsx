/** "Unit 1 · Mina ja minu pere", or "Unit 1" when the title is not known. */
export function UnitName({ unit, title }: { unit: number; title: string | undefined }) {
  return (
    <>
      Unit {unit}
      {title !== undefined && (
        <>
          {" · "}
          <span lang="et">{title}</span>
        </>
      )}
    </>
  );
}
