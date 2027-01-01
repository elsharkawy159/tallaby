/** Cart, checkout and payment pages of the common store platforms. The chat never shows there. */
const PAYING = /^((.+-)?(cart|basket)|checkouts?|one-?page-?checkout|pay|payments?|order-(pay|received|confirmation)|thank-?you|(ال)?سلة|سلة-.+|عربة.*|(ال)?دفع|[اإ]تمام-.+)(\.\w+)?$/i;

const plain = (path: string) => {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};

export function hiddenOn(pathname: string, hiddenPaths: readonly string[]): boolean {
  const path = plain(pathname).replace(/(.)\/+$/, "$1");
  if (path.split("/").some((part) => PAYING.test(part))) return true;
  return hiddenPaths.some((hidden) => {
    const from = plain(hidden).replace(/(.)\/+$/, "$1");
    return path === from || (from !== "/" && path.startsWith(`${from}/`));
  });
}
