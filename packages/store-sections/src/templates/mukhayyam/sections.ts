/**
 * Mukhayyam's own sections: a desert camp from dusk to night. A lit tent
 * between flat dunes that part with the scroll, categories as patches sewn on
 * canvas, products as pins on a contour map joined by a dashed trail (the
 * signature), a lantern whose rings of light hold products, a kit laid out on
 * a mat, cooking gear on the tops of dunes, and bags on the folds of a paper
 * map. Dunes, contours, pins and stitches are drawn. Every list is the
 * store's own; an empty one draws nothing. Logical CSS, no script. No React
 * here.
 */
import {
  ARROW, ARROW_CSS, BASE_CSS as KIT_CSS, bi, buy, BUY_SETTINGS, categoriesSetting, CUTOUT, GUTTER, linkSetting, markedBrand, mix, MO, moWords, PAD, photo, photoSetting, picture, PLUS,
  productsSetting, RAIL, T, tr,
} from "../_flagship";
import type { KitSection } from "../kit/compose";
import { footerBand } from "../kit/sections/footer-band";
import { headerBand } from "../kit/sections/header-band";
import { newsletter } from "../kit/sections/newsletter";

const INK = "var(--sf-ink)";
const PAPER = "var(--sf-paper)";
const FIRE = "var(--sf-sun)";
const BRAND = "var(--sf-brand)";
const ON_BRAND = "var(--sf-brand-ink)";

/** Kufam joins «خي» and «خت» into one shape and their dots run together: the letters stay apart. */
export const APART = "font-variant-ligatures: none;";
const BASE_CSS = `${KIT_CSS}
h1, h2 { ${APART} }`;

/** The dusk: a lilac sky over rose, plum and sand dunes. */
const LILAC = "#b394d6";
const ROSE = "#f0a0a6";
const PLUM = "#6d2f63";
const SAND = "#f2a660";
const colour = (id: string, value: string, ar: string, en: string) => ({ id, type: "color", label: bi(ar, en), default: value });
const SAND_SETTING = colour("sand", SAND, "لون الرمل", "Sand colour");
const SAND_VAR = `style="--sand: {{ s.sand }}"`;

/** A smooth crest as a clip: `tops` are heights in percent of the box, evenly spaced and joined by soft curves, filled down to the floor. */
const crest = (tops: readonly number[]) => {
  const steps = 5;
  const points = tops.flatMap((top, i) => {
    const next = tops[i + 1];
    if (next === undefined) return [[100, top] as const];
    return Array.from({ length: steps }, (_, k) => {
      const ease = (1 - Math.cos((Math.PI * k) / steps)) / 2;
      return [((i + k / steps) * 100) / (tops.length - 1), top + (next - top) * ease] as const;
    });
  });
  return `clip-path: polygon(${points.map(([x, y]) => `${+x.toFixed(1)}% ${+(100 - y).toFixed(1)}%`).join(", ")}, 100% 100%, 0 100%);`;
};
/** The dunes that end a band, in the next band's colour. */
const DUNE_EDGE_CSS = (cls: string, color: string) => `.${cls} { position: absolute; z-index: 1; inset-inline: 0; inset-block-end: -1px; block-size: clamp(38px, 7vw, 112px); background: ${color}; ${crest([30, 84, 40, 12, 62, 100, 46])} }`;

