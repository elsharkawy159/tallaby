/** Values for a chart's axis: 0 and up to four round steps (1, 2, 5, 10, 20...), the last at or above `highest`. */
export function axisSteps(highest: number): number[] {
  let step = 1;
  for (let grow = 0; highest / step > 4; grow++) step *= grow % 3 === 1 ? 2.5 : 2;
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step);
}

/** Which of `count` columns get a name when at most `most` fit, always with the newest (the last). */
export function labelledIndexes(count: number, most: number): number[] {
  const every = Math.ceil(count / most);
  return Array.from({ length: count }, (_, index) => index).filter((index) => (count - 1 - index) % every === 0);
}
