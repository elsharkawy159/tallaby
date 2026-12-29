/** A short id for a new field or pickup place, in the shape the settings accept (`[a-z0-9]`). */
export const newId = () => crypto.randomUUID().replaceAll("-", "").slice(0, 10);
