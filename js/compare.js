/**
 * 指定カテゴリで複数レポートを比較
 * @param {Array} reports 比較対象レポート
 * @param {string} category 比較カテゴリ
 * @param {Object} options 比較オプション
 * @returns {string} 表示用HTML
 */
function renderComparison(reports, category, options) {
  if (!reports || reports.length < 2) {
    return '<div class="empty-message">比較するには2つ以上のJSONを読み込んでください</div>';
  }

  const note = `<div class="note">Avatar Root名は比較キーから除外します。PhysBone / Collider / Material / Meshは完全一致だけではなく、内容から同一候補を対応付けます。</div>`;

  let body = "";
  switch (category) {
    case "summary":
      body = compareSummary(reports, options);
      break;
    case "vrchat":
      body = compareVRChat(reports, options);
      break;
    case "physbones":
      body = compareMatchedCollection(reports, "VRC PhysBone", "physbone",
        report => report.data?.vrchat?.physBones || [], scorePhysBone, 0.8, options);
      break;
    case "physbonecolliders":
      body = compareMatchedCollection(reports, "VRC PhysBone Collider", "collider",
        report => report.data?.vrchat?.physBoneColliders || [], scoreCollider, 0.78, options);
      break;
    case "materials":
      body = compareMatchedCollection(reports, "Material", "material",
        report => report.data?.materials || [],
        (_lr, left, _rr, right) => scoreMaterial(left, right), 0.72, options);
      break;
    case "meshes":
      body = compareMatchedCollection(reports, "Skinned Mesh", "mesh",
        report => report.data?.skinnedMeshRenderers || [], scoreMesh, 0.62, options);
      break;
    case "all":
      body = [
        compareSummary(reports, options),
        compareVRChat(reports, options),
        compareMatchedCollection(reports, "Material", "material",
          report => report.data?.materials || [],
          (_lr, left, _rr, right) => scoreMaterial(left, right), 0.72, options),
        compareMatchedCollection(reports, "Skinned Mesh", "mesh",
          report => report.data?.skinnedMeshRenderers || [], scoreMesh, 0.62, options)
      ].join("");
      break;
    default:
      body = '<div class="empty-message">比較カテゴリが不明です</div>';
  }

  return note + body;
}

/**
 * Summaryを複数レポート間で比較
 * @param {Array} reports 比較対象レポート
 * @param {Object} options 比較オプション
 * @returns {string} 表示用HTML
 */
function compareSummary(reports, options) {
  const normalized = reports.map(report => normalizeSummary(report.data?.summary || {}));
  const flattened = normalized.map(flattenObject);
  const keys = [...new Set(flattened.flatMap(item => Object.keys(item)))].sort();

  return renderComparisonTable("Summary", reports, keys,
    (reportIndex, key) => flattened[reportIndex][key], options);
}

/**
 * Summaryの配列を意味的なキーへ正規化
 * @param {Object} summary Summary
 * @returns {Object} 正規化済みSummary
 */
function normalizeSummary(summary) {
  const copy = JSON.parse(JSON.stringify(summary || {}));
  if (Array.isArray(copy.componentTypes)) {
    const map = {};
    for (const item of copy.componentTypes) {
      map[item.type || "Unknown"] = item.count;
    }
    copy.componentTypes = map;
  }
  return copy;
}

/**
 * VRChat専用情報を比較
 * @param {Array} reports 比較対象レポート
 * @param {Object} options 比較オプション
 * @returns {string} 表示用HTML
 */
function compareVRChat(reports, options) {
  return [
    compareDescriptors(reports, options),
    compareMatchedCollection(reports, "VRC PhysBone", "physbone",
      report => report.data?.vrchat?.physBones || [], scorePhysBone, 0.8, options),
    compareMatchedCollection(reports, "VRC PhysBone Collider", "collider",
      report => report.data?.vrchat?.physBoneColliders || [], scoreCollider, 0.78, options)
  ].join("");
}

/**
 * Avatar Descriptorをレポート単位で比較
 * @param {Array} reports 比較対象レポート
 * @param {Object} options 比較オプション
 * @returns {string} 表示用HTML
 */
function compareDescriptors(reports, options) {
  const descriptors = reports.map(report => (report.data?.vrchat?.avatarDescriptors || [])[0] || null);
  const normalized = descriptors.map((descriptor, index) =>
    normalizeComparableObject(reports[index], descriptor, options));
  const flat = normalized.map(item => flattenObject(item || {}));
  const keys = [...new Set(flat.flatMap(item => Object.keys(item)))].sort();

  return renderComparisonTable("VRC Avatar Descriptor", reports, keys,
    (reportIndex, key) => flat[reportIndex][key], options);
}

/**
 * 対応付けを行ったEntity Collectionを比較
 * @param {Array} reports 比較対象レポート
 * @param {string} title セクション名
 * @param {string} type Entity種別
 * @param {Function} collectionSelector 配列取得関数
 * @param {Function} scorer 類似度計算関数
 * @param {number} threshold 対応付け最低類似度
 * @param {Object} options 比較オプション
 * @returns {string} 表示用HTML
 */
