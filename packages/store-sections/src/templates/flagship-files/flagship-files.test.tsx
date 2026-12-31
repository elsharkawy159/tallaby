import { DIGITAL_THEMES } from "../digital";
import { FLAGSHIP_THEMES } from "../flagship";
import { testThemeFiles } from "./theme-files.test-lib";

testThemeFiles([...FLAGSHIP_THEMES.map(({ theme }) => theme), ...DIGITAL_THEMES]);
