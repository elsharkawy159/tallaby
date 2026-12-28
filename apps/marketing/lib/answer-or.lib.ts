import { unstable_rethrow } from "next/navigation";

/**
 * A server action's answer, or `lost` when the server couldn't be reached. So
 * a dropped connection shows an error in the form, with everything typed still
 * there, instead of replacing the page.
 */
export async function answerOr<T>(request: Promise<T>, lost: T): Promise<T> {
  try {
    return await request;
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return lost;
  }
}