function compareMatchedCollection(reports, title, type, collectionSelector, scorer, threshold, options) {
  const groups = matchCollections(reports, collectionSelector, scorer, threshold);

  if (!groups.length) {
    return `<div class="card"><div class="card-header">${escapeHtml(title)}</div><div class="card-body empty-message">比較対象がありません</div></div>`;
  }

  const matched = groups.filter(group => group.items.filter(Boolean).length >= 2).length;
  const unmatched = groups.length - matched;

  const summary = `<div class="match-summary">
    <span class="match-badge good">対応付け ${matched}</span>
    <span class="match-badge ${unmatched ? "warn" : "good"}">単独 ${unmatched}</span>
  </div>`;

  const body = groups.map(group => {
    const label = matchedEntityLabel(type, reports, group);
    const score = averageMatchScore(group);
    const normalized = group.items.map((item, index) =>
      normalizeComparableObject(reports[index], item, options));
    const flat = normalized.map(item => flattenObject(item || {}));
    const keys = [...new Set(flat.flatMap(item => Object.keys(item)))].sort();

    const badge = score == null
      ? '<span class="match-badge bad">対応候補なし</span>'
      : `<span class="match-badge ${score >= .9 ? "good" : "warn"}">Match ${Math.round(score * 100)}%</span>`;

    const table = renderComparisonTable(label, reports, keys,
      (reportIndex, key) => flat[reportIndex][key], options, false);

    return `<details open><summary>${escapeHtml(label)} ${badge}</summary><div class="details-content">${table}</div></details>`;
  }).join("");

  return `<div class="card"><div class="card-header">${escapeHtml(title)} <span class="badge">${groups.length}</span></div><div class="card-body">${summary}${body}</div></div>`;
}

/**
 * 比較前にRoot固有Pathや順不同配列を正規化
 * @param {Object} report Avatar Report
 * @param {*} value 比較対象
 * @param {Object} options 比較オプション
 * @returns {*} 正規化済みObject
 */
function normalizeComparableObject(report, value, options) {
  if (value == null) return null;
  const copy = typeof structuredClone === "function"
    ? structuredClone(value)
    : JSON.parse(JSON.stringify(value));

  if (!options.includeRawProperties && copy && typeof copy === "object") {
    delete copy.rawProperties;
  }

  return normalizeNode(report, copy, "");
}

/**
 * Objectを再帰的に比較用へ正規化
 * @param {Object} report Avatar Report
 * @param {*} value 対象値
 * @param {string} keyName 現在のProperty名
 * @returns {*} 正規化済み値
 */
function normalizeNode(report, value, keyName) {
  if (typeof value === "string") {
    const key = keyName.toLowerCase();

    if (key.includes("path") || key.includes("hierarchypath")) {
      return normalizeHierarchyPath(report, value);
    }

    return value;
  }

  if (value == null || typeof value !== "object") return value;

  if (Array.isArray(value)) {
    const normalized = value.map(item => normalizeNode(report, item, keyName));

    if (["bones", "materials", "colliders", "shaderkeywords"].includes(keyName.toLowerCase())) {
      return normalized.sort((a, b) => stableStringify(a).localeCompare(stableStringify(b)));
    }
    return normalized;
  }

  const output = {};
  for (const [key, item] of Object.entries(value)) {
    output[key] = normalizeNode(report, item, key);
  }

  if (output.objectReference?.hierarchyPath) {
    output.objectReference.hierarchyPath =
      normalizeHierarchyPath(report, output.objectReference.hierarchyPath);
  }

  return output;
}

/**
 * 共通比較テーブルを生成
 * @param {string} title 比較タイトル
 * @param {Array} reports 比較対象レポート
 * @param {Array<string>} keys 比較Property一覧
 * @param {Function} valueGetter 値取得関数
 * @param {Object} options 比較オプション
 * @param {boolean} wrapCard Cardで囲むか
 * @returns {string} 表示用HTML
 */
function renderComparisonTable(title, reports, keys, valueGetter, options, wrapCard = true) {
  const rows = [];

  for (const key of keys) {
    const values = reports.map((_, index) => valueGetter(index, key));
    const normalized = values.map(stableStringify);
    const same = normalized.every(value => value === normalized[0]);

    if (options.differencesOnly && same) continue;

    rows.push(`<tr>
      <th>${escapeHtml(key)}</th>
      ${values.map(value => `<td class="${same ? "same" : "changed"}">${escapeHtml(formatValue(value))}</td>`).join("")}
    </tr>`);
  }

  const table = rows.length
    ? `<table class="compare-table"><thead><tr><th>Property</th>${reports.map(report => `<th>${escapeHtml(report.label)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`
    : '<div class="empty-message">差分はありません</div>';

  return wrapCard
    ? `<div class="card"><div class="card-header">${escapeHtml(title)}</div><div class="card-body">${table}</div></div>`
    : table;
}
