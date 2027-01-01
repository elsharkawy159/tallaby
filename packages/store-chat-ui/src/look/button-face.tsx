import { CHAT_ICONS, type ChatLook } from "./look.lib";

/** What is inside the chat button: the seller's image or an icon, and a short text when there is one. */
export function ButtonFace({ icon, imageUrl, text }: Omit<ChatLook, "shape">) {
  return (
    <>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- small, already sized, and also drawn outside Next.js
        <img src={imageUrl} alt="" width={56} height={56} decoding="async" />
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {CHAT_ICONS[icon].map((line) => (
            <path key={line} d={line} />
          ))}
        </svg>
      )}
      {text && <span>{text}</span>}
    </>
  );
}
