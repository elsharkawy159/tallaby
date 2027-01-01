/** Only from the environment of whoever runs the test: never read out of an app's .env file. */
const hasKey = (): boolean => Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim());

function localDatabase(): boolean {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || url !== process.env.DATABASE_URL) return false;
  return ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
}

/** The live tests call the real model: only when asked for, with a key, and only on the local test database. */
export const canRunLive = (): boolean => process.env.CHAT_COST === "live" && localDatabase() && hasKey();
