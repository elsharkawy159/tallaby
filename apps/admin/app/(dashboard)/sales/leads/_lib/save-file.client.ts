"use client";

/** Saves rows as an Excel file whose every cell is text. The library loads only now. */
export async function saveSheet(name: string, header: string[], rows: string[][]): Promise<void> {
  const { textSheet } = await import("./write-sheet.lib");
  const href = URL.createObjectURL(new Blob([textSheet(header, rows)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}