/** The contour map: height lines of a drawn landscape, each a little darker than the one around it. */
const HEIGHTS = [
  "M0,40Q0,0 30,0Q60,0 100,0Q140,0 180,0Q220,0 260,0Q300,0 340,0Q380,0 420,0Q460,0 500,0Q540,0 580,0Q620,0 660,0Q700,0 740,0Q780,0 820,0Q860,0 900,0Q940,0 980,0Q1020,0 1060,0Q1100,0 1140,0Q1180,0 1220,0Q1260,0 1300,0Q1340,0 1380,0Q1420,0 1430,20Q1440,40 1440,80Q1440,120 1440,160Q1440,200 1440,240Q1440,280 1440,320Q1440,360 1440,400Q1440,440 1440,480Q1440,520 1440,560Q1440,600 1440,640Q1440,680 1440,720Q1440,760 1440,800Q1440,840 1440,880Q1440,920 1440,960Q1440,1000 1410,1000Q1380,1000 1340,1000Q1300,1000 1260,1000Q1220,1000 1180,1000Q1140,1000 1100,1000Q1060,1000 1020,1000Q980,1000 940,1000Q900,1000 860,1000Q820,1000 780,1000Q740,1000 700,1000Q660,1000 620,1000Q580,1000 540,1000Q500,1000 460,1000Q420,1000 380,1000Q340,1000 300,1000Q260,1000 220,1000Q180,1000 140,1000Q100,1000 60,1000Q20,1000 10,980Q0,960 0,920Q0,880 0,840Q0,800 0,760Q0,720 0,680Q0,640 0,600Q0,560 0,520Q0,480 0,440Q0,400 0,360Q0,320 0,280Q0,240 0,200Q0,160 0,120Q0,80 0,40ZM652,440Q679,420 709,419Q740,417 770,428Q800,440 820,453Q840,466 860,483Q880,501 898,530Q915,560 898,582Q880,605 840,608Q800,611 770,603Q740,596 710,580Q680,564 660,545Q640,526 633,493Q626,460 652,440Z",
  "M6,10Q12,0 46,0Q80,0 120,0Q160,0 200,0Q240,0 280,0Q320,0 360,0Q400,0 440,0Q480,0 520,0Q560,0 600,0Q640,0 680,0Q720,0 760,0Q800,0 840,0Q880,0 920,0Q960,0 1000,0Q1040,0 1080,0Q1120,0 1160,0Q1200,0 1240,0Q1280,0 1320,0Q1360,0 1400,0Q1440,0 1440,30Q1440,60 1440,100Q1440,140 1440,180Q1440,220 1440,260Q1440,300 1440,340Q1440,380 1440,420Q1440,460 1440,500Q1440,540 1440,580Q1440,620 1440,660Q1440,700 1440,740Q1440,780 1440,820Q1440,860 1440,900Q1440,940 1440,970Q1440,1000 1400,1000Q1360,1000 1320,1000Q1280,1000 1240,1000Q1200,1000 1160,1000Q1120,1000 1080,1000Q1040,1000 1000,1000Q960,1000 920,1000Q880,1000 840,1000Q800,1000 760,1000Q720,1000 680,1000Q640,1000 600,1000Q560,1000 520,1000Q480,1000 440,1000Q400,1000 360,1000Q320,1000 280,1000Q240,1000 200,1000Q160,1000 120,1000Q80,1000 40,1000Q0,1000 0,970Q0,940 0,900Q0,860 0,820Q0,780 0,740Q0,700 7,670Q14,640 28,620Q41,600 45,560Q48,520 30,500Q11,480 6,450Q0,420 0,380Q0,340 0,300Q0,260 0,220Q0,180 0,140Q0,100 0,60Q0,20 6,10ZM671,383Q682,380 711,381Q740,381 770,394Q800,407 824,423Q847,440 871,460Q895,480 914,500Q934,520 947,545Q960,570 950,592Q940,613 910,623Q880,633 840,633Q800,633 770,626Q740,619 710,606Q680,593 654,577Q628,560 608,540Q588,520 579,490Q570,460 585,438Q600,416 630,401Q660,385 671,383Z",
  "M86,11Q113,0 146,0Q180,0 220,0Q260,0 290,2Q320,5 360,8Q400,11 440,8Q480,4 510,2Q540,0 580,0Q620,0 660,0Q700,0 740,0Q780,0 809,10Q838,20 869,28Q900,36 940,28Q980,20 1010,11Q1040,1 1070,0Q1100,0 1140,0Q1180,0 1220,0Q1260,0 1300,0Q1340,0 1380,0Q1420,0 1430,20Q1440,40 1440,80Q1440,120 1440,160Q1440,200 1440,240Q1440,280 1440,320Q1440,360 1440,400Q1440,440 1440,480Q1440,520 1440,560Q1440,600 1440,640Q1440,680 1440,720Q1440,760 1440,800Q1440,840 1440,880Q1440,920 1430,946Q1420,973 1394,986Q1367,1000 1334,1000Q1300,1000 1260,1000Q1220,1000 1180,1000Q1140,1000 1100,1000Q1060,1000 1020,1000Q980,1000 940,1000Q900,1000 860,1000Q820,1000 780,1000Q740,1000 700,1000Q660,1000 620,1000Q580,1000 540,1000Q500,1000 460,1000Q420,1000 380,1000Q340,1000 300,1000Q260,1000 220,1000Q180,1000 140,1000Q100,1000 60,1000Q20,1000 10,980Q0,960 0,920Q0,880 0,840Q0,800 0,760Q0,720 16,700Q32,680 52,660Q72,640 87,620Q101,600 114,570Q127,540 123,509Q120,479 100,459Q80,439 50,422Q20,405 10,382Q0,360 0,320Q0,280 0,240Q0,200 0,160Q0,120 6,90Q13,60 36,41Q60,22 86,11ZM658,345Q677,340 708,339Q740,338 766,349Q792,360 816,379Q840,397 860,415Q880,432 900,450Q920,468 940,486Q960,505 980,526Q1000,548 1011,574Q1023,600 1002,620Q982,640 951,648Q920,656 890,658Q860,661 830,658Q800,656 764,648Q728,640 702,630Q676,620 648,605Q620,590 598,575Q575,560 554,540Q532,520 519,490Q507,460 523,433Q540,406 560,392Q580,377 610,364Q640,350 658,345Z",
  "M1116,7Q1133,0 1166,0Q1200,0 1240,0Q1280,0 1320,0Q1360,0 1390,8Q1420,15 1430,38Q1440,60 1440,100Q1440,140 1440,180Q1440,220 1440,260Q1440,300 1440,340Q1440,380 1440,420Q1440,460 1440,500Q1440,540 1440,580Q1440,620 1440,660Q1440,700 1440,740Q1440,780 1440,820Q1440,860 1430,889Q1420,918 1400,932Q1380,946 1350,960Q1320,974 1290,984Q1260,993 1230,997Q1200,1000 1160,1000Q1120,1000 1080,1000Q1040,1000 1000,1000Q960,1000 920,1000Q880,1000 840,1000Q800,1000 760,1000Q720,1000 680,1000Q640,1000 600,1000Q560,1000 520,1000Q480,1000 440,1000Q400,1000 370,1000Q340,999 310,1000Q280,1000 240,1000Q200,1000 160,1000Q120,1000 80,1000Q40,1000 20,990Q0,980 0,940Q0,900 0,860Q0,820 0,782Q0,744 20,729Q40,714 61,697Q82,680 103,660Q123,640 141,616Q160,592 177,566Q194,540 203,510Q213,480 196,458Q180,436 152,418Q124,400 102,388Q80,376 54,358Q29,340 14,320Q0,300 0,260Q0,220 0,190Q1,160 16,130Q32,100 53,80Q74,60 97,48Q120,37 160,30Q200,24 240,27Q280,30 320,34Q360,38 400,37Q440,37 480,30Q520,23 550,18Q580,13 620,10Q660,8 690,14Q720,20 750,37Q780,53 800,70Q820,86 850,97Q880,108 910,98Q940,89 969,75Q998,60 1019,50Q1040,40 1070,26Q1100,13 1116,7ZM650,310Q680,300 710,295Q740,289 770,299Q800,309 820,330Q840,351 860,374Q880,396 900,415Q920,434 940,452Q960,470 980,486Q1000,502 1024,521Q1049,540 1071,560Q1094,580 1097,608Q1100,635 1080,648Q1060,660 1020,668Q980,676 950,679Q920,682 880,682Q840,682 810,678Q780,675 749,667Q717,660 689,650Q660,639 630,625Q600,610 574,595Q549,580 524,563Q500,546 480,529Q460,512 446,486Q432,460 446,438Q460,415 482,398Q504,380 532,364Q560,347 590,334Q620,320 650,310Z",
  "M1178,10Q1204,0 1242,0Q1280,0 1319,0Q1358,0 1379,15Q1400,29 1417,55Q1434,80 1437,110Q1440,140 1440,176Q1440,213 1430,244Q1420,276 1410,304Q1400,332 1391,366Q1382,400 1381,422Q1380,443 1390,473Q1400,502 1420,529Q1440,557 1440,588Q1440,620 1440,660Q1440,700 1440,740Q1440,780 1440,811Q1440,842 1420,862Q1400,883 1372,901Q1343,920 1321,930Q1298,940 1269,950Q1240,961 1207,970Q1174,980 1137,987Q1100,994 1060,997Q1020,999 990,1000Q960,1000 920,1000Q880,1000 840,1000Q800,1000 760,1000Q720,1000 680,1000Q640,1000 600,1000Q560,1000 530,998Q500,997 470,982Q440,968 410,963Q380,957 350,961Q320,966 290,975Q260,984 230,992Q200,1000 160,1000Q120,1000 80,1000Q40,1000 20,990Q0,980 0,940Q0,900 0,860Q0,820 10,791Q20,762 40,748Q60,734 84,717Q107,700 130,680Q153,660 173,640Q192,620 211,600Q231,580 255,561Q280,542 310,533Q340,524 372,532Q404,540 432,553Q460,567 490,583Q520,599 540,610Q560,620 590,635Q620,649 650,660Q680,672 710,680Q740,689 772,694Q804,700 842,703Q880,706 920,706Q960,706 1000,705Q1040,704 1074,702Q1108,700 1138,690Q1167,680 1184,660Q1200,640 1198,610Q1196,580 1168,561Q1140,543 1114,531Q1089,520 1064,507Q1040,495 1014,477Q988,460 964,440Q941,420 922,400Q903,380 889,360Q876,340 864,310Q851,280 856,246Q860,213 880,193Q900,174 923,157Q945,140 973,121Q1000,103 1020,90Q1040,78 1070,61Q1100,45 1126,32Q1152,20 1178,10ZM538,46Q577,40 608,39Q640,38 670,46Q700,54 720,67Q740,81 759,110Q777,140 779,163Q780,186 760,208Q740,230 710,245Q680,260 656,270Q633,280 606,291Q580,302 550,316Q520,330 491,345Q463,360 441,371Q420,382 390,396Q360,409 320,410Q280,412 250,403Q220,393 190,380Q160,368 134,354Q109,340 85,320Q61,300 49,280Q38,260 37,220Q37,180 48,154Q60,129 80,108Q100,88 130,75Q160,62 190,59Q220,56 257,58Q293,60 327,63Q360,65 400,64Q440,62 470,57Q500,53 538,46Z",
  "M1188,32Q1217,20 1248,14Q1280,8 1312,14Q1345,20 1370,40Q1395,60 1406,90Q1418,120 1413,160Q1407,200 1394,230Q1381,260 1370,282Q1360,304 1348,332Q1337,360 1325,390Q1313,420 1296,448Q1280,476 1250,488Q1220,499 1200,500Q1180,500 1140,493Q1100,487 1070,474Q1040,462 1020,449Q1000,437 979,418Q958,400 939,374Q920,349 912,314Q904,280 915,250Q926,220 944,200Q962,180 985,160Q1009,140 1034,122Q1060,103 1080,90Q1100,78 1130,61Q1160,44 1188,32ZM476,83Q492,80 526,75Q560,69 600,70Q640,71 668,86Q695,100 706,130Q716,160 698,187Q680,213 659,227Q638,240 609,254Q580,267 550,281Q520,294 492,307Q463,320 440,330Q416,340 380,350Q344,360 312,361Q280,361 250,354Q220,348 190,335Q160,322 140,309Q120,295 101,268Q82,240 81,214Q80,188 91,164Q102,140 130,120Q158,100 189,94Q220,87 260,88Q300,89 340,90Q380,92 420,89Q460,86 476,83ZM1321,590Q1336,580 1358,583Q1380,587 1401,603Q1422,620 1431,650Q1440,680 1440,720Q1440,760 1430,781Q1420,801 1400,822Q1380,843 1350,862Q1321,880 1298,890Q1275,900 1248,911Q1220,923 1190,934Q1160,945 1130,953Q1100,961 1060,965Q1020,970 980,973Q940,975 910,980Q880,985 848,992Q816,1000 778,1000Q740,1000 700,1000Q660,1000 620,1000Q580,1000 559,990Q538,980 509,960Q480,940 458,930Q436,920 398,918Q360,917 330,926Q300,936 272,948Q243,960 214,970Q185,980 153,985Q120,990 83,985Q47,980 23,965Q0,949 0,915Q0,880 0,849Q0,818 20,799Q40,780 70,760Q100,740 120,727Q140,714 163,697Q185,680 208,660Q231,640 255,622Q280,604 310,594Q340,584 380,589Q420,594 450,605Q480,617 505,628Q531,640 555,651Q580,662 610,674Q640,685 670,694Q700,703 740,711Q780,719 810,723Q840,726 880,728Q920,730 960,732Q1000,734 1032,737Q1065,740 1102,743Q1140,745 1170,739Q1200,732 1220,716Q1240,700 1260,670Q1279,640 1292,620Q1305,600 1321,590Z",
  "M1216,46Q1232,40 1266,36Q1300,33 1330,46Q1360,59 1373,80Q1385,100 1383,140Q1380,180 1370,200Q1360,221 1343,250Q1325,280 1313,305Q1300,330 1286,355Q1273,380 1256,400Q1240,421 1210,436Q1180,451 1140,451Q1100,451 1070,439Q1040,428 1020,414Q999,400 980,376Q960,351 954,316Q948,280 963,250Q978,220 997,200Q1016,180 1038,162Q1060,143 1080,129Q1100,114 1125,97Q1150,80 1175,66Q1200,53 1216,46ZM202,130Q236,120 268,119Q300,119 330,120Q360,121 390,121Q420,120 460,115Q500,109 540,105Q580,100 611,110Q643,120 641,153Q640,187 618,203Q596,220 568,233Q540,247 510,260Q480,273 450,286Q420,298 390,307Q360,316 330,319Q300,321 270,317Q240,312 210,299Q180,286 160,266Q140,247 137,213Q134,180 152,160Q169,140 202,130ZM302,651Q325,640 362,638Q400,635 430,643Q460,651 490,663Q520,674 550,686Q580,698 610,708Q640,717 670,725Q700,732 730,737Q760,742 800,747Q840,751 880,754Q920,757 950,760Q980,763 1020,770Q1060,778 1090,787Q1120,796 1149,808Q1179,820 1179,844Q1180,868 1160,885Q1140,901 1110,914Q1080,926 1040,933Q1000,940 970,943Q940,947 908,953Q876,960 842,970Q807,980 774,988Q740,995 700,996Q660,997 629,989Q599,980 571,960Q543,940 523,920Q503,900 482,887Q460,874 420,870Q380,866 350,875Q320,884 290,901Q260,917 239,929Q217,940 189,950Q160,960 120,961Q80,962 57,951Q34,940 20,910Q7,880 21,850Q36,820 58,803Q80,786 103,773Q125,760 153,745Q180,730 203,715Q226,700 253,681Q280,661 302,651ZM1341,710Q1354,700 1367,710Q1380,720 1370,744Q1360,767 1335,774Q1310,780 1319,750Q1328,720 1341,710Z",
  "M1236,70Q1264,60 1292,64Q1320,68 1338,94Q1357,120 1348,152Q1340,184 1321,212Q1302,240 1289,260Q1277,280 1259,310Q1242,340 1226,360Q1209,380 1185,394Q1160,409 1120,408Q1080,408 1054,394Q1029,380 1013,360Q997,340 999,301Q1000,262 1015,241Q1029,220 1051,200Q1072,180 1096,161Q1120,142 1140,127Q1160,112 1184,96Q1207,80 1236,70ZM253,163Q266,160 303,160Q340,160 370,161Q400,163 440,163Q480,162 500,176Q520,190 497,205Q474,220 447,233Q420,247 390,258Q360,269 320,271Q280,273 250,261Q220,248 209,224Q198,200 219,183Q240,166 253,163ZM356,704Q372,700 396,701Q420,702 450,711Q480,720 510,731Q540,742 580,751Q620,759 650,763Q680,767 720,771Q760,775 790,778Q820,781 860,785Q900,789 936,794Q971,800 999,810Q1027,820 1033,850Q1040,880 1014,890Q988,900 954,907Q920,915 890,924Q860,933 830,945Q800,956 770,964Q740,972 700,972Q660,972 630,956Q600,941 586,921Q571,900 556,871Q540,841 520,825Q500,809 470,802Q440,795 402,798Q363,800 337,810Q312,820 288,840Q264,860 242,879Q220,898 200,910Q180,921 140,927Q100,933 75,917Q50,900 57,870Q64,840 92,820Q120,800 146,790Q173,780 203,770Q233,760 257,749Q280,739 310,724Q340,708 356,704Z",
  "M1255,104Q1269,100 1288,110Q1307,120 1297,150Q1287,180 1270,200Q1253,220 1237,245Q1220,271 1205,295Q1189,320 1165,339Q1140,358 1117,359Q1094,360 1071,340Q1048,320 1054,290Q1060,260 1080,239Q1100,218 1124,199Q1148,180 1171,160Q1194,140 1217,124Q1240,108 1255,104ZM661,850Q672,840 706,833Q740,826 780,831Q820,835 834,858Q847,880 824,897Q800,914 772,927Q744,940 712,940Q680,941 660,921Q640,902 645,881Q649,860 661,850Z",
];
const CONTOURS = (cls: string) =>
  `<svg class="${cls}" viewBox="60 60 1320 880" aria-hidden="true">${HEIGHTS.map((d) => `<path d="${d}"/>`).join("")}</svg>`;
