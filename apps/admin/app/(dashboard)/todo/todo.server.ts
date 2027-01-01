// Deliberately NOT "use server": read only by Server Components.
import { cache } from "react";
import { db } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { TODO_TYPES, mergeTodo, todoTotal, type TodoCounts, type TodoItem, type TodoType } from "@workspace/lib/admin";
import { countTodoForAdmin, listTodoForAdmin } from "@workspace/lib/admin/server";
import { hasGrant } from "@workspace/lib/sales/server";
import { runLimited } from "@/lib/analytics/analytics.lib";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/middleware-utils";
import { MANAGER_TYPES, SALES_TYPES, TODO_PAGE_SIZE } from "./todo.lib";

/**
 * The work waiting on the team, shared by the menu badges, the shared tab bars,
 * Home and /todo: React `cache()` makes them read one result per request. One
 * statement counts everything; when it fails, each type is counted on its own,
 * so a missing table loses only its own number.
 */
export const getTodoCounts = cache(async function getTodoCounts(): Promise<TodoCounts> {
  const admin = await getCurrentAdminUser();
  const manager = hasPermission(admin.role, "canManageUsers");
  const sales = manager && (await runsSalesTeam(admin.id));
  const types = TODO_TYPES.filter((type) => (manager || !MANAGER_TYPES.has(type)) && (sales || !SALES_TYPES.has(type)));
  try {
    return await countTodoForAdmin(types);
  } catch (error) {
    logServerError("admin", "to do counts failed, counting one by one", {}, error);
  }
  const counts = await runLimited(
    types.map((type) => async () => {
      try {
        return (await countTodoForAdmin([type]))[type] ?? null;
      } catch (error) {
        logServerError("admin", "to do count failed", { type }, error);
        return null;
      }
    }),
  );
  return Object.fromEntries(types.map((type, i) => [type, counts[i]]));
});

/** Unknown is no: the rest of the counts still show. */
async function runsSalesTeam(adminId: string): Promise<boolean> {
  try {
    return await hasGrant(db, adminId, "sales.manage");
  } catch (error) {
    logServerError("admin", "sales access check failed", {}, error);
    return false;
  }
}

export interface TodoPage {
  rows: TodoItem[];
  total: number;
  page: number;
  /** Types whose rows could not be loaded; the rest still show. */
  failed: TodoType[];
}

/** One page of the waiting work of `types`, oldest first. Each type is read on its own. */
export async function getTodoPage(types: readonly TodoType[], wanted: number): Promise<TodoPage> {
  const counts = await getTodoCounts();
  const total = todoTotal(counts, types);
  const page = Math.min(Math.max(1, wanted), Math.max(1, Math.ceil(total / TODO_PAGE_SIZE)));
  const end = page * TODO_PAGE_SIZE;
  const failed: TodoType[] = types.filter((type) => counts[type] === null);
  const lists = await runLimited(
    types
      .filter((type) => (counts[type] ?? 0) > 0)
      .map((type) => async () => {
        try {
          return await listTodoForAdmin(type, end);
        } catch (error) {
          logServerError("admin", "to do rows failed", { type }, error);
          failed.push(type);
          return [];
        }
      }),
  );
  return { rows: mergeTodo(lists).slice(end - TODO_PAGE_SIZE, end), total, page, failed };
}
