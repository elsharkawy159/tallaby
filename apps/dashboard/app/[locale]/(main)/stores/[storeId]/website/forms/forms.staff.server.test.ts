import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Website › Forms for staff of a shared store (F-09d): forms need
 * website.manage; submissions are customers' personal data, so reading,
 * marking and exporting them need customers.view and deleting them
 * customers.manage. The forms lib is faked; every call must carry the OWNER's
 * account and the checked store (the lib matches form and submission ids
 * inside that store in SQL).
 */

let world: World = defaultWorld();
const mocks = vi.hoisted(() => ({
  createStoreForm: vi.fn(async () => ({ success: true, data: { id: "f1" } })),
  updateStoreForm: vi.fn(async () => ({ success: true, data: undefined })),
  deleteStoreForm: vi.fn(async () => ({ success: true, data: undefined })),
  setSubmissionStatus: vi.fn(async () => ({ success: true, data: { updated: 1 } })),
  deleteFormSubmissions: vi.fn(async () => ({ success: true, data: { deleted: 1 } })),
  exportFormSubmissionsCsv: vi.fn(async () => "csv"),
}));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/lib/store-forms/server", () => mocks);
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(), invalidateStoreForms: vi.fn() }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: () => true }) }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));

const { deleteForm, deleteSubmissions, exportSubmissions, saveForm, updateSubmissionsStatus } = await import("./forms.server");

const FORM = "14141414-1414-4414-8414-141414141414";
const IDS = ["s1", "s-of-another-store"];

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
});

it("the owner edits forms and handles submissions as before", async () => {
  expect(await saveForm(STORE, FORM, {})).toEqual({ success: true, data: undefined });
  expect(mocks.updateStoreForm).toHaveBeenCalledWith(OWNER, STORE, FORM, {});
  expect(await exportSubmissions(STORE, { formId: null, status: "all" })).toEqual({ success: true, data: { csv: "csv" } });
  expect(await deleteSubmissions(STORE, IDS)).toMatchObject({ success: true });
  expect(mocks.deleteFormSubmissions).toHaveBeenCalledWith(OWNER, STORE, IDS);
  expect(await deleteForm(STORE, FORM)).toEqual({ success: true, data: undefined });
  expect(mocks.deleteStoreForm).toHaveBeenCalledWith(OWNER, STORE, FORM, undefined, { onlyIfNoSubmissions: false });
});

describe("a website member of THIS store", () => {
  beforeEach(() => asStaff(world, "website"));

  it("edits the store's forms in the owner's account", async () => {
    expect(await saveForm(STORE, FORM, {})).toEqual({ success: true, data: undefined });
    expect(mocks.updateStoreForm).toHaveBeenCalledWith(OWNER, STORE, FORM, {});
  });

  it("never reads, marks, exports or deletes submissions (no customers.view)", async () => {
    expect(await exportSubmissions(STORE, { formId: null, status: "all" })).toEqual({ success: false, error: "notFound" });
    expect(await updateSubmissionsStatus(STORE, IDS, "read")).toEqual({ success: false, error: "notFound" });
    expect(await deleteSubmissions(STORE, IDS)).toEqual({ success: false, error: "notFound" });
    expect(mocks.exportFormSubmissionsCsv).not.toHaveBeenCalled();
    expect(mocks.setSubmissionStatus).not.toHaveBeenCalled();
    expect(mocks.deleteFormSubmissions).not.toHaveBeenCalled();
  });

  it("deletes a form only while it has no submissions (deleting it would delete them)", async () => {
    expect(await deleteForm(STORE, FORM)).toEqual({ success: true, data: undefined });
    expect(mocks.deleteStoreForm).toHaveBeenCalledWith(OWNER, STORE, FORM, undefined, { onlyIfNoSubmissions: true });
    mocks.deleteStoreForm.mockResolvedValueOnce({ success: false, error: "has_submissions" } as never);
    expect(await deleteForm(STORE, FORM)).toEqual({ success: false, error: "hasSubmissions" });
  });

  it("cannot reach the owner's other store", async () => {
    expect(await saveForm(OWNER_STORE_2, FORM, {})).toEqual({ success: false, error: "notFound" });
    expect(mocks.updateStoreForm).not.toHaveBeenCalled();
  });
});

describe("customers.view and customers.manage", () => {
  it("a manager handles submissions, scoped to this store", async () => {
    asStaff(world, "manager");
    expect(await exportSubmissions(STORE, { formId: null, status: "all" })).toEqual({ success: true, data: { csv: "csv" } });
    expect(mocks.exportFormSubmissionsCsv).toHaveBeenCalledWith(OWNER, STORE, { formId: null, status: "all" }, expect.anything());
    expect(await deleteSubmissions(STORE, IDS)).toMatchObject({ success: true });
    expect(mocks.deleteFormSubmissions).toHaveBeenCalledWith(OWNER, STORE, IDS);
    expect(await deleteForm(STORE, FORM)).toEqual({ success: true, data: undefined });
    expect(mocks.deleteStoreForm).toHaveBeenCalledWith(OWNER, STORE, FORM, undefined, { onlyIfNoSubmissions: false });
  });

  it("the orders role may handle submissions but not edit forms", async () => {
    asStaff(world, "orders");
    expect(await updateSubmissionsStatus(STORE, IDS, "read")).toMatchObject({ success: true });
    expect(mocks.setSubmissionStatus).toHaveBeenCalledWith(OWNER, STORE, IDS, "read");
    expect(await saveForm(STORE, FORM, {})).toEqual({ success: false, error: "notFound" });
  });

  it("the products role gets nothing", async () => {
    asStaff(world, "products");
    expect(await exportSubmissions(STORE, { formId: null, status: "all" })).toEqual({ success: false, error: "notFound" });
    expect(await saveForm(STORE, FORM, {})).toEqual({ success: false, error: "notFound" });
    expect(mocks.exportFormSubmissionsCsv).not.toHaveBeenCalled();
    expect(mocks.updateStoreForm).not.toHaveBeenCalled();
  });
});
