"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const test_1 = require("@playwright/test");
const test_electron_1 = require("@vscode/test-electron");
const node_child_process_1 = require("node:child_process");
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const COMMAND = "redos-checker-for-vscode";
const VSIX = path.resolve("e2e.vsix");
let executablePath;
let extensionsDir;
let workDir;
let app;
// 配布物そのものを検証するため、VSIX をインストールした VS Code を使う
test_1.test.beforeAll(async () => {
    test_1.test.setTimeout(300_000);
    executablePath = await (0, test_electron_1.downloadAndUnzipVSCode)("stable");
    extensionsDir = fs.mkdtempSync(path.join(os.tmpdir(), "redos-ext-"));
    const [cli] = (0, test_electron_1.resolveCliArgsFromVSCodeExecutablePath)(executablePath);
    (0, node_child_process_1.execFileSync)(cli, [
        `--extensions-dir=${extensionsDir}`,
        `--user-data-dir=${path.join(extensionsDir, "user-data")}`,
        "--install-extension",
        VSIX,
    ], { stdio: "inherit", shell: process.platform === "win32" });
});
const openWith = async (content) => {
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), "redos-e2e-"));
    const file = path.join(workDir, "sample.txt");
    fs.writeFileSync(file, content);
    const userDir = path.join(workDir, "user-data", "User");
    fs.mkdirSync(userDir, { recursive: true });
    fs.writeFileSync(path.join(userDir, "settings.json"), JSON.stringify({
        // OS 標準のメニューは操作できないため、HTML で描画させる
        "window.menuStyle": "custom",
        "window.titleBarStyle": "custom",
        "workbench.startupEditor": "none",
        "telemetry.telemetryLevel": "off",
        "update.mode": "none",
        "chat.disableAIFeatures": true,
    }));
    app = await test_1._electron.launch({
        executablePath,
        args: [
            "--no-sandbox",
            "--disable-gpu",
            "--disable-workspace-trust",
            "--skip-welcome",
            "--skip-release-notes",
            `--extensions-dir=${extensionsDir}`,
            `--user-data-dir=${path.join(workDir, "user-data")}`,
            file,
        ],
    });
    const page = await app.firstWindow();
    await (0, test_1.expect)(page.locator(".monaco-editor .view-line").first()).toBeVisible();
    return page;
};
const rightClickSelection = async (page) => {
    const text = page.locator(".monaco-editor .view-line span span").first();
    await text.click();
    await page.keyboard.press("ControlOrMeta+A");
    await (0, test_1.expect)(page.locator(".monaco-editor .selected-text").first()).toBeAttached();
    await text.click({ button: "right" });
};
test_1.test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
        const page = app?.windows()[0];
        await page?.screenshot({ path: testInfo.outputPath("failure.png") });
    }
    await app?.close();
});
(0, test_1.test)("vulnerable な正規表現は結果パネルを表示する", async () => {
    const page = await openWith("/^(a+)+$/i");
    await rightClickSelection(page);
    await page.getByRole("menuitem", { name: COMMAND }).click();
    const panel = page
        .frameLocator("iframe.webview")
        .frameLocator("iframe#active-frame");
    await (0, test_1.expect)(panel.getByText("vulnerable", { exact: true })).toBeVisible();
    await (0, test_1.expect)(panel.getByText("/^(a+)+$/i", { exact: true })).toBeVisible();
});
(0, test_1.test)("結果パネルは選択文字列を HTML として解釈しない", async () => {
    const page = await openWith('(a+)+$|<img src="x">');
    await rightClickSelection(page);
    await page.getByRole("menuitem", { name: COMMAND }).click();
    const panel = page
        .frameLocator("iframe.webview")
        .frameLocator("iframe#active-frame");
    await (0, test_1.expect)(panel.getByText('/(a+)+$|<img src="x">/', { exact: true })).toBeVisible();
    await (0, test_1.expect)(panel.locator("img")).toHaveCount(0);
});
(0, test_1.test)("safe な正規表現は通知だけを表示する", async () => {
    const page = await openWith("/^a+$/");
    await rightClickSelection(page);
    await page.getByRole("menuitem", { name: COMMAND }).click();
    await (0, test_1.expect)(page.getByText("The selected regular expression is safe").first()).toBeVisible();
    await (0, test_1.expect)(page.locator("iframe.webview")).toHaveCount(0);
});
(0, test_1.test)("未選択ならメニューに表示しない", async () => {
    const page = await openWith("/^a+$/");
    await page
        .locator(".monaco-editor .view-line span span")
        .first()
        .click({ button: "right" });
    await (0, test_1.expect)(page.getByRole("menuitem").first()).toBeVisible();
    await (0, test_1.expect)(page.getByRole("menuitem", { name: COMMAND })).toHaveCount(0);
});
//# sourceMappingURL=context-menu.spec.js.map