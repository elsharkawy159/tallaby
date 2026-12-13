/**
 * Words /all offers when a search finds nothing; `apps.list.suggestions.<id>`
 * holds each one, and each finds apps in both languages (apps-site.test.ts).
 * Its own file: the client list imports it without the app registry.
 */
export const APP_SEARCH_SUGGESTIONS = ["shipping", "payments", "discount", "whatsapp", "ads"] as const;
