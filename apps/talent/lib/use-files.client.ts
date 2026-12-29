"use client";

import { useState } from "react";
import { TALENT_FILE_BUCKET, talentFileProblem, type TalentFile } from "@workspace/lib/freelancers";
import { checkFile, signFile } from "@/actions/files";
import type { ActionError } from "./own-action.types";
import { put } from "./upload-image.client";

export type PickedFile = { key: string; name: string; /** 0 to 1. */ progress: number; /** Null until the server has read it. */ file: TalentFile | null };
export type FileProblem = { problem: "type" | "size" | "too_many" | ActionError; name: string };

let picked = 0;

/** Private files of a message, a job or a proposal while they upload. */
export function useFiles(saved: TalentFile[], max: number) {
  const [files, setFiles] = useState<PickedFile[]>(() => saved.map((file) => ({ key: file.id, name: file.name, progress: 1, file })));
  const [problem, setProblem] = useState<FileProblem | null>(null);
  const change = (key: string, next: Partial<PickedFile>) => setFiles((all) => all.map((one) => (one.key === key ? { ...one, ...next } : one)));
  const remove = (key: string) => setFiles((all) => all.filter((one) => one.key !== key));

  const upload = async (source: File, key: string) => {
    const fail = (why: FileProblem["problem"]) => {
      remove(key);
      setProblem({ problem: why, name: source.name });
    };
    try {
      const signed = await signFile({ name: source.name, type: source.type, size: source.size });
      if (signed.error !== null) return fail(signed.error);
      await put(TALENT_FILE_BUCKET, signed.path, signed.token, source, (progress) => change(key, { progress }));
      const checked = await checkFile(signed.id);
      if (checked.error !== null) return fail(checked.error);
      change(key, { file: checked.file, name: checked.file.name, progress: 1 });
    } catch {
      fail("upload_failed");
    }
  };

  return {
    files,
    problem,
    max,
    ids: files.flatMap(({ file }) => file?.id ?? []),
    uploading: files.some(({ file }) => file === null),
    add(chosen: File[]) {
      const room = Math.max(0, max - files.length);
      const wrong = chosen.map((file) => ({ file, problem: talentFileProblem(file) })).find((one) => one.problem);
      const batch = chosen.filter((file) => !talentFileProblem(file)).slice(0, room);
      setProblem(wrong ? { problem: wrong.problem!, name: wrong.file.name } : chosen.length > room ? { problem: "too_many", name: "" } : null);
      const started = batch.map((source) => ({ source, key: `new-${++picked}` }));
      setFiles((all) => [...all, ...started.map(({ source, key }) => ({ key, name: source.name, progress: 0, file: null }))]);
      for (const { source, key } of started) void upload(source, key);
    },
    remove,
    clear() {
      setFiles([]);
      setProblem(null);
    },
  };
}

export type Files = ReturnType<typeof useFiles>;
