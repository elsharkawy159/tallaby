import type { NextRequest } from "next/server";
import { listTalentChats } from "@workspace/lib/freelancers/server";
import { privateJson } from "@/lib/private-json.server";

/** The person's conversations; `q` searches names and messages. */
export const GET = (request: NextRequest) => privateJson("chat list", (userId) => listTalentChats(userId, request.nextUrl.searchParams.get("q") ?? ""));
