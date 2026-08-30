/**
 * HTMLで安全に表示できる文字列へ変換
 * @param {*} value 変換対象の値
 * @returns {string} HTMLエスケープ済み文字列
 */
function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/**
 * 任意の値を比較用の安定した文字列へ変換
 * @param {*} value 変換対象の値
 * @returns {string} 比較用に文字列化した値
 */
function stableStringify(value) {
  if (value === undefined) return "__undefined__";
  if (value === null) return "null";
  if (typeof value !== "object") return JSON.stringify(value);

  if (Array.isArray(value)) {
    return "[" + value.map(stableStringify).join(",") + "]";
  }

  const keys = Object.keys(value).sort();
  return "{" + keys.map(key => JSON.stringify(key) + ":" + stableStringify(value[key])).join(",") + "}";
}

/**
 * 入れ子Objectから指定Pathの値を取得
 * @param {*} object 参照元Object
 * @param {string} path ドット区切りPath
 * @returns {*} Pathに対応する値
 */
function getByPath(object, path) {
  return path.split(".").reduce((current, key) => current?.[key], object);
}

/**
 * SerializedPropertyNodeから表示用の値を取得
 * @param {*} node SerializedPropertyNode
 * @returns {*} 表示用の値
 */
function propertyNodeValue(node) {
  if (node == null) return null;
  if (typeof node !== "object") return node;

  if (node.objectReference != null) {
    return node.objectReference.hierarchyPath
      || node.objectReference.assetPath
      || node.objectReference.name
      || node.value
      || null;
  }

  if (Array.isArray(node.children) && node.children.length > 0) {
    return node.children.map(child => ({
      name: child.name,
      value: propertyNodeValue(child)
    }));
  }

  return node.value ?? null;
}

/**
 * 値を短い表示文字列へ変換
 * @param {*} value 表示対象の値
 * @returns {string} 表示用文字列
 */
function formatValue(value) {
  if (value === undefined) return "—";
  if (value === null) return "null";
  if (typeof value === "string") return value || '""';
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value, null, 2);
}

/**
 * Objectを再帰的にフラット化
 * @param {*} value 変換対象の値
 * @param {string} prefix 現在のPath
 * @param {Object} output 出力先Object
 * @returns {Object} フラット化したObject
 */
function flattenObject(value, prefix = "", output = {}) {
  if (value === null || typeof value !== "object") {
    output[prefix || "value"] = value;
    return output;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      output[prefix] = [];
      return output;
    }

    value.forEach((item, index) => {
      flattenObject(item, prefix ? `${prefix}[${index}]` : `[${index}]`, output);
    });
    return output;
  }

  const keys = Object.keys(value);
  if (keys.length === 0) {
    output[prefix] = {};
    return output;
  }

  for (const key of keys) {
    const next = prefix ? `${prefix}.${key}` : key;
    flattenObject(value[key], next, output);
  }

  return output;
}

/**
 * 配列要素を比較用キーでMapへ変換
 * @param {Array} items 変換対象の配列
 * @param {Function} keySelector キー生成関数
 * @returns {Map<string, *>} 比較用Map
 */
function mapByKey(items, keySelector) {
  const result = new Map();
  (items || []).forEach((item, index) => {
    let key = keySelector(item, index);
    if (!key) key = `#${index}`;

    let unique = key;
    let suffix = 2;
    while (result.has(unique)) {
      unique = `${key} (${suffix++})`;
    }
    result.set(unique, item);
  });
  return result;
}