/** Contour lines in CSS alone, for small things: uneven rings around one top. */
const RINGS = (color: string, step = 15) =>
  `repeating-radial-gradient(ellipse 130% 78% at 14% 24%, transparent 0 ${step}px, ${color} ${step}px ${step + 1.5}px, transparent ${step + 1.5}px ${step * 1.7}px, ${color} ${step * 1.7}px ${step * 1.7 + 1.5}px)`;

/** The amount in the heading face, the currency small beside it. */
const amount = (cls: string) =>
  `{%- assign n = p.price | money_without_currency -%}<span class="${cls}"><b>{{ n }}</b> <small>{{ p.price | money | remove: n | strip }}</small>{%- if p.on_sale -%} <s>{{ p.compare_at_price | money_without_currency }}</s>{%- endif -%}</span>`;
const AMOUNT_CSS = (cls: string, size: string) => `
.${cls} { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; line-height: 1; }
.${cls} b { font-family: var(--sf-font-heading); font-size: ${size}; font-weight: 800; line-height: 1.1; }
.${cls} small { font-size: 13px; font-weight: 600; }
.${cls} s { font-size: 15px; font-weight: 500; }`;
/** The round add button. */
const ADD_CSS = (cls: string, bg = FIRE, ink = INK, hoverBg = INK, hoverInk = "#fff") => `
.${cls} { display: grid; flex: none; place-items: center; min-inline-size: 48px; min-block-size: 48px; border-radius: 50%; background: ${bg}; color: ${ink}; text-decoration: none; transition: background 0.2s ease, color 0.2s ease; }
.${cls} svg { stroke-width: 3; }
.${cls}:hover { background: ${hoverBg}; color: ${hoverInk}; }
.${cls}.is-sold { padding-inline: 8px; background: none; color: inherit; font-size: 13px; font-weight: 700; }`;

const HEADING = T("heading", "العنوان", "Heading");
const ALL = T("button", "نص رابط عرض الكل", "View-all text", ["كل المنتجات", "All products"]);
const H2 = `{%- if s.heading != blank -%}<h2 data-setting="heading"${MO.head}>${moWords("s.heading")}</h2>{%- endif -%}`;
const H2_CSS = (cls: string, size = "clamp(44px, 7.2vw, 122px)", sizeEn = "clamp(42px, 6.4vw, 108px)") => `
.${cls} h2 { color: inherit; font-size: ${size}; font-weight: 800; line-height: 1.22; }
.${cls}[dir="ltr"] h2 { font-size: ${sizeEn}; line-height: 1.04; }`;
/** The view-all link as a trail sign: a board with a pointed end. */
const signLink = (cls: string) => `{%- if s.button != blank and s.link != blank -%}<a class="${cls}" href="{{ s.link }}" data-setting="button"><span>{{ s.button }}</span>${ARROW}</a>{%- endif -%}`;
const SIGN_CSS = (cls: string, bg = INK, ink = "#fff") => `
.${cls} { display: inline-flex; align-items: center; gap: 12px; min-block-size: 56px; padding-inline: 24px 44px; background: ${bg}; color: ${ink}; font-size: 18px; font-weight: 700; line-height: 1.3; text-decoration: none; clip-path: polygon(0 0, calc(100% - 26px) 0, 100% 50%, calc(100% - 26px) 100%, 0 100%); transition: background 0.2s ease, color 0.2s ease; }
[dir="rtl"] .${cls} { clip-path: polygon(26px 0, 100% 0, 100% 100%, 26px 100%, 0 50%); }
.${cls}:hover { background: ${BRAND}; color: ${ON_BRAND}; }
${ARROW_CSS}`;
const HEAD_ROW = "display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 30px;";
/** A picture's window: contained, growing a little under the pointer. */
const FIT = (sel: string, pad = "0") => `${sel} { inline-size: 100%; block-size: 100%; padding: ${pad}; object-fit: contain; transition: transform 0.4s ease; }`;

/** A four-pointed star. */
const star = ([x, y, r]: readonly [number, number, number]) => {
  const [long, short] = [r * 0.76, r * 0.24];
  return `<path d="M${x} ${y - r}l${short} ${long} ${long} ${short} ${-long} ${short} ${-short} ${long} ${-short} ${-long} ${-long} ${-short} ${long} ${-short}Z"/>`;
};
const STARS = ([[90, 60, 15], [250, 210, 8], [420, 30, 9], [610, 250, 7], [760, 44, 13], [930, 200, 9], [1090, 36, 8], [1230, 150, 15], [1390, 60, 9], [1340, 280, 8], [120, 300, 10]] as const).map(star).join("");

