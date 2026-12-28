import * as assert from "assert";
import { checkRegex, parseRegex } from "../regex";

suite("parseRegex", () => {
  const cases: [string, string, string][] = [
    ["^(a+)+$", "^(a+)+$", ""],
    ["/^(a+)+$/", "^(a+)+$", ""],
    ["/^(a+)+$/gi", "^(a+)+$", "gi"],
    ["  /a/i\n", "a", "i"],
    ["/a\\/b/", "a\\/b", ""],
    ["/api/users", "/api/users", ""],
    ["/a/gg", "/a/gg", ""],
    ["//", "//", ""],
    ["/", "/", ""],
    [" a ", " a ", ""],
  ];
  for (const [input, source, flags] of cases) {
    test(JSON.stringify(input), () => {
      assert.deepStrictEqual(parseRegex(input), { source, flags });
    });
  }
});

suite("checkRegex", () => {
  const cases: [string, string][] = [
    ["^(a+)+$", "vulnerable"],
    ["/^(a+)+$/", "vulnerable"],
    ["/^(a+)+$/i", "vulnerable"],
    ["/^(a+)+$/d", "vulnerable"],
    ["/^(a|A)*$/", "safe"],
    ["/^(a|A)*$/i", "vulnerable"],
    ["/^a+$/", "safe"],
    ["/(a/", "unknown"],
  ];
  for (const [input, status] of cases) {
    test(`${input} is ${status}`, () => {
      assert.strictEqual(checkRegex(input).status, status);
    });
  }
});
