/**
 * Report固有のAvatar Root名をHierarchy Pathから除外
 * @param {Object} report Avatar Report
 * @param {string} path Hierarchy Path
 * @returns {string} Avatar Root相対Path
 */
function normalizeHierarchyPath(report, path) {
  const value = String(path || "").replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
  if (!value) return "";

  const roots = [
    report?.data?.rootScenePath,
    report?.data?.avatarName,
    report?.data?.hierarchy?.path,
    report?.data?.hierarchy?.name
  ]
    .filter(Boolean)
    .map(item => String(item).replaceAll("\\", "/").replace(/^\/+|\/+$/g, ""))
    .sort((a, b) => b.length - a.length);

  for (const root of roots) {
    if (value === root) return "";
    if (value.startsWith(root + "/")) return value.slice(root.length + 1);
  }

  return value;
}

/**
 * Asset名の変換方式固有Suffixを除外
 * @param {string} name Asset名
 * @returns {string} 正規化済みAsset名
 */
function normalizeAssetName(name) {
  return String(name || "")
    .replace(/\s*\(Instance\)\s*$/i, "")
    .replace(/_MToon$/i, "")
    .replace(/\s+\(merged\)(?:\s+\d+)?$/i, "")
    .trim()
    .toLowerCase();
}

/**
 * PhysBoneの比較キー候補を生成
 * @param {Object} report Avatar Report
 * @param {Object} item PhysBone
 * @returns {Object} 比較用特徴量
 */
function physBoneFeatures(report, item) {
  const root = normalizeHierarchyPath(report, propertyNodeValue(item?.rootTransform));
  const component = normalizeHierarchyPath(report, item?.gameObjectPath);

  return {
    root,
    leaf: pathLeaf(root).toLowerCase(),
    component,
    parameter: String(propertyNodeValue(item?.parameter) || "").toLowerCase()
  };
}

/**
 * PhysBone Colliderの比較キー候補を生成
 * @param {Object} report Avatar Report
 * @param {Object} item PhysBone Collider
 * @returns {Object} 比較用特徴量
 */
function colliderFeatures(report, item) {
  const root = normalizeHierarchyPath(report, propertyNodeValue(item?.rootTransform));
  const component = normalizeHierarchyPath(report, item?.gameObjectPath);

  return {
    root,
    leaf: pathLeaf(root).toLowerCase(),
    component
  };
}

/**
 * Materialの比較キー候補を生成
 * @param {Object} item Material
 * @returns {Object} 比較用特徴量
 */
function materialFeatures(item) {
  const name = normalizeAssetName(item?.name);
  const shader = String(item?.shader || "").toLowerCase();
  const textureNames = (item?.properties || [])
    .filter(prop => prop?.type === "Texture" && prop?.texture)
    .map(prop => normalizeAssetName(prop.texture.name || pathLeaf(prop.texture.assetPath)))
    .filter(Boolean)
    .sort();

  return { name, shader, textureNames };
}

/**
 * Mesh Rendererの比較キー候補を生成
 * @param {Object} report Avatar Report
 * @param {Object} item SkinnedMeshRenderer
 * @returns {Object} 比較用特徴量
 */
function meshFeatures(report, item) {
  const mesh = item?.mesh || {};
  const materialNames = (item?.materials || [])
    .map(material => normalizeAssetName(material?.name || material?.assetPath || material))
    .filter(Boolean)
    .sort();

  return {
    path: normalizeHierarchyPath(report, item?.path),
    leaf: pathLeaf(normalizeHierarchyPath(report, item?.path)).toLowerCase(),
    meshName: normalizeAssetName(mesh?.name),
    vertices: Number(mesh?.vertexCount || 0),
    triangles: Number(mesh?.triangleCount || 0),
    materials: materialNames
  };
}

/**
 * 2つのSetのJaccard類似度を計算
 * @param {Array<string>} left 左側配列
 * @param {Array<string>} right 右側配列
 * @returns {number} 0〜1の類似度
 */
function jaccard(left, right) {
  const a = new Set(left || []);
  const b = new Set(right || []);
  if (a.size === 0 && b.size === 0) return 1;

  const union = new Set([...a, ...b]);
  let intersection = 0;
  for (const value of a) if (b.has(value)) intersection++;
  return union.size ? intersection / union.size : 0;
}

/**
 * 2つの数値の近さを0〜1で評価
 * @param {number} left 左値
 * @param {number} right 右値
 * @returns {number} 0〜1の類似度
 */
function numericSimilarity(left, right) {
  if (!left && !right) return 1;
  const max = Math.max(Math.abs(left), Math.abs(right), 1);
  return clamp01(1 - Math.abs(left - right) / max);
}

/**
 * PhysBone同士の類似度を計算
 * @param {Object} leftReport 左レポート
 * @param {Object} left 左PhysBone
 * @param {Object} rightReport 右レポート
 * @param {Object} right 右PhysBone
 * @returns {number} 0〜1の類似度
 */
function scorePhysBone(leftReport, left, rightReport, right) {
  const a = physBoneFeatures(leftReport, left);
  const b = physBoneFeatures(rightReport, right);

  if (a.root && a.root === b.root) return 1;
  if (a.leaf && a.leaf === b.leaf) return 0.94;

  let score = 0;
  if (a.component && a.component === b.component) score += 0.35;
  if (a.parameter && a.parameter === b.parameter) score += 0.15;
  return score;
}

