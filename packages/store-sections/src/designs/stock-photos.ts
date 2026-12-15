/**
 * Default photos for section designs (owner request 2026-10-19): free Pexels
 * photos (https://www.pexels.com/license/, no attribution needed) picked per
 * store industry, so a new section already looks like the seller's kind of
 * store. Each is a path under `https://images.pexels.com/photos/`; designs read
 * them through `t.photo(i)` / `t.person(i)` and the seller replaces them.
 * Industry ids match the dashboard's `STORE_INDUSTRIES`.
 */

const PEXELS = "https://images.pexels.com/photos/";
const SIZE = "?auto=compress&cs=tinysrgb&w=1280";

const INDUSTRY_PHOTOS = {
  general: [
    "6214472/pexels-photo-6214472.jpeg",
    "1502219/pexels-photo-1502219.jpeg",
    "7319110/pexels-photo-7319110.jpeg",
    "10689371/pexels-photo-10689371.jpeg",
    "5793947/pexels-photo-5793947.jpeg",
    "12969358/pexels-photo-12969358.jpeg",
    "7987865/pexels-photo-7987865.jpeg",
    "13532891/pexels-photo-13532891.jpeg",
    "6214362/pexels-photo-6214362.jpeg",
    "20591022/pexels-photo-20591022.jpeg",
  ],
  fashion: [
    "6461400/pexels-photo-6461400.jpeg",
    "5710046/pexels-photo-5710046.jpeg",
    "5531541/pexels-photo-5531541.jpeg",
    "7679725/pexels-photo-7679725.jpeg",
    "5490975/pexels-photo-5490975.jpeg",
    "28651550/pexels-photo-28651550.jpeg",
    "8386657/pexels-photo-8386657.jpeg",
    "32472521/pexels-photo-32472521.jpeg",
    "8386651/pexels-photo-8386651.jpeg",
    "18354035/pexels-photo-18354035.jpeg",
  ],
  "shoes-bags": [
    "13807630/pexels-photo-13807630.jpeg",
    "9327162/pexels-photo-9327162.jpeg",
    "6650001/pexels-photo-6650001.jpeg",
    "9660927/pexels-photo-9660927.jpeg",
    "11946030/pexels-photo-11946030.jpeg",
    "37114398/pexels-photo-37114398.jpeg",
    "36933246/pexels-photo-36933246.jpeg",
    "37510228/pexels-photo-37510228.jpeg",
    "267326/pexels-photo-267326.jpeg",
    "1038000/pexels-photo-1038000.jpeg",
  ],
  electronics: [
    "16888144/pexels-photo-16888144.jpeg",
    "210927/pexels-photo-210927.jpeg",
    "38094555/pexels-photo-38094555.jpeg",
    "22307556/pexels-photo-22307556.jpeg",
    "10357005/pexels-photo-10357005.jpeg",
    "185030/pexels-photo-185030.jpeg",
    "1128207/pexels-photo-1128207.jpeg",
    "24346971/pexels-photo-24346971.jpeg",
    "38555192/pexels-photo-38555192.jpeg",
    "5269699/pexels-photo-5269699.jpeg",
  ],
  "mobile-accessories": [
    "33797659/pexels-photo-33797659.jpeg",
    "19557532/pexels-photo-19557532.jpeg",
    "374140/pexels-photo-374140.jpeg",
    "4072683/pexels-photo-4072683.jpeg",
    "3921817/pexels-photo-3921817.jpeg",
    "1670768/pexels-photo-1670768.jpeg",
    "3921707/pexels-photo-3921707.jpeg",
    "30981655/pexels-photo-30981655.jpeg",
    "215581/pexels-photo-215581.jpeg",
    "19557526/pexels-photo-19557526.jpeg",
  ],
  beauty: [
    "9218729/pexels-photo-9218729.jpeg",
    "3736398/pexels-photo-3736398.jpeg",
    "6148/brush-makeup-make-up-brushes.jpg",
    "3785784/pexels-photo-3785784.jpeg",
    "12490383/pexels-photo-12490383.jpeg",
    "4202321/pexels-photo-4202321.jpeg",
    "324656/pexels-photo-324656.jpeg",
    "10629797/pexels-photo-10629797.jpeg",
    "4938511/pexels-photo-4938511.jpeg",
    "4239013/pexels-photo-4239013.jpeg",
  ],
  home: [
    "19836830/pexels-photo-19836830.jpeg",
    "6492395/pexels-photo-6492395.jpeg",
    "6580377/pexels-photo-6580377.jpeg",
    "276746/pexels-photo-276746.jpeg",
    "36777507/pexels-photo-36777507.jpeg",
    "9566051/pexels-photo-9566051.jpeg",
    "8082211/pexels-photo-8082211.jpeg",
    "7546648/pexels-photo-7546648.jpeg",
    "6970052/pexels-photo-6970052.jpeg",
    "35123133/pexels-photo-35123133.jpeg",
  ],
  kitchen: [
    "18071814/pexels-photo-18071814.jpeg",
    "15245005/pexels-photo-15245005.jpeg",
    "7166645/pexels-photo-7166645.jpeg",
    "6612594/pexels-photo-6612594.jpeg",
    "7168051/pexels-photo-7168051.jpeg",
    "29462835/pexels-photo-29462835.jpeg",
    "7045356/pexels-photo-7045356.jpeg",
    "4820811/pexels-photo-4820811.jpeg",
    "6527057/pexels-photo-6527057.jpeg",
    "16770951/pexels-photo-16770951.png",
  ],
  food: [
    "19811257/pexels-photo-19811257.jpeg",
    "7363085/pexels-photo-7363085.jpeg",
    "2101261/pexels-photo-2101261.jpeg",
    "18656839/pexels-photo-18656839.jpeg",
    "1656664/pexels-photo-1656664.jpeg",
    "8900042/pexels-photo-8900042.jpeg",
    "1192031/pexels-photo-1192031.jpeg",
    "39353245/pexels-photo-39353245.jpeg",
    "3987257/pexels-photo-3987257.jpeg",
    "6613044/pexels-photo-6613044.jpeg",
  ],
  sweets: [
    "18784859/pexels-photo-18784859.jpeg",
    "459489/pexels-photo-459489.jpeg",
    "8927931/pexels-photo-8927931.jpeg",
    "37588429/pexels-photo-37588429.jpeg",
    "15794013/pexels-photo-15794013.jpeg",
    "997670/pexels-photo-997670.jpeg",
    "4113305/pexels-photo-4113305.jpeg",
    "6843735/pexels-photo-6843735.jpeg",
    "31132630/pexels-photo-31132630.jpeg",
    "1036443/pexels-photo-1036443.jpeg",
  ],
  kids: [
    "8014548/pexels-photo-8014548.jpeg",
    "4964280/pexels-photo-4964280.jpeg",
    "8015811/pexels-photo-8015811.jpeg",
    "19599235/pexels-photo-19599235.jpeg",
    "4491761/pexels-photo-4491761.jpeg",
    "31061847/pexels-photo-31061847.jpeg",
    "4964488/pexels-photo-4964488.jpeg",
    "691125/pexels-photo-691125.jpeg",
    "189530/pexels-photo-189530.jpeg",
    "7575704/pexels-photo-7575704.jpeg",
  ],
  sports: [
    "3916766/pexels-photo-3916766.jpeg",
    "6740821/pexels-photo-6740821.jpeg",
    "40371850/pexels-photo-40371850.jpeg",
    "34985567/pexels-photo-34985567.jpeg",
    "4716814/pexels-photo-4716814.jpeg",
    "4931355/pexels-photo-4931355.jpeg",
    "32610333/pexels-photo-32610333.jpeg",
    "12601007/pexels-photo-12601007.jpeg",
    "8032748/pexels-photo-8032748.jpeg",
    "18618012/pexels-photo-18618012.jpeg",
  ],
  jewelry: [
    "5301351/pexels-photo-5301351.jpeg",
    "30094119/pexels-photo-30094119.jpeg",
    "37485307/pexels-photo-37485307.jpeg",
    "17261921/pexels-photo-17261921.jpeg",
    "13155693/pexels-photo-13155693.jpeg",
    "14763406/pexels-photo-14763406.jpeg",
    "9888084/pexels-photo-9888084.jpeg",
    "10421147/pexels-photo-10421147.jpeg",
    "7314460/pexels-photo-7314460.jpeg",
    "28697832/pexels-photo-28697832.jpeg",
  ],
  books: [
    "1333742/pexels-photo-1333742.jpeg",
    "12914430/pexels-photo-12914430.jpeg",
    "176103/pexels-photo-176103.jpeg",
    "6193089/pexels-photo-6193089.jpeg",
    "8045884/pexels-photo-8045884.jpeg",
    "34511907/pexels-photo-34511907.jpeg",
    "7195289/pexels-photo-7195289.jpeg",
    "5861185/pexels-photo-5861185.jpeg",
    "32046500/pexels-photo-32046500.jpeg",
    "5412111/pexels-photo-5412111.jpeg",
  ],
  health: [
    "7615558/pexels-photo-7615558.jpeg",
    "33102084/pexels-photo-33102084.jpeg",
    "6339731/pexels-photo-6339731.jpeg",
    "5355863/pexels-photo-5355863.jpeg",
    "21759177/pexels-photo-21759177.jpeg",
    "3873139/pexels-photo-3873139.jpeg",
    "19572632/pexels-photo-19572632.jpeg",
    "1926811/pexels-photo-1926811.jpeg",
    "3683049/pexels-photo-3683049.jpeg",
    "33394245/pexels-photo-33394245.jpeg",
  ],
  pets: [
    "144608/pexels-photo-144608.jpeg",
    "33585484/pexels-photo-33585484.jpeg",
    "8434633/pexels-photo-8434633.jpeg",
    "16678662/pexels-photo-16678662.jpeg",
    "20680840/pexels-photo-20680840.jpeg",
    "39495643/pexels-photo-39495643.jpeg",
    "6568950/pexels-photo-6568950.jpeg",
    "17613870/pexels-photo-17613870.jpeg",
    "30917362/pexels-photo-30917362.jpeg",
    "34345889/pexels-photo-34345889.jpeg",
  ],
  auto: [
    "3076827/pexels-photo-3076827.jpeg",
    "32560104/pexels-photo-32560104.jpeg",
    "4713816/pexels-photo-4713816.jpeg",
    "5628264/pexels-photo-5628264.jpeg",
    "39934707/pexels-photo-39934707.jpeg",
    "28355509/pexels-photo-28355509.jpeg",
    "40046439/pexels-photo-40046439.jpeg",
    "39993827/pexels-photo-39993827.jpeg",
    "8305346/pexels-photo-8305346.jpeg",
    "39813049/pexels-photo-39813049.jpeg",
  ],
  handmade: [
    "27782862/pexels-photo-27782862.jpeg",
    "1303087/pexels-photo-1303087.jpeg",
    "17209708/pexels-photo-17209708.png",
    "17796/christmas-xmas-gifts-presents.jpg",
    "34733198/pexels-photo-34733198.jpeg",
    "1666070/pexels-photo-1666070.jpeg",
    "7399423/pexels-photo-7399423.jpeg",
    "34958127/pexels-photo-34958127.jpeg",
    "33952992/pexels-photo-33952992.jpeg",
    "3873488/pexels-photo-3873488.jpeg",
  ],
} as const;

