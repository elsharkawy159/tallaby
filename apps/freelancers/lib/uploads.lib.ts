import type { ActionError } from "./own-action.types";

/** The pictures of one form field while they upload. Pure; `use-uploads.client.ts` does the work. */
export type Upload = {
  key: string;
  /** Where it is stored; null while it uploads. */
  path: string | null;
  /** The picked file, shown until the page is opened again; null for a picture saved earlier. */
  preview: string | null;
  /** 0 to 1. */
  progress: number;
};

export type UploadProblem = "type" | "size" | "too_many" | ActionError;
export type UploadsState = { uploads: Upload[]; problem: { problem: UploadProblem; name: string } | null };

export type UploadsAction =
  | { type: "started"; uploads: { key: string; preview: string }[] }
  | { type: "progress"; key: string; progress: number }
  | { type: "stored"; key: string; path: string; /** The field holds one picture, so this one replaces the older ones. */ single: boolean }
  | { type: "failed"; key: string; problem: UploadProblem; name: string }
  | { type: "refused"; problem: UploadProblem }
  | { type: "removed"; key: string };

export const savedUploads = (paths: string[]): UploadsState => ({ uploads: paths.map((path) => ({ key: path, path, preview: null, progress: 1 })), problem: null });

export const storedPaths = ({ uploads }: UploadsState): string[] => uploads.flatMap((upload) => upload.path ?? []);

/** How many more pictures the field takes. One that holds a single picture always takes a replacement. */
export const roomFor = ({ uploads }: UploadsState, max: number): number => (max === 1 ? 1 : Math.max(0, max - uploads.length));

export function uploadsReducer(state: UploadsState, action: UploadsAction): UploadsState {
  const change = (key: string, next: Partial<Upload>) => state.uploads.map((upload) => (upload.key === key ? { ...upload, ...next } : upload));
  const without = (key: string) => state.uploads.filter((upload) => upload.key !== key);
  switch (action.type) {
    case "started":
      return { uploads: [...state.uploads, ...action.uploads.map((upload) => ({ ...upload, path: null, progress: 0 }))], problem: null };
    case "progress":
      return { ...state, uploads: change(action.key, { progress: action.progress }) };
    case "stored": {
      const at = state.uploads.findIndex((upload) => upload.key === action.key);
      const uploads = change(action.key, { path: action.path, progress: 1 });
      return { ...state, uploads: action.single && at > 0 ? uploads.slice(at) : uploads };
    }
    case "failed":
      return { uploads: without(action.key), problem: { problem: action.problem, name: action.name } };
    case "refused":
      return { ...state, problem: { problem: action.problem, name: "" } };
    case "removed":
      return { uploads: without(action.key), problem: null };
  }
}
