import { CLASSIC_KEY } from "../classic";
import { CODE_TEMPLATES } from "../catalog";
import { testThemeFiles } from "./theme-files.test-lib";

testThemeFiles(CODE_TEMPLATES.filter((theme) => theme.key !== CLASSIC_KEY));
