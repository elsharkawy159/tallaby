/** The shop page with nothing chosen, with or without the page's language in front. */
const SHOP_PAGE = /^(?:\/[a-z]{2,3}(?:-[A-Z]{2})?)?\/products\/?$/;
const SEARCH_WORD = /بحث|\bsearch\b/i;

/** Whether a code section's link is a search button: it opens the plain shop page and its name says search. */
export const isCodeSearchLink = (href: string, name: string): boolean => SHOP_PAGE.test(href) && SEARCH_WORD.test(name);
