"use client";

import { CalendarRange, X } from "lucide-react";

import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover";

import { filterButton } from "./choice-filter.client";
import { date } from "./format";

/** A day range (`YYYY-MM-DD`, Cairo days as the page reads them). */
export function DateRangeFilter({
  title,
  from,
  to,
  onChange,
}: {
  title: string;
  from: string | undefined;
  to: string | undefined;
  onChange: (range: { from: string | null; to: string | null }) => void;
}) {
  const isActive = Boolean(from || to);
  const summary = from && to
    ? `${date(from)} – ${date(to)}`
    : from
      ? `From ${date(from)}`
      : to
        ? `Until ${date(to)}`
        : null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="neutral" size="sm" className={filterButton(isActive)}>
          <CalendarRange aria-hidden />
          <span className="shrink-0">{title}{summary && ":"}</span>
          {summary && <span className="truncate font-semibold">{summary}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 space-y-3" align="start">
        <div className="space-y-1.5">
          <Label htmlFor={`${title}-from`}>From</Label>
          <Input
            id={`${title}-from`}
            type="date"
            value={from ?? ""}
            max={to || undefined}
            onChange={(event) =>
              onChange({ from: event.target.value || null, to: to ?? null })
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${title}-to`}>To</Label>
          <Input
            id={`${title}-to`}
            type="date"
            value={to ?? ""}
            min={from || undefined}
            onChange={(event) =>
              onChange({ from: from ?? null, to: event.target.value || null })
            }
          />
        </div>
        {isActive && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => onChange({ from: null, to: null })}
          >
            <X className="mr-2 h-4 w-4" />
            Clear dates
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
