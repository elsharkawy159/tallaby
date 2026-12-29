// Sheet sizes for the screen preview and the printer (ROADMAP.md F-04a).
export const PRINT_CSS = `
.print-sheet { background: #fff; color: #000; box-shadow: 0 1px 3px rgb(0 0 0 / .15); margin: 16px auto; box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.print-sheet-a4 { width: 210mm; min-height: 297mm; padding: 14mm; }
.print-sheet-a6 { width: 105mm; min-height: 148mm; padding: 5mm; }
@media screen and (max-width: 820px) { .print-sheet-a4 { width: 100%; min-height: 0; padding: 20px; } }
@media print {
  html, body { background: #fff !important; }
  .print-toolbar { display: none !important; }
  .print-sheet { margin: 0; box-shadow: none; break-after: page; }
  .print-sheet:last-child { break-after: auto; }
}
`;
