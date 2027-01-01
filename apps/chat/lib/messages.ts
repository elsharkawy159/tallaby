import type { ChatTexts } from "@workspace/store-chat-ui";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

export type Locale = "ar" | "en";
export type Messages = { button: Record<"open" | "close" | "loadFailed", string>; chat: ChatTexts };

export const toLocale = (value: string | null | undefined): Locale => (value === "ar" ? "ar" : "en");
export const messagesOf = (locale: Locale): Messages => (locale === "ar" ? ar : en);
