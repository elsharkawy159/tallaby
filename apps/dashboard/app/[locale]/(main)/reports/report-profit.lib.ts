import type { NetProfit } from "../_components/net-profit.query";

/** Reports › Overview: net profit line by line (ROADMAP.md F-197). Pure, in piastres. */
export type ProfitBreakdown = {
  sales: number;
  /** Sales of products with no cost: left out of the profit, never counted as free. */
  uncosted: number;
  costs: number;
  expenses: number;
  net: number;
  missingProducts: number;
  /** False when nothing sold has a cost: there is no profit to show, not a profit of 0. */
  known: boolean;
};

const toPiastres = (amount: number) => Math.round(amount * 100);

/** The lines always add up: sales - uncosted - costs - expenses = net. */
export function profitBreakdown(net: NetProfit, expenses: number): ProfitBreakdown {
  const costs = toPiastres(net.costs);
  const uncosted = toPiastres(net.uncostedSales);
  const profit = toPiastres(net.profit);
  return {
    sales: profit + costs + uncosted,
    uncosted,
    costs,
    expenses,
    net: profit - expenses,
    missingProducts: net.missingProducts,
    known: net.counted > 0 || net.missingProducts === 0,
  };
}
