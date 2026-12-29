"use client";

import { useTranslations } from "next-intl";
import {
  customSwitches,
  ROLE_SWITCHES,
  STAFF_ROLES,
  SWITCH_ACTIONS,
  SWITCH_AREAS,
  toggleSwitch,
  type StaffRole,
  type StaffSwitch,
  type SwitchAction,
} from "@workspace/lib/staff";
import { CheckRow, ChoiceCheck, SellerButton, Tag, Toggle } from "@/components/seller-ui";
import { cn } from "@/lib/utils";

export type MemberAccess = { role: StaffRole; switches: readonly StaffSwitch[] };

export const roleAccess = (role: StaffRole): MemberAccess => ({ role, switches: ROLE_SWITCHES[role] });

type AreaRow = (typeof SWITCH_AREAS)[number] & Partial<Record<SwitchAction | "extra", StaffSwitch>>;

/** What one person can do: a role to start from, then a switch for each thing (F-196). */
export function AccessFields({ value, onChange, disabled }: { value: MemberAccess; onChange: (value: MemberAccess) => void; disabled: boolean }) {
  const t = useTranslations("storeStaff.access");
  const tRoles = useTranslations("staffRoles");
  const tHints = useTranslations("staffRoleHints");
  const custom = customSwitches(value.role, value.switches) !== null;
  const set = (key: StaffSwitch, on: boolean) => onChange({ ...value, switches: toggleSwitch(value.switches, key, on) });

  return (
    <>
      <fieldset disabled={disabled} className="flex flex-col gap-2">
        <legend className="mb-2 text-[13px] font-bold text-(--s-text)">{t("role")}</legend>
        <div className="grid grid-cols-2 gap-2 max-[560px]:grid-cols-1">
          {STAFF_ROLES.map((role) => (
            <label
              key={role}
              className={cn(
                "relative flex cursor-pointer flex-col gap-0.5 rounded-(--s-r-row) border-[1.5px] border-(--s-line) p-3 pe-9 transition-colors duration-150 hover:border-(--s-outline-hover) has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-(--s-focus)",
                role === value.role && "border-(--s-primary) bg-(--s-tint)",
              )}
            >
              <input type="radio" name="staff-role" className="sr-only" checked={role === value.role} onChange={() => onChange(roleAccess(role))} />
              <span className="text-sm font-bold text-(--s-ink)">{tRoles(role)}</span>
              <span className="text-pretty text-xs leading-relaxed text-(--s-muted)">{tHints(role)}</span>
              <ChoiceCheck selected={role === value.role} />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={disabled} className="min-w-0">
        <legend className="sr-only">{t("title")}</legend>
        <div className="flex min-h-9 flex-wrap items-center gap-2 pb-1">
          <span aria-hidden className="text-[13px] font-bold text-(--s-text)">
            {t("title")}
          </span>
          {custom && (
            <>
              <Tag tone="info">{t("custom")}</Tag>
              <SellerButton type="button" variant="mini" size="xs" className="ms-auto" onClick={() => onChange(roleAccess(value.role))}>
                {t("reset")}
              </SellerButton>
            </>
          )}
        </div>
        <div className="overflow-clip rounded-(--s-r-row) border border-(--s-line)">
          <div aria-hidden className="sticky -top-1 z-10 grid grid-cols-[minmax(0,1fr)_repeat(4,64px)] bg-(--s-surface-2) px-3.5 py-2 text-center text-xs font-semibold text-(--s-subtle) max-[600px]:hidden">
            <span />
            {SWITCH_ACTIONS.map((action) => (
              <span key={action}>{t(`actions.${action}`)}</span>
            ))}
          </div>
          {(SWITCH_AREAS as readonly AreaRow[]).map((row) => (
            <AreaSwitches key={row.area} row={row} on={value.switches} onToggle={set} />
          ))}
        </div>
        <p className="pt-2 text-pretty text-xs text-(--s-subtle)">{t("ownerOnly")}</p>
      </fieldset>
    </>
  );
}

function AreaSwitches({ row, on, onToggle }: { row: AreaRow; on: readonly StaffSwitch[]; onToggle: (key: StaffSwitch, on: boolean) => void }) {
  const t = useTranslations("storeStaff.access");
  const name = t(`areas.${row.area}`);
  return (
    <div role="group" aria-label={name} className="flex flex-col gap-2 border-t border-(--s-line-soft) px-3.5 py-3 first:border-t-0">
      <div className="grid grid-cols-[minmax(0,1fr)_repeat(4,64px)] items-center max-[600px]:flex max-[600px]:flex-wrap max-[600px]:gap-x-5 max-[600px]:gap-y-3">
        <span className="text-sm font-semibold text-(--s-text) max-[600px]:basis-full">{name}</span>
        {SWITCH_ACTIONS.map((action) => {
          const key = row[action];
          return key ? (
            <Toggle
              key={action}
              className="justify-self-center"
              aria-label={`${name}: ${t(`actions.${action}`)}`}
              label={<span className="min-[601px]:hidden">{t(`actions.${action}`)}</span>}
              checked={on.includes(key)}
              onCheckedChange={(next) => onToggle(key, next)}
            />
          ) : (
            <span key={action} aria-hidden className="text-center text-(--s-faint) max-[600px]:hidden">
              –
            </span>
          );
        })}
      </div>
      {row.extra && (
        <CheckRow
          className="text-[13px]"
          label={t(`extra.${row.area as "orders" | "products" | "website"}`)}
          checked={on.includes(row.extra)}
          onChange={(event) => onToggle(row.extra!, event.target.checked)}
        />
      )}
    </div>
  );
}
