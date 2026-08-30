const state = {
  reports: [],
  selectedReportId: null,
  mode: "viewer",
  viewerSection: "summary"
};

const fileInput = document.getElementById("fileInput");
const clearButton = document.getElementById("clearButton");
const dropZone = document.getElementById("dropZone");
const reportList = document.getElementById("reportList");
const contentView = document.getElementById("contentView");
const statusBar = document.getElementById("statusBar");
const viewerNavPanel = document.getElementById("viewerNavPanel");
const compareOptionsPanel = document.getElementById("compareOptionsPanel");
const differencesOnly = document.getElementById("differencesOnly");
const includeRawProperties = document.getElementById("includeRawProperties");
const compareCategory = document.getElementById("compareCategory");

/**
 * JSONファイル一覧を読み込み
 * @param {FileList|File[]} files 読み込むファイル一覧
 * @returns {Promise<void>}
 */
async function addFiles(files) {
  const jsonFiles = [...files].filter(file => file.name.toLowerCase().endsWith(".json"));

  for (const file of jsonFiles) {
    try {
      const report = await loadReportFile(file);
      state.reports.push(report);
      state.selectedReportId ??= report.id;
      setStatus(`${file.name} を読み込みました`);
    } catch (error) {
      setStatus(`${file.name} の読み込みに失敗: ${error.message}`);
    }
  }

  renderApp();
}

/**
 * Status Barへメッセージを表示
 * @param {string} message 表示するメッセージ
 * @returns {void}
 */
function setStatus(message) {
  statusBar.textContent = message || "";
}

/**
 * 現在選択されているレポートを取得
 * @returns {Object|null} 選択中レポート
 */
function getSelectedReport() {
  return state.reports.find(report => report.id === state.selectedReportId) || null;
}

/**
 * アプリ全体を再描画
 * @returns {void}
 */
function renderApp() {
  renderReportList();

  viewerNavPanel.classList.toggle("hidden", state.mode !== "viewer");
  compareOptionsPanel.classList.toggle("hidden", state.mode !== "compare");

  document.querySelectorAll(".mode-button").forEach(button => {
    button.classList.toggle("active", button.dataset.mode === state.mode);
  });

  document.querySelectorAll("#viewerNav button").forEach(button => {
    button.classList.toggle("active", button.dataset.section === state.viewerSection);
  });

  if (state.mode === "viewer") {
    contentView.innerHTML = renderViewerSection(getSelectedReport(), state.viewerSection);
  } else {
    contentView.innerHTML = renderComparison(
      state.reports,
      compareCategory.value,
      {
        differencesOnly: differencesOnly.checked,
        includeRawProperties: includeRawProperties.checked
      }
    );
  }
}

/**
 * レポート一覧を再描画
 * @returns {void}
 */
function renderReportList() {
  if (state.reports.length === 0) {
    reportList.className = "report-list empty-message";
    reportList.textContent = "JSONを読み込んでください";
    return;
  }

  reportList.className = "report-list";
  reportList.innerHTML = state.reports.map(report => `
    <div class="report-item ${report.id === state.selectedReportId ? "active" : ""}" data-report-id="${escapeHtml(report.id)}">
      <strong>${escapeHtml(report.label)}</strong>
      <span>${escapeHtml(report.fileName)}</span>
    </div>`).join("");

  reportList.querySelectorAll(".report-item").forEach(item => {
    item.addEventListener("click", () => {
      state.selectedReportId = item.dataset.reportId;
      renderApp();
    });
  });
}

fileInput.addEventListener("change", async event => {
  await addFiles(event.target.files);
  fileInput.value = "";
});

clearButton.addEventListener("click", () => {
  state.reports = [];
  state.selectedReportId = null;
  setStatus("");
  renderApp();
});

dropZone.addEventListener("dragover", event => {
  event.preventDefault();
  dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", async event => {
  event.preventDefault();
  dropZone.classList.remove("dragover");
  await addFiles(event.dataTransfer.files);
});

document.querySelectorAll(".mode-button").forEach(button => {
  button.addEventListener("click", () => {
    state.mode = button.dataset.mode;
    renderApp();
  });
});

document.querySelectorAll("#viewerNav button").forEach(button => {
  button.addEventListener("click", () => {
    state.viewerSection = button.dataset.section;
    renderApp();
  });
});

differencesOnly.addEventListener("change", renderApp);
includeRawProperties.addEventListener("change", renderApp);
compareCategory.addEventListener("change", renderApp);

renderApp();
