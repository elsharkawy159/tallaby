import { readWaitingSites, startDailyReadings } from "./read-site-job.server";
import { suggestFirstQuestions } from "./suggest-questions.server";

/** The backend's work on outside websites: what is left of new readings, then today's. */
export async function readOutsideSites(): Promise<number> {
  await startDailyReadings();
  return readWaitingSites({ onEnded: suggestFirstQuestions });
}
