"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui";

export const PrintButton = ({ children }: { children: string }) => (
  <Button variant="mini" size="sm" onClick={() => window.print()}>
    <Printer aria-hidden />
    {children}
  </Button>
);
