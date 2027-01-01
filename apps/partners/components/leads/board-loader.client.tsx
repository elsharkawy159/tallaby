"use client";

import dynamic from "next/dynamic";

/** The board, whose Drag & Drop code no other page loads. */
export const LeadsBoard = dynamic(() => import("./board.client").then(({ Board }) => Board));
