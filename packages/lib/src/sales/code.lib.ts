/**
 * An employee's code (ROADMAP.md F-202d): E and six digits. At least one is a 0 or
 * a 1, which a partner's code never holds, so neither kind can pass for the other.
 */
export const SALES_CODE_RE = /^E(?=[0-9]*[01])[0-9]{6}$/;

export function generateSalesCode(random: () => number = Math.random): string {
  for (;;) {
    let code = "E";
    for (let i = 0; i < 6; i++) code += Math.floor(random() * 10);
    if (SALES_CODE_RE.test(code)) return code;
  }
}
