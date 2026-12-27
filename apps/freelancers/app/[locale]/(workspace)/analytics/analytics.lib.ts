import { FREELANCER_PERIODS, type FreelancerPeriod } from "@workspace/lib/freelancers";

/** The `days` of the address. Anything we don't offer reads as 30. */
export const parsePeriod = (value: string | string[] | undefined): FreelancerPeriod => FREELANCER_PERIODS.find((days) => String(days) === value) ?? 30;

/** How much a figure grew against the period before, in percent. Null when there is nothing to compare with. */
export function percentChange(now: number | null, before: number | null): number | null {
  return now === null || !before ? null : ((now - before) / before) * 100;
}

/** Values for a count axis: 0 and up to four round steps (1, 2, 5, 10, 20...), the last at or above `highest`. */
export function axisSteps(highest: number): number[] {
  let step = 1;
  for (let grow = 0; highest / step > 4; grow++) step *= grow % 3 === 1 ? 2.5 : 2;
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step);
}
