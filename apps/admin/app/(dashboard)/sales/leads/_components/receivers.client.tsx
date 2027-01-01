"use client";

import { useId, useState } from "react";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@workspace/ui/components/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { SHARE_MAX } from "@workspace/lib/sales/leads";
import type { LeadReceiver } from "@workspace/lib/sales/server";
import { LEADS_COPY } from "../../_lib/leads.copy";
import type { Receivers } from "../_lib/leads-pages.server";

const text = LEADS_COPY.assign;
type Kind = keyof typeof text.kinds;
export type Receiving = { kind: Kind; person: string; team: string; evenly: string[] };
export const NOBODY: Receiving = { kind: "nobody", person: "", team: "", evenly: [] };

/** What the server gets, or what is still to be chosen. */
export function receiverOf(value: Receiving): { to: LeadReceiver | null } | { missing: string } {
  if (value.kind === "nobody") return { to: null };
  if (value.kind === "person") return value.person ? { to: { memberId: value.person } } : { missing: `${text.choosePerson}.` };
  if (value.kind === "team") return value.team ? { to: { teamManagerId: value.team } } : { missing: `${text.chooseTeam}.` };
  return value.evenly.length ? { to: { evenly: value.evenly } } : { missing: text.chooseSome };
}

/** The names of people who were refused, for the message. */
export const namesOf = (ids: string[], { people }: Receivers) => ids.map((id) => people.find((person) => person.id === id)?.name ?? text.someone);

/** Who gets leads: nobody, one person, a team, or several who share them evenly. */
export function ReceiverChoice({ value, onChange, receivers, shared, disabled }: { value: Receiving; onChange: (value: Receiving) => void; receivers: Receivers; /** More than one lead can be shared. */ shared: boolean; disabled?: boolean }) {
  const id = useId();
  const [search, setSearch] = useState("");
  const people = receivers.people.filter(({ active }) => active);
  const kinds: Kind[] = ["nobody", ...(people.length ? (["person"] as const) : []), ...(receivers.managers.length ? (["team"] as const) : []), ...(shared && people.length > 1 ? (["evenly"] as const) : [])];
  const found = people.filter(({ name }) => name.toLowerCase().includes(search.trim().toLowerCase()));
  const options = (list: { id: string; name: string }[]) =>
    list.map((person) => (
      <SelectItem key={person.id} value={person.id}>
        <bdi>{person.name}</bdi>
      </SelectItem>
    ));

  return (
    <fieldset className="min-w-0 space-y-3" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium">{text.label}</legend>
      {kinds.length === 1 && <p className="text-[13px] text-muted-foreground">{text.noPeople}</p>}
      <RadioGroup value={value.kind} onValueChange={(kind) => onChange({ ...value, kind: kind as Kind })} aria-label={text.label}>
        {kinds.map((kind) => (
          <div key={kind} className="flex items-start gap-2.5">
            <RadioGroupItem id={`${id}-${kind}`} value={kind} className="mt-0.5" aria-describedby={text.hints[kind] ? `${id}-${kind}-hint` : undefined} />
            <div className="min-w-0 flex-1 space-y-2">
              <Label htmlFor={`${id}-${kind}`}>{text.kinds[kind]}</Label>
              {text.hints[kind] && (
                <p id={`${id}-${kind}-hint`} className="text-[13px] text-muted-foreground">
                  {text.hints[kind]}
                </p>
              )}
              {value.kind === kind && kind === "person" && (
                <Select value={value.person} onValueChange={(person) => onChange({ ...value, person })}>
                  <SelectTrigger className="w-full" aria-label={text.person}>
                    <SelectValue placeholder={text.choosePerson} />
                  </SelectTrigger>
                  <SelectContent>{options(people)}</SelectContent>
                </Select>
              )}
              {value.kind === kind && kind === "team" && (
                <Select value={value.team} onValueChange={(team) => onChange({ ...value, team })}>
                  <SelectTrigger className="w-full" aria-label={text.team}>
                    <SelectValue placeholder={text.chooseTeam} />
                  </SelectTrigger>
                  <SelectContent>{options(receivers.managers)}</SelectContent>
                </Select>
              )}
              {value.kind === kind && kind === "evenly" && (
                <>
                  {people.length > 8 && <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text.person} aria-label={text.person} autoComplete="off" />}
                  <ul className="max-h-56 divide-y overflow-y-auto rounded-xl border">
                    {found.map((person) => {
                      const on = value.evenly.includes(person.id);
                      return (
                        <li key={person.id}>
                          <Label htmlFor={`${id}-${person.id}`} className="flex items-center gap-3 px-3 py-2.5 font-normal">
                            <Checkbox
                              id={`${id}-${person.id}`}
                              checked={on}
                              disabled={!on && value.evenly.length >= SHARE_MAX}
                              onCheckedChange={(next) => onChange({ ...value, evenly: next === true ? [...value.evenly, person.id] : value.evenly.filter((one) => one !== person.id) })}
                            />
                            {/* As wide as the name, so an Arabic one stands here and not at the far end. */}
                            <bdi className="min-w-0 truncate">{person.name}</bdi>
                          </Label>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </div>
        ))}
      </RadioGroup>
    </fieldset>
  );
}
