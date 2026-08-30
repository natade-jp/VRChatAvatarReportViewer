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

  const note = `<div class="note">Avatar Root名は比較キーから除外します。Entityは先頭レポート固定ではなく、読み込んだ全レポートの候補同士を対応付けます。</div>`;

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
        report => report.data?.vrchat?.physBones || [], scorePhysBone, 0.82, options);
      break;
    case "physbonecolliders":
      body = compareMatchedCollection(reports, "VRC PhysBone Collider", "collider",
        report => report.data?.vrchat?.physBoneColliders || [], scoreCollider, 0.72, options);
      break;
    case "materials":
      body = compareMatchedCollection(reports, "Material", "material",
        report => report.data?.materials || [],
        (_lr, left, _rr, right) => scoreMaterial(left, right), 0.72, options);
      break;
    case "meshes":
      body = compareMeshesAndBlendShapes(reports, options);
      break;
    case "blendshapes":
      body = compareBlendShapes(reports, options);
      break;
    case "all":
      body = [
        compareSummary(reports, options),
        compareVRChat(reports, options),
        compareMatchedCollection(reports, "Material", "material",
          report => report.data?.materials || [],
          (_lr, left, _rr, right) => scoreMaterial(left, right), 0.72, options),
        compareMeshesAndBlendShapes(reports, options)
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
  const scalarKeys = [...new Set(
    reports.flatMap(report =>
      Object.entries(report.data?.summary || {})
        .filter(([, value]) => value == null || typeof value !== "object")
        .map(([key]) => key)
    )
  )].sort();

  const componentTypes = [...new Set(
    reports.flatMap(report =>
      (report.data?.summary?.componentTypes || []).map(item => item.type)
    )
  )].sort();

  const rows = scalarKeys.map(key => ({
    label: key,
    values: reports.map(report => report.data?.summary?.[key])
  }));

  for (const type of componentTypes) {
    rows.push({
      label: `componentTypes.${type}`,
      values: reports.map(report => {
        const item = (report.data?.summary?.componentTypes || []).find(entry => entry.type === type);
        return item?.count ?? 0;
      })
    });
  }

  return renderValueRowsTable("Summary", reports, rows, options);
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
      report => report.data?.vrchat?.physBones || [], scorePhysBone, 0.82, options),
    compareMatchedCollection(reports, "VRC PhysBone Collider", "collider",
      report => report.data?.vrchat?.physBoneColliders || [], scoreCollider, 0.72, options)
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
 * MeshとBlendShapeをまとめて比較
 * @param {Array} reports 比較対象レポート
 * @param {Object} options 比較オプション
 * @returns {string} 表示用HTML
 */
function compareMeshesAndBlendShapes(reports, options) {
  return [
    compareMatchedCollection(reports, "Skinned Mesh", "mesh",
      report => report.data?.skinnedMeshRenderers || [], scoreMesh, 0.62, options),
    compareBlendShapes(reports, options)
  ].join("");
}

/**
 * アバター全体のBlendShapeを名前ベースで比較
 * @param {Array} reports 比較対象レポート
 * @param {Object} options 比較オプション
 * @returns {string} 表示用HTML
 */
function compareBlendShapes(reports, options) {
  const groups = matchCollections(
    reports,
    collectBlendShapes,
    scoreBlendShape,
    1
  );

  if (!groups.length) {
    return '<div class="card"><div class="card-header">BlendShape</div><div class="card-body empty-message">比較対象がありません</div></div>';
  }

  const matched = groups.filter(group => group.items.filter(Boolean).length >= 2).length;
  const allReports = groups.filter(group => group.items.every(Boolean)).length;
  const partial = groups.length - allReports;

  const summary = `<div class="match-summary">
    <span class="match-badge good">複数レポート共通 ${matched}</span>
    <span class="match-badge good">全レポート共通 ${allReports}</span>
    <span class="match-badge ${partial ? "warn" : "good"}">一部のみ ${partial}</span>
  </div>`;

  const body = groups
    .sort((a, b) => matchedEntityLabel("blendshape", reports, a)
      .localeCompare(matchedEntityLabel("blendshape", reports, b), undefined, { sensitivity: "base" }))
    .map(group => {
      const label = matchedEntityLabel("blendshape", reports, group);
      const rows = buildBlendShapeRows(reports, group);
      const table = renderValueRowsTable(label, reports, rows, options, false);
      const present = group.items.filter(Boolean).length;
      const badge = present === reports.length
        ? '<span class="match-badge good">全てに存在</span>'
        : `<span class="match-badge warn">${present}/${reports.length} に存在</span>`;

      return `<details><summary>${escapeHtml(label)} ${badge}</summary><div class="details-content">${table}</div></details>`;
    }).join("");

  return `<div class="card"><div class="card-header">BlendShape <span class="badge">${groups.length}</span></div><div class="card-body">${summary}${body}</div></div>`;
}

