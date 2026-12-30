import { CareersEmail } from "../src/index.js";

export default function CareersSignInCodePreview() {
  return CareersEmail({ kind: "sign_in_code", locale: "en", code: "048213", minutes: 15 });
}
