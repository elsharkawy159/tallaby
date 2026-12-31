import type { Metadata } from "next";
import { NOT_FOUND_TITLE, NotFoundCard } from "@/components/not-found-card";

export const metadata: Metadata = { title: { absolute: NOT_FOUND_TITLE } };

export default function NotFound() {
  return <NotFoundCard />;
}