/**
 * BlendShape比較用の行を生成
 * @param {Array} reports 比較対象レポート
 * @param {Object} group BlendShape対応付けグループ
 * @returns {Array<Object>} 比較行
 */
function buildBlendShapeRows(reports, group) {
  const value = (item, getter) => item ? getter(item) : undefined;

  const rows = [
    {
      label: "存在",
      values: group.items.map(item => item ? "あり" : "なし")
    },
    {
      label: "Mesh",
      values: group.items.map(item => value(item, shape => shape.sourceMeshPath || shape.sourceMeshName))
    },
    {
      label: "実際の名前",
      values: group.items.map(item => value(item, shape => shape.name))
    },
    {
      label: "currentWeight",
      values: group.items.map(item => value(item, shape => shape.currentWeight))
    },
    {
      label: "frameCount",
      values: group.items.map(item => value(item, shape => shape.frameCount))
    }
  ];

  const maxFrames = Math.max(0, ...group.items.map(item => item?.frames?.length || 0));
  for (let frameIndex = 0; frameIndex < maxFrames; frameIndex++) {
    const prefix = `frames[${frameIndex}]`;
    for (const field of [
      "weight",
      "affectedVertexCount",
      "affectedNormalCount",
      "affectedTangentCount",
      "maxVertexDelta",
      "averageAffectedVertexDelta",
      "maxNormalDelta",
      "maxTangentDelta",
      "hasNormalDelta",
      "hasTangentDelta"
    ]) {
      rows.push({
        label: `${prefix}.${field}`,
        values: group.items.map(item => item?.frames?.[frameIndex]?.[field])
      });
    }
  }

  return rows;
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
      normalizeComparableObject(reports[index], prepareEntityForComparison(type, reports[index], item), options));
    const flat = normalized.map(item => flattenObject(item || {}));
    const keys = [...new Set(flat.flatMap(item => Object.keys(item)))].sort();

    const badge = score == null
      ? '<span class="match-badge bad">対応候補なし</span>'
      : `<span class="match-badge ${score >= .9 ? "good" : "warn"}">Match ${Math.round(score * 100)}%</span>`;

    const table = renderComparisonTable(label, reports, keys,
      (reportIndex, key) => flat[reportIndex][key], options, false);

    return `<details><summary>${escapeHtml(label)} ${badge}</summary><div class="details-content">${table}</div></details>`;
  }).join("");

  return `<div class="card"><div class="card-header">${escapeHtml(title)} <span class="badge">${groups.length}</span></div><div class="card-body">${summary}${body}</div></div>`;
}

/**
 * Entity種別固有の比較補助情報を追加
 * @param {string} type Entity種別
 * @param {Object} report Avatar Report
 * @param {Object|null} item Entity
 * @returns {Object|null} 比較用Entity
 */
function prepareEntityForComparison(type, report, item) {
  if (!item) return null;

  const copy = typeof structuredClone === "function"
    ? structuredClone(item)
    : JSON.parse(JSON.stringify(item));

  if (type === "collider") {
    copy.effectiveBonePath = effectiveColliderBonePath(report, item);
  }

  if (type === "mesh") {
    copy.relativePath = normalizeHierarchyPath(report, item.path);
  }

  if (type === "physbone") {
    copy.relativeGameObjectPath = normalizeHierarchyPath(report, item.gameObjectPath);
  }

  return copy;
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
 * 値配列から共通比較テーブルを生成
 * @param {string} title 比較タイトル
 * @param {Array} reports 比較対象レポート
 * @param {Array<Object>} rows 比較行
 * @param {Object} options 比較オプション
 * @param {boolean} wrapCard Cardで囲むか
 * @returns {string} 表示用HTML
 */
function renderValueRowsTable(title, reports, rows, options, wrapCard = true) {
  const renderedRows = [];

  for (const row of rows) {
    const normalized = row.values.map(stableStringify);
    const same = normalized.every(value => value === normalized[0]);

    if (options.differencesOnly && same) continue;

    renderedRows.push(`<tr>
      <th>${escapeHtml(row.label)}</th>
      ${row.values.map(value => `<td class="${same ? "same" : "changed"}">${escapeHtml(formatValue(value))}</td>`).join("")}
    </tr>`);
  }

  const table = renderedRows.length
    ? `<table class="compare-table"><thead><tr><th>Property</th>${reports.map(report => `<th>${escapeHtml(report.label)}</th>`).join("")}</tr></thead><tbody>${renderedRows.join("")}</tbody></table>`
    : '<div class="empty-message">差分はありません</div>';

  return wrapCard
    ? `<div class="card"><div class="card-header">${escapeHtml(title)}</div><div class="card-body">${table}</div></div>`
    : table;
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
  const rows = keys.map(key => ({
    label: key,
    values: reports.map((_, index) => valueGetter(index, key))
  }));
  return renderValueRowsTable(title, reports, rows, options, wrapCard);
}
