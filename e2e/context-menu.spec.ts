import { _electron, expect, test } from "@playwright/test";
import type { ElectronApplication, Page } from "@playwright/test";
import {
  downloadAndUnzipVSCode,
  resolveCliArgsFromVSCodeExecutablePath,
} from "@vscode/test-electron";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const COMMAND = "redos-checker-for-vscode";
const VSIX = path.resolve("e2e.vsix");

let executablePath: string;
let extensionsDir: string;
let workDir: string;
let app: ElectronApplication;

// 配布物そのものを検証するため、VSIX をインストールした VS Code を使う
test.beforeAll(async () => {
  test.setTimeout(300_000);
  executablePath = await downloadAndUnzipVSCode("stable");
  extensionsDir = fs.mkdtempSync(path.join(os.tmpdir(), "redos-ext-"));
  const [cli] = resolveCliArgsFromVSCodeExecutablePath(executablePath);
  execFileSync(
    cli,
    [
      `--extensions-dir=${extensionsDir}`,
      `--user-data-dir=${path.join(extensionsDir, "user-data")}`,
      "--install-extension",
      VSIX,
    ],
    { stdio: "inherit", shell: process.platform === "win32" }
  );
});

const openWith = async (
  content: string,
  { trusted = true } = {}
): Promise<Page> => {
  workDir = fs.mkdtempSync(path.join(os.tmpdir(), "redos-e2e-"));
  const folder = path.join(workDir, "workspace");
  fs.mkdirSync(folder);
  const file = path.join(folder, "sample.txt");
  fs.writeFileSync(file, content);

  const userDir = path.join(workDir, "user-data", "User");
  fs.mkdirSync(userDir, { recursive: true });
  fs.writeFileSync(
    path.join(userDir, "settings.json"),
    JSON.stringify({
      // OS 標準のメニューは操作できないため、HTML で描画させる
      "window.menuStyle": "custom",
      "window.titleBarStyle": "custom",
      "workbench.startupEditor": "none",
      "telemetry.telemetryLevel": "off",
      "update.mode": "none",
      "chat.disableAIFeatures": true,
      "security.workspace.trust.startupPrompt": "never",
    })
  );

  app = await _electron.launch({
    executablePath,
    args: [
      "--no-sandbox",
      "--disable-gpu",
      ...(trusted ? ["--disable-workspace-trust"] : []),
      "--skip-welcome",
      "--skip-release-notes",
      `--extensions-dir=${extensionsDir}`,
      `--user-data-dir=${path.join(workDir, "user-data")}`,
      folder,
      file,
    ],
  });
  const page = await app.firstWindow();
  await expect(page.locator(".monaco-editor .view-line").first()).toBeVisible();
  return page;
};

const rightClickSelection = async (page: Page) => {
  const text = page.locator(".monaco-editor .view-line span span").first();
  await text.click();
  await page.keyboard.press("ControlOrMeta+A");
  await expect(
    page.locator(".monaco-editor .selected-text").first()
  ).toBeAttached();
  await text.click({ button: "right" });
};

// 開いた直後のクリックは VS Code に無視されることがあるため、閉じるまで繰り返す
const runFromMenu = async (page: Page) => {
  const item = page.getByRole("menuitem", { name: COMMAND });
  await expect(async () => {
    await item.click({ timeout: 2_000 });
    await expect(item).toHaveCount(0, { timeout: 1_000 });
  }).toPass();
};

test.afterEach(async ({}, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    const page = app?.windows()[0];
    await page?.screenshot({ path: testInfo.outputPath("failure.png") });
  }
  await app?.close();
});

test("vulnerable な正規表現は結果パネルを表示する", async () => {
  const page = await openWith("/^(a+)+$/i");
  await rightClickSelection(page);
  await runFromMenu(page);

  const panel = page
    .frameLocator("iframe.webview")
    .frameLocator("iframe#active-frame");
  await expect(panel.getByText("vulnerable", { exact: true })).toBeVisible();
  await expect(panel.getByText("/^(a+)+$/i", { exact: true })).toBeVisible();
});

test("結果パネルは選択文字列を HTML として解釈しない", async () => {
  const page = await openWith('(a+)+$|<img src="x">');
  await rightClickSelection(page);
  await runFromMenu(page);

  const panel = page
    .frameLocator("iframe.webview")
    .frameLocator("iframe#active-frame");
  await expect(
    panel.getByText('/(a+)+$|<img src="x">/', { exact: true })
  ).toBeVisible();
  await expect(panel.locator("img")).toHaveCount(0);
});

test("safe な正規表現は通知だけを表示する", async () => {
  const page = await openWith("/^a+$/");
  await rightClickSelection(page);
  await runFromMenu(page);

  await expect(
    page.getByText("The selected regular expression is safe").first()
  ).toBeVisible();
  await expect(page.locator("iframe.webview")).toHaveCount(0);
});

test("未選択ならメニューに表示しない", async () => {
  const page = await openWith("/^a+$/");
  await page
    .locator(".monaco-editor .view-line span span")
    .first()
    .click({ button: "right" });

  await expect(page.getByRole("menuitem").first()).toBeVisible();
  await expect(page.getByRole("menuitem", { name: COMMAND })).toHaveCount(0);
});

test("Restricted Mode でも動作する", async () => {
  const page = await openWith("/^(a+)+$/i", { trusted: false });
  await expect(page.getByText("Restricted Mode").first()).toBeVisible();
  await rightClickSelection(page);
  await page.getByRole("menuitem", { name: COMMAND }).click();

  const panel = page
    .frameLocator("iframe.webview")
    .frameLocator("iframe#active-frame");
  await expect(panel.getByText("vulnerable", { exact: true })).toBeVisible();
});
