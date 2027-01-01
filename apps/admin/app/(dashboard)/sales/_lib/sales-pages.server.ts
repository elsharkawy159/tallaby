import "server-only";
import { cairoMonth, type SalesRole } from "@workspace/lib/sales";
import {
  getPerson,
  listAccess,
  listManagers,
  listPeople,
  listPickable,
  listTemplates,
  whoGivesAccess,
  type AccessHolder,
  type AccessPerson,
  type PeopleFilter,
  type PersonDetail,
  type PersonRow,
  type PickablePerson,
  type Result,
  type SalesManager,
  type SalesTemplate,
} from "@workspace/lib/sales/server";
import { getPersonPay, listTemplatePay, type PersonPay, type TemplatePay } from "@workspace/lib/sales/private";

/**
 * What each page of Admin › Sales team hands to the browser (ROADMAP.md F-202d), and
 * nothing more. `pay` is there only for an admin who may see it: without access the key
 * itself is missing. `sales.integration.test.ts` checks the serialized result.
 */

/** `no_access`: show who can give it (`loadGivers`). */
export type Loaded<T> = T | "no_access" | "not_found";

/** The value, or the refusal as a page state. Any other refusal is a mistake in this file. */
export function read<T extends object>(result: Result<T>): T | "no_access" | "not_found" {
  if (result.ok) return result;
  if (result.error === "not_allowed") return "no_access";
  if (result.error === "not_found") return "not_found";
  throw new Error(`Sales page refused: ${result.error}`);
}

export type PeoplePage = { people: PersonRow[]; total: number; page: number; pages: number; managers: SalesManager[] };

export async function loadPeople(actorId: string, filter: PeopleFilter): Promise<Loaded<PeoplePage>> {
  const [list, managers] = [read(await listPeople(actorId, filter)), read(await listManagers(actorId))];
  if (typeof list === "string") return list;
  if (typeof managers === "string") return managers;
  const { people, total, page, pages } = list;
  return { people, total, page, pages, managers: managers.managers };
}

export type TemplateChoice = Omit<SalesTemplate, "archived"> & { salary?: number | null };

/** What both person forms need. `pay`: this admin may see and set salaries. */
type FormChoices = { managers: SalesManager[]; templates: TemplateChoice[]; running: string };

async function loadChoices(actorId: string): Promise<Loaded<FormChoices & { mayPay: boolean }>> {
  const [managers, templates, pay] = [read(await listManagers(actorId)), read(await listTemplates(actorId)), await listTemplatePay(actorId)];
  if (typeof managers === "string") return managers;
  if (typeof templates === "string") return templates;
  return {
    managers: managers.managers.filter((manager) => manager.status === "active"),
    templates: templates.templates.map(({ archived: _, ...template }) => ({ ...template, ...(pay && { salary: pay[template.id]?.salary ?? null }) })),
    running: cairoMonth(new Date()),
    mayPay: pay !== null,
  };
}

export type NewPersonPage = FormChoices & { pay?: Record<string, never> };

export async function loadNewPerson(actorId: string): Promise<Loaded<NewPersonPage>> {
  const choices = await loadChoices(actorId);
  if (typeof choices === "string") return choices;
  const { mayPay, ...rest } = choices;
  return { ...rest, ...(mayPay && { pay: {} }) };
}

export type PersonPage = PersonDetail & FormChoices & { pay?: PersonPay };

export async function loadPerson(actorId: string, memberId: string): Promise<Loaded<PersonPage>> {
  // Pay before the person: a change in between makes its revision old, never its amounts wrong.
  const pay = await getPersonPay(actorId, memberId);
  const detail = read(await getPerson(actorId, memberId));
  if (typeof detail === "string") return detail;
  const choices = await loadChoices(actorId);
  if (typeof choices === "string") return choices;
  const { mayPay: _, ...rest } = choices;
  const { person, managerName, loginDeleted, hasLogin, isOwn, teamSize, periods, plans, revision } = detail;
  return { person, managerName, loginDeleted, hasLogin, isOwn, teamSize, periods, plans, revision, ...rest, ...(pay && { pay }) };
}

export type TemplateRow = SalesTemplate & { pay?: TemplatePay };

async function readTemplates(actorId: string, archived: boolean): Promise<Loaded<{ templates: TemplateRow[]; mayPay: boolean }>> {
  const pay = await listTemplatePay(actorId);
  const list = read(await listTemplates(actorId, { archived }));
  if (typeof list === "string") return list;
  return { templates: list.templates.map((template) => ({ ...template, ...(pay && pay[template.id] && { pay: pay[template.id] }) })), mayPay: pay !== null };
}

export type TemplatesPage = { templates: TemplateRow[]; pay?: Record<string, never> };

export async function loadTemplates(actorId: string, archived: boolean): Promise<Loaded<TemplatesPage>> {
  const list = await readTemplates(actorId, archived);
  if (typeof list === "string") return list;
  return { templates: list.templates, ...(list.mayPay && { pay: {} }) };
}

/** `template: null` is a new one. `pay`: may see and set its salary. */
export type TemplatePage = { template: SalesTemplate | null; people: PickablePerson[]; running: string; pay?: Partial<TemplatePay> };

export async function loadTemplate(actorId: string, templateId: string | null): Promise<Loaded<TemplatePage>> {
  const list = await readTemplates(actorId, true);
  if (typeof list === "string") return list;
  const found = templateId === null ? null : list.templates.find((template) => template.id === templateId);
  if (found === undefined) return "not_found";
  const pickable = read(await listPickable(actorId));
  if (typeof pickable === "string") return pickable;
  const { pay, ...template } = found ?? {};
  return {
    template: found === null ? null : (template as SalesTemplate),
    people: found === null ? [] : pickable.people,
    running: cairoMonth(new Date()),
    ...(list.mayPay && { pay: pay ?? {} }),
  };
}

export type AccessPage = { holders: AccessHolder[]; admins: AccessPerson[]; mayGive: boolean };

export async function loadAccess(actorId: string): Promise<Loaded<AccessPage>> {
  const access = read(await listAccess(actorId));
  if (typeof access === "string") return access;
  const { holders, admins, mayGive } = access;
  return { holders, admins, mayGive };
}

/** Who can give access, for an admin without it. Empty before the first is given at setup. */
export async function loadGivers(actorId: string): Promise<AccessPerson[]> {
  const givers = read(await whoGivesAccess(actorId));
  return typeof givers === "string" ? [] : givers.people;
}

export type { AccessHolder, AccessPerson, PersonPay, PersonRow, PickablePerson, SalesManager, SalesRole, SalesTemplate };
