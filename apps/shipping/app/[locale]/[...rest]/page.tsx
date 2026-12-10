import { notFound } from "next/navigation";

// Any URL no page matches: the proxy rewrites it under `[locale]`, so this
// catch-all shows the translated not-found page inside the locale layout.
export default function CatchAllNotFound(): never {
  notFound();
}
