import type { SupplierProvider } from "../integrations/registry";
import type { SupplierAdapter } from "./supplier.types";

/** Every supplier Tallaby can talk to. Empty until the first supplier agrees (F-99 stage 2). */
const ADAPTERS: Partial<Record<SupplierProvider, SupplierAdapter>> = {};

export function getSupplierAdapter(provider: SupplierProvider): SupplierAdapter | null {
  return ADAPTERS[provider] ?? null;
}
