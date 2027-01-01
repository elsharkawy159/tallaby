import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    files: ["**/*.ts", "**/*.tsx"],
    ignores: ["i18n/navigation.ts"],
    rules: {
      semi: ["warn", "always"],
      "@typescript-eslint/no-unused-vars": ["warn", { varsIgnorePattern: "^_", argsIgnorePattern: "^_" }],
      // Links and redirects keep the page's language: Arabic without a prefix, English under /en.
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "next/link", importNames: ["default"], message: "Use Link from @/i18n/navigation so the language is kept." },
            {
              name: "next/navigation",
              importNames: ["redirect", "permanentRedirect", "useRouter", "usePathname"],
              message: "Use @/i18n/navigation so the language is kept.",
            },
          ],
        },
      ],
    },
  },
  { ignores: ["node_modules/**", ".next/**", "next-env.d.ts", "public/widget.js"] },
];

export default eslintConfig;
