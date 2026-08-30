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

  switch (category) {
    case "summary":
      return compareSummary(reports, options);
    case "vrchat":
      return compareVRChat(reports, options);
    case "physbones":
      return compareEntityCollection(
        reports,
        "VRC PhysBone",
        report => report.data?.vrchat?.physBones || [],
        item => item.gameObjectPath || propertyNodeValue(item.rootTransform) || ""
      , options);
    case "physbonecolliders":
      return compareEntityCollection(
        reports,
        "VRC PhysBone Collider",
        report => report.data?.vrchat?.physBoneColliders || [],
        item => item.gameObjectPath || propertyNodeValue(item.rootTransform) || ""
      , options);
    case "materials":
      return compareEntityCollection(
        reports,
        "Material",
        report => report.data?.materials || [],
        item => item.assetPath || item.name || item.shaderName || ""
      , options);
    case "meshes":
      return compareEntityCollection(
        reports,
        "Skinned Mesh",
        report => report.data?.skinnedMeshes || [],
        item => item.gameObjectPath || item.path || item.mesh?.name || ""
      , options);
    case "all":
      return [
        compareSummary(reports, options),
        compareVRChat(reports, options),
        compareEntityCollection(
          reports,
          "Material",
          report => report.data?.materials || [],
          item => item.assetPath || item.name || item.shaderName || "",
          options
        ),
        compareEntityCollection(
          reports,
          "Skinned Mesh",
          report => report.data?.skinnedMeshes || [],
          item => item.gameObjectPath || item.path || item.mesh?.name || "",
          options
        )
      ].join("");
    default:
      return '<div class="empty-message">比較カテゴリが不明です</div>';
  }
}

/**
 * Summaryを複数レポート間で比較
 * @param {Array} reports 比較対象レポート
 * @param {Object} options 比較オプション
 * @returns {string} 表示用HTML
 */
function compareSummary(reports, options) {
  const flattened = reports.map(report => flattenObject(report.data?.summary || {}));
  const keys = [...new Set(flattened.flatMap(item => Object.keys(item)))].sort();

  return renderComparisonTable("Summary", reports, keys, (reportIndex, key) => {
    return flattened[reportIndex][key];
  }, options);
}

/**
 * VRChat専用情報を比較
 * @param {Array} reports 比較対象レポート
 * @param {Object} options 比較オプション
 * @returns {string} 表示用HTML
 */
function compareVRChat(reports, options) {
  const descriptors = compareEntityCollection(
    reports,
    "VRC Avatar Descriptor",
    report => report.data?.vrchat?.avatarDescriptors || [],
    item => item.gameObjectPath || item.type || "Avatar Descriptor",
    options
  );

  const physBones = compareEntityCollection(
    reports,
    "VRC PhysBone",
    report => report.data?.vrchat?.physBones || [],
    item => item.gameObjectPath || propertyNodeValue(item.rootTransform) || "PhysBone",
    options
  );

  const colliders = compareEntityCollection(
    reports,
    "VRC PhysBone Collider",
    report => report.data?.vrchat?.physBoneColliders || [],
    item => item.gameObjectPath || propertyNodeValue(item.rootTransform) || "PhysBone Collider",
    options
  );

  return descriptors + physBones + colliders;
}

/**
 * Entity配列を意味的なキーで対応付けして比較
 * @param {Array} reports 比較対象レポート
 * @param {string} title セクション名
 * @param {Function} collectionSelector 配列取得関数
 * @param {Function} keySelector 比較キー取得関数
 * @param {Object} options 比較オプション
 * @returns {string} 表示用HTML
 */
function compareEntityCollection(reports, title, collectionSelector, keySelector, options) {
  const maps = reports.map(report => mapByKey(collectionSelector(report), keySelector));
  const entityKeys = [...new Set(maps.flatMap(map => [...map.keys()]))].sort();

  if (entityKeys.length === 0) {
    return `
      <div class="card">
        <div class="card-header">${escapeHtml(title)}</div>
        <div class="card-body empty-message">比較対象がありません</div>
      </div>`;
  }

  const entityHtml = entityKeys.map(entityKey => {
    const values = maps.map(map => map.get(entityKey));
    const flatValues = values.map(value => {
      if (!value) return {};
      const copy = (typeof structuredClone === "function")
        ? structuredClone(value)
        : JSON.parse(JSON.stringify(value));

      if (!options.includeRawProperties && copy && typeof copy === "object") {
        delete copy.rawProperties;
      }

      return flattenObject(copy);
    });

    const propertyKeys = [...new Set(flatValues.flatMap(item => Object.keys(item)))].sort();

    const table = renderComparisonTable(
      entityKey,
      reports,
      propertyKeys,
      (reportIndex, key) => flatValues[reportIndex][key],
      options,
      false
    );

    return `<details open><summary>${escapeHtml(entityKey)}</summary><div class="details-content">${table}</div></details>`;
  }).join("");

  return `
    <div class="card">
      <div class="card-header">${escapeHtml(title)} <span class="badge">${entityKeys.length}</span></div>
      <div class="card-body">${entityHtml}</div>
    </div>`;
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

    if (options.differencesOnly && same) {
      continue;
    }

    rows.push(`
      <tr>
        <th>${escapeHtml(key)}</th>
        ${values.map(value => `
          <td class="${same ? "same" : "changed"}">
            ${escapeHtml(formatValue(value))}
          </td>`).join("")}
      </tr>`);
  }

  const table = rows.length
    ? `
      <table class="compare-table">
        <thead>
          <tr>
            <th>Property</th>
            ${reports.map(report => `<th>${escapeHtml(report.label)}</th>`).join("")}
          </tr>
        </thead>
        <tbody>${rows.join("")}</tbody>
      </table>`
    : '<div class="empty-message">差分はありません</div>';

  if (!wrapCard) {
    return table;
  }

  return `
    <div class="card">
      <div class="card-header">${escapeHtml(title)}</div>
      <div class="card-body">${table}</div>
    </div>`;
}