/** Shop owners, teams and packing: the same for every industry. */
const PEOPLE_PHOTOS = [
  "39910848/pexels-photo-39910848.jpeg",
  "39351270/pexels-photo-39351270.jpeg",
  "34674788/pexels-photo-34674788.jpeg",
  "7709141/pexels-photo-7709141.jpeg",
  "8475169/pexels-photo-8475169.jpeg",
  "7289724/pexels-photo-7289724.jpeg",
  "3933017/pexels-photo-3933017.jpeg",
  "8867198/pexels-photo-8867198.jpeg",
  "5934226/pexels-photo-5934226.jpeg",
  "7674972/pexels-photo-7674972.jpeg",
] as const;

export type StockIndustry = keyof typeof INDUSTRY_PHOTOS;
export const STOCK_INDUSTRIES = Object.keys(INDUSTRY_PHOTOS) as StockIndustry[];

const full = (path: string) => `${PEXELS}${path}${SIZE}`;

function isIndustry(value: string | undefined): value is StockIndustry {
  return !!value && value in INDUSTRY_PHOTOS;
}

/** Photo `index` of the industry's set (`general` for an unknown industry); wraps around. */
export function stockPhoto(industry: string | undefined, index: number): string {
  const set = INDUSTRY_PHOTOS[isIndustry(industry) ? industry : "general"];
  return full(set[Math.abs(index) % set.length]!);
}

/** A people photo (owner, team, packing); wraps around. */
export function peoplePhoto(index: number): string {
  return full(PEOPLE_PHOTOS[Math.abs(index) % PEOPLE_PHOTOS.length]!);
}
