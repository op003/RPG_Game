/** ทอยเต๋า — ใช้เฉพาะจุดสำคัญเท่านั้น (D2) */
export function roll(sides: number): number {
  return 1 + Math.floor(Math.random() * sides);
}

export const d4 = () => roll(4);
export const d20 = () => roll(20);
