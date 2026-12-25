/** Names the server and client parts of the /products page share (F-154f). */

/** The filters panel: the phone button links to it until scripts can open the sheet. */
export const SHOP_FILTERS_ID = "shop-filters";
/** The result count, which takes the focus a removed filter chip leaves behind. */
export const SHOP_COUNT_ID = "shop-count";

export const CARD_SIZE_KEY = "tl-card-size";

/**
 * HTML of the grid box's first child: sets the saved card size before anything
 * in the box is painted. As HTML, not a React script: on a client navigation it
 * does nothing (`ShopCards` sets the size itself) and React has no script to refuse.
 */
export const CARD_SIZE_SCRIPT = `<script>(function(){try{var b=document.currentScript.parentElement.parentElement;if(localStorage.getItem(${JSON.stringify(CARD_SIZE_KEY)})==="big")b.setAttribute("data-cards","big")}catch(e){}})()</script>`;
