/**
 * FileオブジェクトからAvatar Report JSONを読み込み
 * @param {File} file 読み込むJSONファイル
 * @returns {Promise<Object>} 読み込んだレポート情報
 */
async function loadReportFile(file) {
  const text = await file.text();
  const data = JSON.parse(text);

  if (!data || typeof data !== "object" || !data.summary) {
    throw new Error("Avatar Report JSONとして認識できません");
  }

  return {
    id: typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
    fileName: file.name,
    label: guessReportLabel(file.name, data),
    data
  };
}

/**
 * ファイル名やレポート内容から比較表示用ラベルを推測
 * @param {string} fileName JSONファイル名
 * @param {Object} data Avatar Report
 * @returns {string} 比較表示用ラベル
 */
function guessReportLabel(fileName, data) {
  const lower = fileName.toLowerCase();
  if (lower.includes("xavatar")) return "XAvatar";
  if (lower.includes("vrm1") || lower.includes("vrm-1") || lower.includes("vrm_1")) return "VRM 1.0";
  if (lower.includes("vrm0") || lower.includes("vrm-0") || lower.includes("vrm_0")) return "VRM 0.x";
  return data?.avatarName || fileName.replace(/\.json$/i, "");
}
