/** The installed app (Android TWA or a home-screen app), not a browser tab. */
export function isInstalledApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Inside our Android app (the Google Play TWA, F-141): standalone on Android.
 * An Android home-screen web app looks the same, which is fine: that seller
 * has the dashboard on the phone already.
 */
export function isAndroidApp(): boolean {
  return /Android/i.test(navigator.userAgent) && window.matchMedia("(display-mode: standalone)").matches;
}