/**
 * Collider同士の類似度を計算
 * @param {Object} leftReport 左レポート
 * @param {Object} left 左Collider
 * @param {Object} rightReport 右レポート
 * @param {Object} right 右Collider
 * @returns {number} 0〜1の類似度
 */
function scoreCollider(leftReport, left, rightReport, right) {
  const a = colliderFeatures(leftReport, left);
  const b = colliderFeatures(rightReport, right);

  if (a.root && a.root === b.root) return 1;
  if (a.leaf && a.leaf === b.leaf) return 0.9;
  if (a.component && a.component === b.component) return 0.5;
  return 0;
}

/**
 * Material同士の類似度を計算
 * @param {Object} left 左Material
 * @param {Object} right 右Material
 * @returns {number} 0〜1の類似度
 */
function scoreMaterial(left, right) {
  const a = materialFeatures(left);
  const b = materialFeatures(right);

  if (a.name && a.name === b.name) return 1;

  let score = 0;
  score += jaccard(a.textureNames, b.textureNames) * 0.65;
  if (a.shader && a.shader === b.shader) score += 0.2;
  return clamp01(score);
}

/**
 * Mesh同士の類似度を計算
 * @param {Object} leftReport 左レポート
 * @param {Object} left 左Mesh Renderer
 * @param {Object} rightReport 右レポート
 * @param {Object} right 右Mesh Renderer
 * @returns {number} 0〜1の類似度
 */
function scoreMesh(leftReport, left, rightReport, right) {
  const a = meshFeatures(leftReport, left);
  const b = meshFeatures(rightReport, right);

  let score = 0;
  if (a.path && a.path === b.path) score += 0.45;
  else if (a.leaf && a.leaf === b.leaf) score += 0.35;

  if (a.meshName && a.meshName === b.meshName) score += 0.2;
  score += numericSimilarity(a.vertices, b.vertices) * 0.15;
  score += numericSimilarity(a.triangles, b.triangles) * 0.1;
  score += jaccard(a.materials, b.materials) * 0.1;
  return clamp01(score);
}

/**
 * 基準レポートを中心に複数レポートのEntityを対応付け
 * @param {Array} reports 比較対象レポート
 * @param {Function} collectionSelector Entity配列取得関数
 * @param {Function} scorer 類似度計算関数
 * @param {number} threshold 対応付け最低類似度
 * @returns {Array<Object>} 対応付けグループ
 */
function matchCollections(reports, collectionSelector, scorer, threshold = 0.75) {
  if (!reports.length) return [];

  const collections = reports.map(report => collectionSelector(report) || []);
  const groups = collections[0].map((item, index) => ({
    items: reports.map((_, reportIndex) => reportIndex === 0 ? item : null),
    scores: reports.map((_, reportIndex) => reportIndex === 0 ? 1 : null),
    baseIndex: index
  }));

  for (let reportIndex = 1; reportIndex < reports.length; reportIndex++) {
    const used = new Set();

    for (const group of groups) {
      const base = group.items[0];
      let bestIndex = -1;
      let bestScore = -1;

      collections[reportIndex].forEach((candidate, candidateIndex) => {
        if (used.has(candidateIndex)) return;
        const score = scorer(reports[0], base, reports[reportIndex], candidate);
        if (score > bestScore) {
          bestScore = score;
          bestIndex = candidateIndex;
        }
      });

      if (bestIndex >= 0 && bestScore >= threshold) {
        group.items[reportIndex] = collections[reportIndex][bestIndex];
        group.scores[reportIndex] = bestScore;
        used.add(bestIndex);
      }
    }

    collections[reportIndex].forEach((item, index) => {
      if (used.has(index)) return;
      const group = {
        items: reports.map(() => null),
        scores: reports.map(() => null),
        baseIndex: null
      };
      group.items[reportIndex] = item;
      group.scores[reportIndex] = 1;
      groups.push(group);
    });
  }

  return groups;
}

/**
 * 比較対象Entityの表示名を生成
 * @param {string} type Entity種別
 * @param {Array} reports 比較対象レポート
 * @param {Object} group 対応付けグループ
 * @returns {string} 表示名
 */
function matchedEntityLabel(type, reports, group) {
  const entry = group.items.find(Boolean);
  const reportIndex = group.items.findIndex(Boolean);
  const report = reports[reportIndex];

  if (type === "physbone") {
    const root = normalizeHierarchyPath(report, propertyNodeValue(entry?.rootTransform));
    return root || normalizeHierarchyPath(report, entry?.gameObjectPath) || "PhysBone";
  }

  if (type === "collider") {
    const root = normalizeHierarchyPath(report, propertyNodeValue(entry?.rootTransform));
    return root || normalizeHierarchyPath(report, entry?.gameObjectPath) || "PhysBone Collider";
  }

  if (type === "material") return entry?.name || "Material";
  if (type === "mesh") return normalizeHierarchyPath(report, entry?.path) || entry?.mesh?.name || "Mesh";
  return "Item";
}

/**
 * 対応付けの平均類似度を計算
 * @param {Object} group 対応付けグループ
 * @returns {number|null} 平均類似度
 */
function averageMatchScore(group) {
  const scores = group.scores.filter(score => typeof score === "number");
  if (scores.length <= 1) return null;
  return scores.reduce((sum, value) => sum + value, 0) / scores.length;
}
