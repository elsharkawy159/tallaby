/**
 * Server-only functions of the sales team (ROADMAP.md F-202d). The partner site imports
 * this, so nothing here may reach `./private`: boundary.test.ts follows the imports and
 * privacy.integration.test.ts runs every function exported here.
 */
export { assertSalesAdmin, hasGrant, SALES_PERMISSIONS, SalesAccessError, SalesError } from "./access.server";
export type { Result, SalesErrorCode, SalesPermission } from "./access.server";
export { bringBackMember, correctLastDay, createMember, EMPLOYMENT_TYPES, getSalesMember, inviteMemberAgain, linkSalesMember, setMemberStatus, updateMember } from "./members.server";
export type { CreateMemberInput, EmploymentType, SalesMember, SalesMemberStatus, SetStatusInput, UpdateMemberInput } from "./members.server";
export { rulesFor, savePlan } from "./plans.server";
export type { PlanInput, SavedPlan } from "./plans.server";
export { applyTemplate, saveTemplate } from "./templates.server";
export type { TemplateEffect, TemplateInput } from "./templates.server";
