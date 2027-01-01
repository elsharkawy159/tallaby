/** What the button needs, already worked out: colours, shape and drawing. */
export type WidgetLook = {
  background: string;
  ink: string;
  radius: string;
  dark: boolean;
  side: "left" | "right";
  /** Pixels above its usual place, for a website with a bar at the bottom. */
  lift: number;
  /** Lines of a 24 x 24 drawing, used when there is no image. */
  icon: string[];
  image: string | null;
  text: Record<"ar" | "en", string>;
  labels: Record<"ar" | "en", Record<"open" | "close", string>>;
  hiddenPaths: string[];
};

/** Said between the button's script and our frame. */
export const FRAME_MESSAGES = { ready: "tallaby-chat:ready", open: "tallaby-chat:open", close: "tallaby-chat:close" } as const;
