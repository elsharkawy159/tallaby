"use client";

/** Where this sign-in page was asked to lead. The server checks it (`nextPath`). */
export const currentNext = () => new URLSearchParams(window.location.search).get("next");
