import type { VulnerableDiagnostics } from "recheck";
import * as vscode from "vscode";
import { checkRegex } from "./regex";

export const onActiveEvent = () => {
  const editor = vscode.window.activeTextEditor;
  const document = editor?.document;
  if (document === undefined || editor === undefined) {
    vscode.window.showErrorMessage("Please open file");
    return;
  }

  const selectedArea = editor.selection;
  const regex = document.getText(selectedArea);
  if (regex === "") {
    vscode.window.showErrorMessage("Please select regular expression pattern");
    return;
  }

  const diagnostics = checkRegex(regex);

  if (diagnostics.status === "vulnerable") {
    const panel = vscode.window.createWebviewPanel(
      "ReDoS Checker",
      "ReDoS Checker",
      vscode.ViewColumn.Two,
      { enableScripts: false }
    );
    panel.webview.html = panelHtml(diagnostics);
  }

  if (diagnostics.status === "safe") {
    // 通知には固定の文言を表示する
    vscode.window.showInformationMessage(
      "The selected regular expression is safe"
    );
  }

  if (diagnostics.status === "unknown") {
    vscode.window.showErrorMessage("Unknown regular expression pattern");
  }
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const panelHtml = (diagnostics: VulnerableDiagnostics) => {
  const source = escapeHtml(diagnostics.source);
  const flags = escapeHtml(diagnostics.flags);
  const status = escapeHtml(diagnostics.status);
  const complexity = escapeHtml(diagnostics.complexity.summary);
  const attack = escapeHtml(diagnostics.attack.pattern);
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';">
      </head>
      <style>
        .main-grid-container {
          margin: 3rem 0;
          display: grid;
          grid-template-columns: 10rem 1fr;
          gap: 1rem 0px;
        }
        
        .main-grid-item {
          margin: 0;
          padding: 0;
          height: 2rem;
          border-bottom: solid 1px #777;
        }
      </style>      
      <body>
        <h4 style="text-align: center;">ReDoS Checker detect vulnerability</h4>

        <main class="main-grid-container">
          <h4 class="main-grid-item">Input</h4>
          <p class="main-grid-item">/${source}/${flags}</p>

          <h4 class="main-grid-item">Status</h4>
          <p class="main-grid-item">${status}</p>
        
          <h4 class="main-grid-item">Complexity</h4>
          <p class="main-grid-item">${complexity}</p>

          <h4 class="main-grid-item">Attack string</h4>
          <p class="main-grid-item">${attack}</p>

          <h4 class="main-grid-item">JavaScript example</h4>
          <p class="main-grid-item">/${source}/${flags}.test(${attack});</p>
        </main>

        <p>more information: <a target="_blank" href="https://makenowjust-labs.github.io/recheck/playground/">recheck playground</a></p>
      </body>
    </html>
  `;
};
