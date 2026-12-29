import { ReportPage, type ReportPageProps } from "@/app/[locale]/(main)/reports/report-page";
import { AddExpenseButton } from "./expenses.client";
import { ExpensesReport } from "./expenses.data";

export const instant = true;

/**
 * Reports › Expenses (0235, ROADMAP.md F-197). Owner only: a team member gets a 404. It opens while
 * the store's orders are locked, as it shows only what the owner typed.
 */
export default function StoreExpensesPage(props: ReportPageProps) {
  return (
    <ReportPage
      {...props}
      name="expenses"
      ownerOnly
      opensLocked
      actions={({ store, format }) => <AddExpenseButton storeId={store.id} unit={format.unitText} disabled={store.status !== "active"} />}
    >
      {(context) => <ExpensesReport context={context} />}
    </ReportPage>
  );
}