/** The tent between the dunes: each layer moves at its own speed, stars come out as the page scrolls. */
export function duneHero(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
<section class="mh{% if s.heading.size > 24 %} mh--long{% endif %}" dir="{{ shop.dir }}" data-sf-scroll="track" style="--sky: {{ s.sky }}; --sand: {{ s.sand }}" aria-label="${tr("الرئيسية", "Hero")}">
<svg class="mh__stars" viewBox="0 0 1440 460" aria-hidden="true">${STARS}</svg>
<div class="mh__dunes" aria-hidden="true"><i class="mh__dune mh__dune--far"></i><i class="mh__dune mh__dune--mid"></i><i class="mh__dune mh__dune--near"></i></div>
<div class="mh__in">
<h1 data-setting="heading"${MO.head}>${moWords("s.heading")}</h1>
<div class="mh__camp"><span class="mh__glow" aria-hidden="true"></span>${picture("image", "mh__tent", "(min-width: 900px) 56vw, 96vw", { eager: true, alt: "image_alt" })}
{%- for p in s.items limit: 1 -%}<div class="mh__pin"><a class="mh__link" href="{{ p.url }}"><span>{{ p.title }}</span>${amount("mh__price")}</a>${buy("mh__add", { bare: true, icon: PLUS })}</div>{%- endfor -%}</div>
<div class="mh__say">{%- if s.line != blank -%}<p data-setting="line"${MO.text}>{{ s.line }}</p>{%- endif -%}${signLink("mh__btn")}</div>
</div>
<div class="mh__front" aria-hidden="true"></div>
</section>`,
    css: `${BASE_CSS}
.mh { --u: min(1vw, 17px); --p: calc(var(--sf-progress, 0.5) - 0.5); position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: linear-gradient(var(--sky), ${mix(ROSE, 80, "#fff")} 58%, ${SAND}); color: ${INK}; }
.mh * { box-sizing: border-box; }
.mh__stars { position: absolute; z-index: -3; inset-inline: 0; inset-block-start: 0; display: block; inline-size: 100%; block-size: calc(var(--u) * 32); fill: #fff; opacity: calc(0.62 + var(--p) * 1.4); transform: translateY(calc(var(--p) * 120px)); }
.mh__dunes { position: absolute; z-index: -2; inset: 0; }
[dir="ltr"] .mh__dunes, [dir="ltr"] .mh__front { scale: -1 1; }
.mh__dune { position: absolute; inset-inline: -8%; }
.mh__dune--far { inset-block-end: calc(var(--u) * 15); block-size: calc(var(--u) * 17); background: #cf6f8f; ${crest([40, 58, 92, 60, 44, 78, 100, 70])} transform: translate(calc(var(--p) * -9vw), calc(var(--p) * 150px)); }
.mh__dune--mid { inset-block-end: calc(var(--u) * 7); block-size: calc(var(--u) * 20); background: ${PLUM}; ${crest([74, 88, 60, 38, 52, 84, 100, 72])} transform: translate(calc(var(--p) * 11vw), calc(var(--p) * 90px)); }
.mh__dune--near { inset-block-end: 0; block-size: calc(var(--u) * 23); background: ${INK}; ${crest([44, 62, 96, 84, 62, 48, 56])} transform: translate(calc(var(--p) * -7vw), calc(var(--p) * 30px)); }
.mh__front { position: absolute; z-index: 1; inset-inline: -4%; inset-block-end: -2px; block-size: calc(var(--u) * 7.4); background: var(--sand); ${crest([72, 100, 84, 44, 30, 62, 80])} transform: translateY(calc(max(0, var(--p)) * -40px)); }
.mh__in { position: relative; display: grid; padding-inline: calc(var(--u) * 4); }
.mh h1 { color: ${INK}; font-size: calc(var(--u) * 10.4); font-weight: 800; line-height: 1.25; text-align: center; }
.mh[dir="ltr"] h1 { font-size: calc(var(--u) * 8.9); line-height: 1.05; }
.mh.mh--long h1 { font-size: calc(var(--u) * 6.6); }
.mh__camp { position: relative; }
.mh__tent { position: relative; display: block; inline-size: 100%; block-size: auto; }
.mh__glow { position: absolute; inset: 6% -22% -18%; background: radial-gradient(closest-side, ${mix(FIRE, 78)}, ${mix(SAND, 40)} 48%, transparent); }
.mh__pin { position: absolute; display: flex; align-items: center; gap: 14px; padding-block: 12px; padding-inline: 22px 12px; border-radius: 20px; background: #fff; color: ${INK}; box-shadow: 0 14px 26px rgb(20 10 50 / 0.35); }
.mh__pin::after { content: ""; position: absolute; inset-block-start: calc(100% - 2px); inset-inline-start: 34px; border-block-start: 24px solid #fff; border-inline-end: 26px solid transparent; }
.mh__link { display: grid; gap: 2px; font-weight: 700; line-height: 1.4; text-decoration: none; }
${AMOUNT_CSS("mh__price", "clamp(30px, 3.4vw, 56px)")}
${ADD_CSS("mh__add")}
.mh__say { position: relative; z-index: 2; display: grid; justify-items: start; align-content: end; gap: 18px; color: #fff; }
.mh__say p { font-weight: 600; }
${SIGN_CSS("mh__btn", FIRE, INK)}
.mh .mh__btn { min-block-size: 62px; font-size: 20px; }
@media (prefers-reduced-motion: reduce) { .mh { --p: 0; } }
@media (max-width: 899px) {
  .mh { --u: 1.72vw; }
  .mh__in { padding: 14px 18px 86px; }
  .mh h1 { font-size: 17.4vw; line-height: 1.16; }
  .mh[dir="ltr"] h1 { font-size: 15vw; line-height: 1; }
  .mh.mh--long h1 { font-size: 11vw; }
  .mh__camp { margin: 78px -10px 0; }
  .mh__pin { z-index: 2; inset-block-end: calc(100% - 26px); inset-inline-end: 12px; padding-block: 8px; font-size: 15px; }
  .mh__say { margin-block-start: 14px; }
  .mh__say p { display: none; }
  .mh .mh__btn { inline-size: 100%; justify-content: space-between; }
  .mh__dune--near { block-size: 74vw; }
  .mh__dune--mid { inset-block-end: 12vw; block-size: 79vw; }
  .mh__dune--far { inset-block-end: 40vw; block-size: 70vw; }
  .mh__front { block-size: 72px; }
}
@media (min-width: 900px) {
  .mh__in { grid-template-columns: minmax(0, 1fr) calc(var(--u) * 53); column-gap: calc(var(--u) * 2); max-inline-size: calc(var(--u) * 100); margin-inline: auto; padding-block: calc(var(--u) * 1.2) calc(var(--u) * 3.4); }
  .mh h1 { grid-column: 1 / -1; white-space: nowrap; }
  .mh.mh--long h1 { white-space: normal; }
  .mh__camp { grid-column: 2; margin-block-start: calc(var(--u) * -1.4); }
  .mh__pin { inset-block-start: 5%; inset-inline-start: -13%; }
  .mh .mh__pin::after { inset-inline: auto 40px; border-inline-start: 26px solid transparent; border-inline-end: 0; }
  .mh__say { grid-column: 1; grid-row: 2; padding-block-end: calc(var(--u) * 8.4); }
  .mh__say p { max-inline-size: 16em; font-size: clamp(18px, 1.6vw, 27px); }
}`,
    schema: {
      name: bi("هيرو الخيمة بين الكثبان", "Hero, tent between dunes"),
      settings: [
        T("heading", "العنوان", "Heading", ["جديد التخييم", "New camping gear"]),
        T("line", "الوصف", "Description", ["", ""], "textarea"),
        T("button", "نص الزر", "Button text", ["تسوّق الآن", "Shop now"]),
        linkSetting(),
        photoSetting("image", "صورة خيمة (بخلفية شفافة)", "Photo of a tent (transparent background)"),
        T("image_alt", "وصف الصورة", "Photo description"),
        productsSetting(1, { source: "featured", label: ["منتج بطاقة السعر", "Price tag product"] }),
        colour("sky", LILAC, "لون السماء", "Sky colour"),
        SAND_SETTING,
        ...BUY_SETTINGS,
      ],
    },
  };
}

/** [corded edge, cloth, letters, corner radii] of each patch. */
const PATCHES = [
  [FIRE, INK, "#fff", "50% 50% 18% 18% / 42% 42% 14% 14%"],
  [INK, FIRE, INK, "50%"],
  ["#fff", BRAND, ON_BRAND, "16% 16% 50% 50% / 14% 14% 38% 38%"],
  [BRAND, LILAC, INK, "22%"],
  [FIRE, PLUM, "#fff", "50% 16% 50% 16% / 40% 14% 40% 14%"],
  [INK, ROSE, INK, "50% 50% 50% 50% / 60% 60% 38% 38%"],
];

/** Categories as embroidered patches sewn on the canvas of a pack: six shapes, a corded edge, the name woven in. */
export function patches(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.categories.size > 0 -%}
<section class="mc" dir="{{ shop.dir }}" ${SAND_VAR}>
${H2}
<ul class="mc__list">{%- for c in s.categories -%}<li class="mc__item"${MO.item}><a class="mc__patch" href="{{ c.url }}"><span class="mc__cloth"><span class="mc__photo">{%- if c.image -%}<img src="{{ c.image | image_url }}" alt="" loading="lazy" decoding="async" sizes="(min-width: 900px) 13vw, 32vw">{%- endif -%}</span><b>{{ c.title }}</b></span></a></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mc { box-sizing: border-box; padding-block: clamp(20px, 2.4vw, 44px) clamp(44px, 5vw, 92px); background: repeating-linear-gradient(0deg, rgb(60 20 0 / 0.07) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, rgb(255 255 255 / 0.13) 0 1px, transparent 1px 4px), var(--sand); color: ${INK}; }
.mc * { box-sizing: border-box; }
.mc h2 { padding-inline: ${PAD}; text-align: center; }
${H2_CSS("mc")}
.mc__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 12px; max-inline-size: var(--sf-max-width); margin: clamp(18px, 2.4vw, 40px) auto 0; padding: 0 ${PAD}; list-style: none; }
${PATCHES.map(([edge, cloth, letters, round], i) => `.mc__item:nth-child(6n + ${i + 1}) { --edge: ${edge}; --cloth: ${cloth}; --letters: ${letters}; --round: ${round}; }`).join("\n")}
.mc__patch { display: block; padding: clamp(9px, 0.8vw, 13px); border-radius: var(--round); background: repeating-conic-gradient(var(--edge) 0 1.1deg, color-mix(in srgb, var(--edge) 72%, #000) 1.1deg 1.8deg); box-shadow: 0 3px 0 rgb(70 25 0 / 0.35), 0 12px 16px rgb(70 25 0 / 0.28); text-decoration: none; transition: transform 0.35s ease; }
.mc__item:nth-child(odd) .mc__patch { transform: rotate(-2deg); }
.mc__item:nth-child(even) .mc__patch { transform: rotate(1.6deg); }
.mc__item .mc__patch:hover { transform: rotate(0) scale(1.05); }
.mc__cloth { position: relative; display: grid; justify-items: center; align-content: center; gap: 8px; aspect-ratio: 0.8; padding: 8% 7% 9%; border-radius: var(--round); background: repeating-linear-gradient(115deg, rgb(0 0 0 / 0.09) 0 2px, transparent 2px 5px), var(--cloth); color: var(--letters); text-align: center; }
.mc__cloth::before { content: ""; position: absolute; inset: 4.4%; border: 2px dashed color-mix(in srgb, var(--letters) 62%, transparent); border-radius: var(--round); }
.mc__photo { position: relative; overflow: hidden; inline-size: 76%; aspect-ratio: 1; border-radius: 50%; background: #fff; }
${FIT(".mc__photo img", "11%")}
.mc__cloth b { position: relative; max-inline-size: 5.4em; font-family: var(--sf-font-heading); font-size: clamp(19px, 1.85vw, 31px); font-weight: 800; line-height: 1.3; }
.mc[dir="ltr"] .mc__cloth b { font-size: clamp(17px, 1.55vw, 26px); line-height: 1.12; }
@media (min-width: 900px) { .mc__list { display: flex; justify-content: center; gap: clamp(12px, 1.3vw, 22px); } .mc__item { flex: 0 1 calc(100% / 6); max-inline-size: 270px; } .mc__item:nth-child(even) { margin-block-start: 34px; } }`,
    schema: { name: bi("الأقسام شارات على قماش", "Categories as sewn patches"), settings: [HEADING, categoriesSetting(6), SAND_SETTING] },
  };
}


/**
 * The trail map (the signature): each product is a stop, a pin with its photo
 * over a name and price, and a dashed trail runs from one pin's tip to the
 * next. On a computer the stops go along four columns and come back on the
 * row below; on a phone the trail winds down the page. The link is the flag at
 * the end.
 */
export function trailMap(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
{%- assign flag = false -%}{%- if s.button != blank and s.link != blank -%}{%- assign flag = true -%}{%- endif -%}
<section class="mt" dir="{{ shop.dir }}">${CONTOURS("mt__map")}
<div class="mt__in">
${H2}
<ol class="mt__trail">{%- for p in s.items -%}<li class="mt__stop">
{%- if flag or forloop.last == false -%}<i class="mt__way" aria-hidden="true"></i>{%- endif -%}
<a class="mt__pin" href="{{ p.url }}" tabindex="-1" aria-hidden="true"><span class="mt__photo">${photo("(min-width: 900px) 16vw, 42vw")}</span></a>
<div class="mt__card"><a class="mt__name" href="{{ p.url }}">{{ p.title }}</a><span class="mt__foot">${amount("mt__price")}${buy("mt__add", { bare: true, icon: PLUS })}</span></div></li>{%- endfor -%}
{%- if flag -%}<li class="mt__stop mt__stop--end"><a class="mt__flag" href="{{ s.link }}"><svg viewBox="0 0 120 150" aria-hidden="true"><path d="M22 6v140" stroke="currentColor" stroke-width="8" stroke-linecap="round"/><path fill="var(--sf-brand)" d="M26 10c30-12 50 14 88 2-8 20-8 34 2 54-38 12-60-12-90 0Z"/></svg><span data-setting="button">{{ s.button }}</span></a></li>{%- endif -%}</ol>
</div><div class="mt__edge" aria-hidden="true"></div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mt { --pin: min(15.4vw, 250px); --tip: calc(var(--pin) * 1.207); position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${PAPER}; color: ${INK}; }
.mt * { box-sizing: border-box; }
.mt__map { position: absolute; z-index: -1; inset-block-start: -20vw; inset-inline-start: -25vw; display: block; max-inline-size: none; inline-size: 180vw; block-size: auto; fill: ${mix("#e8657f", 10)}; stroke: ${mix("#b2456c", 55)}; stroke-width: 1.4; }
.mt__in { max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(36px, 4.4vw, 76px) ${PAD} clamp(76px, 9.6vw, 160px); }
${H2_CSS("mt")}
.mt__trail { display: grid; margin: 0; padding: 0; list-style: none; }
.mt__stop { position: relative; }
/* The trail between two pins: two quarter turns of a dotted line that meet in an S. */
.mt__way { position: absolute; }
.mt__way::before, .mt__way::after { content: ""; position: absolute; color: ${INK}; }
.mt__pin { position: relative; z-index: 2; display: grid; place-items: center; inline-size: var(--pin); aspect-ratio: 1; margin-block-end: calc(var(--tip) - var(--pin)); transform-origin: 50% 120%; transition: transform 0.35s ease; }
.mt__pin::before { content: ""; position: absolute; inset: 0; border-radius: 50% 50% 0 50%; background: var(--c); box-shadow: 10px 10px 16px rgb(60 16 50 / 0.3); transform: rotate(45deg); }
.mt__stop:hover .mt__pin { transform: translateY(-8px) scale(1.04); }
.mt__stop:nth-child(4n + 1) { --c: ${BRAND}; }
.mt__stop:nth-child(4n + 2) { --c: ${INK}; }
.mt__stop:nth-child(4n + 3) { --c: ${FIRE}; }
.mt__stop:nth-child(4n) { --c: ${PLUM}; }
.mt__photo { position: relative; overflow: hidden; inline-size: 87%; aspect-ratio: 1; border-radius: 50%; background: #fff; }
${FIT(".mt__photo img", "12%")}
.mt__card { position: relative; z-index: 2; display: grid; gap: 4px; padding: 6px 14px 12px; border-radius: 16px; background: #fff; box-shadow: 0 10px 18px rgb(60 16 50 / 0.18); }
.mt__name { display: flex; align-items: center; min-block-size: 44px; font-size: clamp(16px, 1.35vw, 21px); font-weight: 700; line-height: 1.4; text-decoration: none; }
.mt__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
${AMOUNT_CSS("mt__price", "clamp(30px, 2.9vw, 48px)")}
${ADD_CSS("mt__add")}
.mt__flag { position: relative; z-index: 2; display: grid; justify-items: center; gap: 10px; font-family: var(--sf-font-heading); font-size: clamp(22px, 2vw, 32px); font-weight: 800; line-height: 1.3; text-align: center; text-decoration: none; }
.mt__flag svg { --f: clamp(90px, 9vw, 150px); inline-size: var(--f); margin-inline-start: calc(var(--f) * 0.63); block-size: auto; fill: none; overflow: visible; transition: transform 0.3s ease; transform-origin: 20% 100%; }
.mt__flag:hover svg { transform: rotate(-5deg); }
[dir="rtl"] .mt__flag svg { scale: -1 1; transform-origin: 50% 100%; }
${DUNE_EDGE_CSS("mt__edge", INK)}
@media (max-width: 899px) {
  .mt { --pin: 43vw; }
  .mt__map { inset-block-start: 100vw; inset-inline-start: -260vw; inline-size: 640vw; stroke-width: 0.8; transform: rotate(90deg); }
  .mt__trail { margin-block-start: 14px; }
  .mt__stop { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-block-size: calc(var(--tip) + 46px); }
  .mt__stop:nth-child(even) { flex-direction: row-reverse; }
  .mt__pin { flex: none; align-self: start; }
  .mt__card { flex: 1; min-inline-size: 0; }
  .mt__price { display: grid; }
  .mt__way { inset-block-start: calc(var(--tip) - 4px); inset-inline-start: 21.5vw; inline-size: calc(100% - 43vw); block-size: 54px; }
  .mt__way::before { inset-block: 0 50%; inset-inline: 0 50%; border-block-end: 6px dotted; border-inline-start: 6px dotted; border-end-start-radius: 100%; clip-path: inset(0 2px); }
  .mt__way::after { inset-block: calc(50% - 6px) 0; inset-inline: 50% 0; border-block-start: 6px dotted; border-inline-end: 6px dotted; border-start-end-radius: 100%; clip-path: inset(0 2px); }
  .mt__stop:nth-child(even) .mt__way { transform: scaleX(-1); }
  .mt__stop--end { min-block-size: 0; }
  .mt__flag { inline-size: 43vw; }
}
@media (min-width: 900px) {
  .mt { --drop: clamp(56px, 6vw, 100px); }
  .mt__trail { grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: 22px; row-gap: clamp(34px, 3.4vw, 60px); margin-block-start: clamp(10px, 1.4vw, 24px); }
  .mt__stop { display: grid; justify-items: center; align-content: start; }
  .mt__stop:nth-child(even) { padding-block-start: var(--drop); }
  .mt__card { inline-size: min(100%, 292px); margin-block-start: 6px; }
${[1, 2, 3, 4].map((row) => `  .mt__stop:nth-child(n + ${row * 4 - 3}) { grid-row: ${row}; }`).join("\n")}
${[1, 2, 3, 4, 4, 3, 2, 1].map((col, i) => `  .mt__stop:nth-child(8n + ${i + 1}) { grid-column: ${col}; }`).join("\n")}
  .mt__way { inset-block-start: calc(var(--tip) - 5px); inline-size: calc(100% + 22px); block-size: var(--drop); }
  .mt__way::before { inset-block: 0 50%; inset-inline: 0 50%; border-block-start: 7px dotted; border-inline-end: 7px dotted; border-start-end-radius: 100%; clip-path: inset(0 0 2px); }
  .mt__way::after { inset-block: 50% 0; inset-inline: calc(50% - 7px) 0; border-block-end: 7px dotted; border-inline-start: 7px dotted; border-end-start-radius: 100%; clip-path: inset(2px 0 0); }
${[1, 2, 3].map((n) => `  .mt__stop:nth-child(8n + ${n}) .mt__way { inset-inline-start: 50%; transform: scaleY(${n % 2 ? 1 : -1}); }
  .mt__stop:nth-child(8n + ${n + 4}) .mt__way { inset-inline-end: 50%; transform: scale(-1, ${n % 2 ? 1 : -1}); }`).join("\n")}
  .mt__stop:nth-child(4n) .mt__way { display: none; }
  .mt__stop:nth-child(4n):not(:last-child)::before { content: ""; position: absolute; inset-block: calc(var(--drop) + var(--tip)) -60px; inset-inline-start: 50%; border-inline-start: 7px dotted ${INK}; }
  .mt__flag { margin-block-start: calc(var(--tip) - clamp(90px, 9vw, 150px) * 1.25); }
}`,
    schema: { name: bi("خريطة المسار", "Trail map"), settings: [HEADING, ALL, linkSetting(), productsSetting(7), ...BUY_SETTINGS] },
  };
}

/** The lantern in the night: rings of light around it, products standing in the glow on both sides. */
export function lanternLight(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="ml" dir="{{ shop.dir }}" data-sf-scroll="track">
<div class="ml__in">
${H2}
<div class="ml__lamp"><span class="ml__rings" aria-hidden="true"></span>${picture("image", "ml__img", "(min-width: 900px) 30vw, 62vw", { alt: "image_alt" })}</div>
<ul class="ml__list">{%- for p in s.items -%}<li class="ml__item"${MO.item}><a class="ml__link" href="{{ p.url }}"><span class="ml__photo">${photo("(min-width: 900px) 18vw, 40vw")}</span><b>{{ p.title }}</b></a><span class="ml__foot">${amount("ml__price")}${buy("ml__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</div></section>
{%- endif -%}`,
    css: `${BASE_CSS}
.ml { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${INK}; color: #fff; }
.ml * { box-sizing: border-box; }
.ml__in { display: grid; max-inline-size: var(--sf-max-width); margin-inline: auto; padding: clamp(22px, 2.6vw, 48px) ${PAD} clamp(40px, 5vw, 88px); }
${H2_CSS("ml", "clamp(46px, 8.6vw, 146px)", "clamp(44px, 7.6vw, 128px)")}
.ml::before { content: ""; position: absolute; z-index: -1; inset-inline: 0; inset-block-start: 0; block-size: 130px; background: linear-gradient(${INK}, transparent); }
.ml h2 { position: relative; z-index: 2; color: ${FIRE}; text-align: center; }
.ml__lamp { position: relative; display: grid; place-items: center; }
.ml__img { position: relative; inline-size: auto; max-inline-size: 100%; block-size: clamp(300px, 47vw, 760px); object-fit: contain; }
.ml__rings { --d: min(190vw, 1700px); position: absolute; z-index: -2; inset-block-start: 58%; inset-inline-start: 50%; inline-size: var(--d); aspect-ratio: 1; margin-inline-start: calc(var(--d) / -2); border-radius: 50%; background: radial-gradient(closest-side, ${FIRE} 0 17%, ${mix(FIRE, 76, "#e2622b")} 0 31%, ${mix("#e2622b", 82, INK)} 0 47%, ${mix("#c24a45", 62, INK)} 0 65%, ${mix("#a33f66", 42, INK)} 0 82%, ${mix("#a33f66", 20, INK)} 0); transform: translateY(-50%) scale(calc(0.84 + var(--sf-progress, 0.5) * 0.32)); }
.ml__list { display: grid; margin: 0; padding: 0; list-style: none; }
.ml__item { display: grid; justify-items: center; align-content: start; gap: 6px; text-align: center; }
.ml__link { display: grid; justify-items: center; gap: 10px; text-decoration: none; }
.ml__photo { overflow: hidden; inline-size: min(17vw, 260px); aspect-ratio: 1; border-radius: 50%; background: #fff; box-shadow: 0 0 0 8px ${mix("#fff", 28)}; }
${FIT(".ml__photo img", "13%")}
.ml__link:hover img { transform: scale(1.08); }
.ml__link b { font-size: clamp(18px, 1.6vw, 25px); font-weight: 700; line-height: 1.35; text-shadow: 0 1px 8px ${mix(INK, 60)}; }
.ml__foot { display: inline-flex; align-items: center; gap: 14px; padding: 5px; padding-inline-start: 18px; border-radius: 99px; background: ${INK}; }
${AMOUNT_CSS("ml__price", "clamp(26px, 2.5vw, 42px)")}
${ADD_CSS("ml__add", FIRE, INK, "#fff", INK)}
.ml a:focus-visible { outline-color: ${FIRE}; }
@media (prefers-reduced-motion: reduce) { .ml__rings { transform: translateY(-50%); } }
@media (max-width: 899px) { .ml__lamp { margin-block: 14px -30px; } .ml__list { position: relative; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 26px 14px; } .ml__img { block-size: 82vw; } .ml__photo { inline-size: 36vw; } }
@media (min-width: 900px) {
  .ml__in { grid-template-columns: minmax(0, 1fr) 34% minmax(0, 1fr); align-items: center; }
  .ml h2 { grid-column: 1 / -1; }
  .ml__lamp { grid-area: 2 / 2 / span 2; margin-block-start: 6px; }
  .ml__list { display: contents; }
  .ml__item { margin-block: 14px; }
  .ml__item:nth-child(odd) { grid-column: 1; }
  .ml__item:nth-child(even) { grid-column: 3; }
}`,
    schema: {
      name: bi("ضوء الفانوس", "Lantern light"),
      settings: [HEADING, photoSetting("image", "صورة فانوس (بخلفية شفافة)", "Photo of a lantern (transparent background)"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(4, { category: 2 }), ...BUY_SETTINGS],
    },
  };
}

/** The mat; each thing on it brings the same colour, so its white paper blends in. */
const CANVAS = "#fffbf3";

/** The kit laid out on a hemmed canvas mat, seen from above; the first thing is the largest. */
export function kitMat(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mk" dir="{{ shop.dir }}" style="--field: {{ s.field }}">
<div class="mk__head">${H2}${signLink("mk__all")}</div>
<div class="mk__mat"><i></i><i></i><i></i><i></i>
<ul class="mk__list">{%- for p in s.items -%}<li class="mk__item"${MO.item}><a class="mk__link" href="{{ p.url }}"><span class="mk__photo">${photo("(min-width: 900px) 22vw, 46vw")}</span><span class="mk__name">{{ p.title }}</span></a><span class="mk__foot">${amount("mk__price")}${buy("mk__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul></div>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mk { box-sizing: border-box; padding: clamp(32px, 4vw, 70px) ${GUTTER} clamp(40px, 5vw, 88px); background: ${RINGS(mix("#fff", 34), 26)}, var(--field); color: ${INK}; }
.mk * { box-sizing: border-box; }
.mk__head { ${HEAD_ROW} margin-block-end: clamp(18px, 2.4vw, 40px); }
${H2_CSS("mk", "clamp(42px, 5.2vw, 92px)", "clamp(42px, 5.6vw, 98px)")}
${SIGN_CSS("mk__all")}
.mk__mat { position: relative; padding: clamp(20px, 2.6vw, 44px); border-radius: 22px; background: ${CANVAS}; box-shadow: 0 5px 0 #dcbf96, 0 24px 30px rgb(70 20 50 / 0.3); }
.mk__mat::before { content: ""; position: absolute; inset: 10px; border: 2px dashed ${mix(BRAND, 60)}; border-radius: 14px; pointer-events: none; }
.mk__mat i { position: absolute; z-index: 1; inline-size: 30px; aspect-ratio: 1; border: 8px solid #c79a4b; border-radius: 50%; background: ${INK}; }
.mk__mat i:nth-child(-n + 2) { inset-block-start: -5px; }
.mk__mat i:nth-child(n + 3) { inset-block-end: -5px; }
.mk__mat i:nth-child(odd) { inset-inline-start: -5px; }
.mk__mat i:nth-child(even) { inset-inline-end: -5px; }
.mk__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 16px; margin: 0; padding: 0; list-style: none; }
.mk__item { isolation: isolate; background: ${CANVAS}; display: flex; flex-direction: column; min-inline-size: 0; }
.mk__link { display: flex; flex: 1; flex-direction: column; text-decoration: none; }
.mk__photo { display: block; aspect-ratio: 1; }
${FIT(".mk__photo img", "2%")}
.mk__photo img { ${CUTOUT} filter: brightness(1.03); }
.mk__link:hover img { transform: rotate(-4deg) scale(1.06); }
.mk__name { font-size: clamp(16px, 1.2vw, 19px); font-weight: 700; line-height: 1.4; }
.mk__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-block-start: 4px; }
${AMOUNT_CSS("mk__price", "clamp(25px, 2.2vw, 38px)")}
${ADD_CSS("mk__add", INK, "#fff", BRAND, ON_BRAND)}
.mk__item:first-child { grid-column: span 2; }
@media (max-width: 899px) { .mk__item:not(:first-child) .mk__price { display: grid; } }
.mk__item:first-child .mk__name { font-family: var(--sf-font-heading); font-size: clamp(26px, 2.6vw, 44px); font-weight: 800; }
.mk__item:first-child b { font-size: clamp(44px, 4.8vw, 82px); }
@media (max-width: 899px) { .mk { padding-inline: 14px; } .mk__item:first-child .mk__photo { aspect-ratio: 1.25; } }
@media (min-width: 900px) {
  .mk__list { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 26px clamp(16px, 1.8vw, 30px); }
  .mk__item:first-child { grid-row: span 2; }
}`,
    schema: { name: bi("المعدات على البساط", "Kit laid out on a mat"), settings: [HEADING, ALL, linkSetting(), productsSetting(9, { offset: 7 }), colour("field", ROSE, "لون الشريط", "Band colour"), ...BUY_SETTINGS] },
  };
}

/** [dune, letters, height on a computer, crest] of each product's dune. */
const DUNES: [string, string, number, string][] = [
  [INK, "#fff", 23, "58% 42% 0 0 / 40% 30% 0 0"],
  [ROSE, INK, 17, "38% 62% 0 0 / 34% 48% 0 0"],
  [PLUM, "#fff", 26, "60% 40% 0 0 / 36% 26% 0 0"],
  [FIRE, INK, 19, "42% 58% 0 0 / 32% 46% 0 0"],
  [BRAND, ON_BRAND, 24, "62% 38% 0 0 / 38% 28% 0 0"],
  [LILAC, INK, 18, "44% 56% 0 0 / 36% 48% 0 0"],
];

/** Cooking gear on the crests of dunes: each product has its own dune, with its price large on it. */
export function duneShelf(): KitSection {
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mu" dir="{{ shop.dir }}">
<div class="mu__head">${H2}${signLink("mu__all")}</div>
<ul class="mu__list">{%- for p in s.items -%}<li class="mu__item"><a class="mu__link" href="{{ p.url }}" tabindex="-1" aria-hidden="true"><span class="mu__photo">${photo("(min-width: 900px) 17vw, 46vw")}</span></a><div class="mu__dune"><a class="mu__name" href="{{ p.url }}">{{ p.title }}</a>${amount("mu__price")}${buy("mu__add", { bare: true, icon: PLUS })}</div></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mu { isolation: isolate; box-sizing: border-box; overflow: hidden; background: #fff8f3; color: ${INK}; }
.mu * { box-sizing: border-box; }
.mu__head { ${HEAD_ROW} padding: clamp(32px, 4vw, 70px) ${GUTTER} clamp(6px, 1vw, 16px); }
${H2_CSS("mu", "clamp(42px, 6.4vw, 110px)", "clamp(42px, 5.6vw, 96px)")}
${SIGN_CSS("mu__all", BRAND, ON_BRAND)}
.mu__all:hover { background: ${INK}; color: #fff; }
.mu__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 0; list-style: none; }
${DUNES.map(([fill, ink, tall, crest], i) => `.mu__item:nth-child(6n + ${i + 1}) { --fill: ${fill}; --on: ${ink}; --tall: ${tall}; --crest: ${crest}; }`).join("\n")}
.mu__item { display: flex; flex-direction: column; justify-content: flex-end; }
.mu__link { display: block; inline-size: 86%; margin-inline: auto; margin-block-end: -12%; }
.mu__photo { display: block; aspect-ratio: 1; }
${FIT(".mu__photo img", "3%")}
.mu__photo img { ${CUTOUT} filter: brightness(1.03); transform-origin: 50% 90%; }
.mu__item:hover .mu__photo img { transform: translateY(-6px) scale(1.05); }
.mu__dune { position: relative; z-index: 1; display: grid; justify-items: center; align-content: start; gap: 4px; padding: clamp(50px, 5.4vw, 92px) 12px 22px; border-radius: var(--crest); background: ${RINGS("color-mix(in srgb, var(--on) 9%, transparent)", 22)}, var(--fill); color: var(--on); text-align: center; }
.mu__name { display: grid; align-items: center; min-block-size: 44px; max-inline-size: 11em; font-size: clamp(17px, 1.35vw, 22px); font-weight: 700; line-height: 1.35; text-decoration: none; }
${AMOUNT_CSS("mu__price", "clamp(38px, 4vw, 70px)")}
.mu__price { justify-content: center; }
${ADD_CSS("mu__add", "var(--on)", "var(--fill)", "color-mix(in srgb, var(--on) 80%, var(--fill))", "var(--fill)")}
.mu__add { margin-block-start: 6px; }
@media (max-width: 899px) { .mu__item { min-block-size: 82vw; } .mu__dune { flex: 1; } }
@media (min-width: 900px) { .mu__list { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); } .mu__item { max-inline-size: 420px; } .mu__link { inline-size: 92%; } .mu__dune { margin-inline: -7%; min-block-size: calc(min(1vw, 18px) * var(--tall)); } .mu__item:first-child .mu__dune { margin-inline-start: 0; } .mu__item:last-child .mu__dune { margin-inline-end: 0; } }`,
    schema: { name: bi("منتجات على قمم الكثبان", "Products on dune tops"), settings: [HEADING, ALL, linkSetting(), productsSetting(6, { category: 3 }), ...BUY_SETTINGS] },
  };
}

/** Bags on the folds of a paper map laid over a photo: neighbouring folds lean opposite ways. */
export function mapFolds(): KitSection {
  const line = mix("#b2456c", 30);
  return {
    style: false,
    markup: `{%- assign s = section.settings -%}
{%- if s.items.size > 0 -%}
<section class="mf" dir="{{ shop.dir }}">${picture("image", "mf__scene", "100vw", { alt: "image_alt" })}
<div class="mf__head">${H2}${signLink("mf__all")}</div>
<ul class="mf__list" data-sf-rail>{%- for p in s.items -%}<li class="mf__fold"><a class="mf__link" href="{{ p.url }}"><span class="mf__photo">${photo("(min-width: 900px) 18vw, 60vw")}</span><b>{{ p.title }}</b></a><span class="mf__foot">${amount("mf__price")}${buy("mf__add", { bare: true, icon: PLUS })}</span></li>{%- endfor -%}</ul>
</section>
{%- endif -%}`,
    css: `${BASE_CSS}
.mf { position: relative; isolation: isolate; box-sizing: border-box; overflow: hidden; background: ${SAND}; color: ${INK}; padding-block-end: clamp(48px, 5vw, 90px); }
.mf * { box-sizing: border-box; }
.mf__scene { position: absolute; z-index: -1; inset: 0; inline-size: 100%; block-size: 100%; object-fit: cover; object-position: 50% 100%; }
.mf__head { ${HEAD_ROW} padding: clamp(28px, 3.4vw, 60px) ${GUTTER} 0; }
${H2_CSS("mf", "clamp(44px, 6vw, 104px)", "clamp(42px, 6vw, 102px)")}
${SIGN_CSS("mf__all")}
.mf__list { ${RAIL} margin: 0; padding: 40px ${PAD} 30px; list-style: none; scroll-padding-inline: ${PAD}; }
.mf__list::-webkit-scrollbar { display: none; }
.mf__fold { display: flex; flex: 0 0 66%; flex-direction: column; padding: 16px 16px 18px; background: linear-gradient(90deg, rgb(120 40 60 / 0.16), transparent 34%), ${RINGS(line)}, ${PAPER}; scroll-snap-align: start; transform: skewY(3.4deg); }
.mf__fold:nth-child(even) { background: linear-gradient(270deg, rgb(120 40 60 / 0.16), transparent 34%), ${RINGS(line, 19)}, ${mix(PAPER, 78, ROSE)}; transform: skewY(-3.4deg); }
.mf__link { display: grid; flex: 1; align-content: start; gap: 10px; text-decoration: none; }
.mf__photo { display: block; overflow: hidden; aspect-ratio: 0.94; border-radius: 14px; background: #fff; }
${FIT(".mf__photo img", "7%")}
.mf__fold:hover .mf__photo img { transform: scale(1.07); }
.mf__link b { font-family: var(--sf-font-heading); font-size: clamp(20px, 1.6vw, 27px); font-weight: 700; line-height: 1.35; }
.mf__foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-block-start: 6px; }
${AMOUNT_CSS("mf__price", "clamp(34px, 3.1vw, 54px)")}
${ADD_CSS("mf__add", BRAND, ON_BRAND)}
@media (min-width: 900px) { .mf__list { justify-content: center; max-inline-size: var(--sf-max-width); margin-inline: auto; padding-block: clamp(150px, 19vw, 350px) 34px; } .mf__fold { flex: 1 1 0; min-inline-size: 210px; max-inline-size: 300px; padding: 20px 20px 24px; } }`,
    schema: {
      name: bi("منتجات على خريطة مطوية", "Products on a folded map"),
      settings: [HEADING, ALL, linkSetting(), photoSetting("image", "صورة الخلفية", "Background photo"), T("image_alt", "وصف الصورة", "Photo description"), productsSetting(5, { category: 5 }), ...BUY_SETTINGS],
    },
  };
}

/** The kit newsletter in the dark beside the camp fire: words on the night sky, the form in the mouth of a tent. */
export function campNewsletter(): KitSection {
  const base = newsletter();
  return {
    ...base,
    css: `${base.css}
.nl.nl--banner { position: relative; isolation: isolate; overflow: hidden; margin-block-end: calc(-1 * ${CREST}); background: ${INK}; }
.nl.nl--banner .nl__inner { max-inline-size: none; padding: 0; }
.nl.nl--banner .nl__media { border-radius: 0; }
.nl.nl--banner[dir="rtl"] .nl__media img { transform: scaleX(-1); }
.nl.nl--banner .nl__card { align-items: stretch; gap: 18px; background: none; box-shadow: none; text-align: start; }
.nl.nl--banner .nl__copy { align-items: flex-start; text-align: start; }
.nl.nl--banner .nl__title { color: ${FIRE}; max-inline-size: none; font-size: clamp(46px, 6.2vw, 110px); font-weight: 800; line-height: 1.24; text-wrap: wrap; }
.nl.nl--banner[dir="ltr"] .nl__title { font-size: clamp(44px, 5.4vw, 96px); line-height: 1.04; }
.nl.nl--banner .nl__line { color: #fff; font-size: clamp(18px, 1.5vw, 24px); font-weight: 500; }
.nl.nl--banner .nl__form { position: relative; inline-size: 100%; margin: 34px 0 0; padding: 24px; border-radius: 0 0 18px 18px; background: ${PAPER}; color: ${INK}; }
.nl.nl--banner .nl__form::before { content: ""; position: absolute; inset-inline: -10px; inset-block-end: calc(100% - 1px); block-size: 46px; background: ${BRAND}; clip-path: polygon(50% 0, 100% 100%, 0 100%); }
@media (max-width: 899px) { .nl.nl--banner .nl__media { aspect-ratio: 1.3; } .nl.nl--banner .nl__media img { object-position: 86% 50%; } .nl.nl--banner .nl__card { padding: 10px 20px 110px; } }
@media (min-width: 900px) {
  .nl.nl--banner.nl--has-media .nl__inner { justify-items: start; padding-inline: ${GUTTER}; }
  .nl.nl--banner.nl--has-media .nl__media { inset: 0; }
  .nl.nl--banner.nl--has-media .nl__card { inline-size: min(56%, 800px); margin: 0; padding: clamp(40px, 5vw, 84px) 0 clamp(120px, 12vw, 200px); }
  .nl.nl--banner .nl__form { max-inline-size: 560px; }
}`,
  };
}

/** The kit header in the colour of the hero's sky, a small tent before the name. */
export function duskHeader(): KitSection {
  const base = headerBand();
  return {
    ...base,
    markup: markedBrand(base.markup),
    css: `${base.css}
.hb.hb--shelf { --hb-bg: ${LILAC}; }
.hb .hb__note { color: ${FIRE}; font-size: 15px; }
.hb .hb__brand { gap: 10px; }
.hb .hb__brand--mark::before { content: ""; flex: none; inline-size: clamp(38px, 3.2vw, 50px); aspect-ratio: 1.3; background: ${BRAND}; clip-path: polygon(50% 0, 100% 100%, 62% 100%, 50% 42%, 38% 100%, 0 100%); }
.hb .hb__name { font-size: clamp(28px, 2.8vw, 44px); }
.hb .hb__cart { background: ${INK}; color: ${FIRE}; }
@media (max-width: 599px) { .hb[dir="ltr"] .hb__name { font-size: 22px; } .hb[dir="ltr"] .hb__brand { gap: 6px; } .hb[dir="ltr"] .hb__brand--mark::before { inline-size: 30px; } }`,
  };
}

/** How high the footer's dunes stand: every page leaves them this room, and the newsletter takes it back so they rise over its photo. */
const CREST = "clamp(44px, 6.6vw, 110px)";

/** The kit footer as the camp after dark: dunes over the newsletter, the store's name lit by the fire. */
export function duneFooter(): KitSection {
  const base = footerBand();
  return {
    ...base,
    css: `${base.css}
.fb.fb--ink { --fb-bg: ${PLUM}; --fb-ink: #fff; margin-block-start: ${CREST}; }
.fb.fb::before { content: ""; position: absolute; inset-inline: 0; inset-block-end: calc(100% - 1px); block-size: ${CREST}; background: ${PLUM}; ${crest([32, 66, 44, 24, 60, 100, 70])} }
.fb .fb__h { color: ${FIRE}; font-size: 24px; font-weight: 800; }
.fb .fb__about { font-size: 20px; font-weight: 500; }
.fb .fb__big { margin-block: clamp(10px, 1vw, 20px) 0; color: ${ROSE}; font-size: clamp(120px, 30vw, 500px); font-weight: 800; line-height: 1.4; }
.fb[dir="ltr"] .fb__big { font-size: clamp(40px, 13.2vw, 216px); line-height: 1.15; }
.fb .fb__base { border-block-start-color: ${mix("#fff", 30)}; }`,
  };
}
