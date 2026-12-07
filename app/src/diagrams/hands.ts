/** Degrees clockwise from twelve for the two hands; the hour hand moves with the minutes. */
export function handAngles(hour: number, minute: number): { hour: number; minute: number } {
  return { hour: (hour % 12) * 30 + minute / 2, minute: minute * 6 };
}

/** The point at `angle` degrees clockwise from twelve, `radius` from the centre. */
export function point(angle: number, radius: number): [number, number] {
  const rad = (angle * Math.PI) / 180;
  const round = (n: number) => Math.round(n * 100) / 100;
  return [round(radius * Math.sin(rad)), round(-radius * Math.cos(rad))];
}
