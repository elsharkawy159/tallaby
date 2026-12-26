"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Laptop, Moon, Sun } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";

const noSubscription = () => () => {};

const ThemeSwitcher = () => {
  // False on the server and while hydrating: only the browser knows the theme.
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
  const { theme, setTheme, resolvedTheme } = useTheme();

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" className="size-9" disabled aria-hidden>
        <Sun className="text-muted-foreground" />
      </Button>
    );
  }

  const triggerIcon =
    theme === "system" ? (
      <Laptop className="text-muted-foreground" />
    ) : resolvedTheme === "dark" ? (
      <Moon className="text-muted-foreground" />
    ) : (
      <Sun className="text-muted-foreground" />
    );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label="Toggle theme"
        >
          {triggerIcon}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          <DropdownMenuRadioItem className="flex gap-2" value="light">
            <Sun className="text-muted-foreground" />
            <span>Light</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem className="flex gap-2" value="dark">
            <Moon className="text-muted-foreground" />
            <span>Dark</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem className="flex gap-2" value="system">
            <Laptop className="text-muted-foreground" />
            <span>System</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export { ThemeSwitcher };
