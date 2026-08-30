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
 * BlendShape名を比較用に正規化
 * @param {string} name BlendShape名
 * @returns {string} 正規化済みBlendShape名
 */
function normalizeBlendShapeName(name) {
  return String(name || "").trim().toLowerCase();
}

/**
 * SerializedPropertyNodeの値を数値として取得
 * @param {*} node SerializedPropertyNode
 * @returns {number|null} 数値
 */
function propertyNodeNumber(node) {
  const value = propertyNodeValue(node);
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * "(x, y, z)"形式のVector文字列を数値配列へ変換
 * @param {*} value Vector値
 * @returns {Array<number>|null} Vector配列
 */
function parseVector(value) {
  if (Array.isArray(value)) {
    const result = value.map(Number);
    return result.every(Number.isFinite) ? result : null;
  }

  if (value && typeof value === "object") {
    const keys = ["x", "y", "z", "w"].filter(key => key in value);
    if (keys.length) {
      const result = keys.map(key => Number(value[key]));
      return result.every(Number.isFinite) ? result : null;
    }
  }

  const matches = String(value ?? "").match(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g);
  if (!matches?.length) return null;
  const result = matches.map(Number);
  return result.every(Number.isFinite) ? result : null;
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
    componentLeaf: pathLeaf(component).toLowerCase(),
    parameter: String(propertyNodeValue(item?.parameter) || "").trim().toLowerCase()
  };
}

/**
 * Colliderが実質的に属しているボーンPathを取得
 * @param {Object} report Avatar Report
 * @param {Object} item PhysBone Collider
 * @returns {string} 実効対象ボーンPath
 */
function effectiveColliderBonePath(report, item) {
  const explicitRoot = normalizeHierarchyPath(report, propertyNodeValue(item?.rootTransform));
  if (explicitRoot) return explicitRoot;

  const componentPath = normalizeHierarchyPath(report, item?.gameObjectPath);
  if (!componentPath) return "";

  const leaf = pathLeaf(componentPath);
  const generatedMatch = leaf.match(/^physBoneCollider_(.+)_\d+$/i);
  if (generatedMatch) {
    const parent = componentPath.includes("/")
      ? componentPath.slice(0, componentPath.lastIndexOf("/"))
      : "";
    return parent || generatedMatch[1];
  }

  return componentPath;
}

/**
 * PhysBone Colliderの比較キー候補を生成
 * @param {Object} report Avatar Report
 * @param {Object} item PhysBone Collider
 * @returns {Object} 比較用特徴量
 */
function colliderFeatures(report, item) {
  const bonePath = effectiveColliderBonePath(report, item);
  const radius = propertyNodeNumber(item?.radius);
  const position = parseVector(propertyNodeValue(item?.position));
  const shape = String(propertyNodeValue(item?.shapeType) || "").toLowerCase();

  return {
    bonePath,
    boneLeaf: pathLeaf(bonePath).toLowerCase(),
    radius,
    position,
    shape
  };
}

/**
 * Materialの比較キー候補を生成
 * @param {Object} item Material
 * @returns {Object} 比較用特徴量
 */
function materialFeatures(item) {
  const name = normalizeAssetName(item?.name);
  const shader = String(item?.shader || item?.shaderName || "").toLowerCase();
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
  const normalizedPath = normalizeHierarchyPath(report, item?.path);
  const materialNames = (item?.materials || [])
    .map(material => normalizeAssetName(material?.name || material?.assetPath || material))
    .filter(Boolean)
    .sort();
  const blendShapeNames = (item?.blendShapes || [])
    .map(shape => normalizeBlendShapeName(shape?.name))
    .filter(Boolean)
    .sort();

  return {
    path: normalizedPath,
    leaf: pathLeaf(normalizedPath).toLowerCase(),
    meshName: normalizeAssetName(mesh?.name),
    vertices: Number(mesh?.vertexCount || 0),
    triangles: Number(mesh?.triangleCount || 0),
    materials: materialNames,
    blendShapes: blendShapeNames
  };
}

/**
 * アバター全体のBlendShapeをMesh情報付きで列挙
 * @param {Object} report Avatar Report
 * @returns {Array<Object>} BlendShape一覧
 */
function collectBlendShapes(report) {
  const result = [];

  for (const renderer of report?.data?.skinnedMeshRenderers || []) {
    const meshPath = normalizeHierarchyPath(report, renderer?.path);
    const meshName = renderer?.mesh?.name || pathLeaf(meshPath);

    for (const shape of renderer?.blendShapes || []) {
      result.push({
        ...shape,
        sourceMeshPath: meshPath,
        sourceMeshName: meshName,
        normalizedName: normalizeBlendShapeName(shape?.name)
      });
    }
  }

  return result;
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
 * @param {number|null} left 左値
 * @param {number|null} right 右値
 * @returns {number} 0〜1の類似度
 */
function numericSimilarity(left, right) {
  if (left == null || right == null) return 0;
  if (left === 0 && right === 0) return 1;
  const max = Math.max(Math.abs(left), Math.abs(right), 1e-12);
  return clamp01(1 - Math.abs(left - right) / max);
}

/**
 * 2つのVectorの近さを0〜1で評価
 * @param {Array<number>|null} left 左Vector
 * @param {Array<number>|null} right 右Vector
 * @returns {number} 0〜1の類似度
 */
function vectorSimilarity(left, right) {
  if (!left || !right || left.length !== right.length) return 0;

  const distance = Math.sqrt(left.reduce((sum, value, index) => {
    const delta = value - right[index];
    return sum + delta * delta;
  }, 0));

  const scale = Math.max(
    Math.sqrt(left.reduce((sum, value) => sum + value * value, 0)),
    Math.sqrt(right.reduce((sum, value) => sum + value * value, 0)),
    0.05
  );

  return clamp01(1 - distance / scale);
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
  if (a.leaf && a.leaf === b.leaf) return 0.96;
  if (a.component && a.component === b.component) return 0.93;
  if (a.componentLeaf && a.componentLeaf === b.componentLeaf) return 0.88;

  let score = 0;
  if (a.parameter && a.parameter === b.parameter) score += 0.4;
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

  let boneScore = 0;
  if (a.bonePath && a.bonePath === b.bonePath) boneScore = 0.72;
  else if (a.boneLeaf && a.boneLeaf === b.boneLeaf) boneScore = 0.64;
  else return 0;

  const radiusScore = numericSimilarity(a.radius, b.radius) * 0.16;
  const positionScore = vectorSimilarity(a.position, b.position) * 0.12;

  // ShapeはConverter間でSphere/Capsuleへ変換されるため、マッチ条件には強く使わない。
  return clamp01(boneScore + radiusScore + positionScore);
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
  score += jaccard(a.textureNames, b.textureNames) * 0.7;
  if (a.shader && a.shader === b.shader) score += 0.15;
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

  // Face / Hair / Bodyなど同じGameObject名を最優先。
  if (a.leaf && a.leaf === b.leaf) {
    return clamp01(
      0.72
      + numericSimilarity(a.vertices, b.vertices) * 0.08
      + numericSimilarity(a.triangles, b.triangles) * 0.07
      + jaccard(a.materials, b.materials) * 0.05
      + jaccard(a.blendShapes, b.blendShapes) * 0.08
    );
  }

  if (a.path && a.path === b.path) return 0.92;
  if (a.meshName && a.meshName === b.meshName) return 0.86;

  let score = 0;
  score += numericSimilarity(a.vertices, b.vertices) * 0.2;
  score += numericSimilarity(a.triangles, b.triangles) * 0.15;
  score += jaccard(a.materials, b.materials) * 0.25;
  score += jaccard(a.blendShapes, b.blendShapes) * 0.25;
  return clamp01(score);
}

/**
 * BlendShape同士の類似度を計算
 * @param {Object} leftReport 左レポート
 * @param {Object} left 左BlendShape
 * @param {Object} rightReport 右レポート
 * @param {Object} right 右BlendShape
 * @returns {number} 0〜1の類似度
 */
function scoreBlendShape(leftReport, left, rightReport, right) {
  const a = normalizeBlendShapeName(left?.name || left?.normalizedName);
  const b = normalizeBlendShapeName(right?.name || right?.normalizedName);
  return a && a === b ? 1 : 0;
}

/**
 * Entityを既存グループの全メンバーと比較して複数レポート間で対応付け
 * @param {Array} reports 比較対象レポート
 * @param {Function} collectionSelector Entity配列取得関数
 * @param {Function} scorer 類似度計算関数
 * @param {number} threshold 対応付け最低類似度
 * @returns {Array<Object>} 対応付けグループ
 */
function matchCollections(reports, collectionSelector, scorer, threshold = 0.75) {
  const groups = [];
  const collections = reports.map(report => collectionSelector(report) || []);

  for (let reportIndex = 0; reportIndex < reports.length; reportIndex++) {
    for (const item of collections[reportIndex]) {
      let bestGroup = null;
      let bestScore = -1;

      for (const group of groups) {
        if (group.items[reportIndex] != null) continue;

        const memberScores = [];
        group.items.forEach((member, memberReportIndex) => {
          if (member == null || memberReportIndex === reportIndex) return;
          memberScores.push(
            scorer(
              reports[memberReportIndex],
              member,
              reports[reportIndex],
              item
            )
          );
        });

        const score = memberScores.length ? Math.max(...memberScores) : 0;
        if (score > bestScore) {
          bestScore = score;
          bestGroup = group;
        }
      }

      if (bestGroup && bestScore >= threshold) {
        bestGroup.items[reportIndex] = item;
        bestGroup.scores[reportIndex] = bestScore;
      } else {
        const group = {
          items: reports.map(() => null),
          scores: reports.map(() => null)
        };
        group.items[reportIndex] = item;
        group.scores[reportIndex] = 1;
        groups.push(group);
      }
    }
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
  const reportIndex = group.items.findIndex(Boolean);
  const entry = reportIndex >= 0 ? group.items[reportIndex] : null;
  const report = reportIndex >= 0 ? reports[reportIndex] : null;

  if (type === "physbone") {
    const root = normalizeHierarchyPath(report, propertyNodeValue(entry?.rootTransform));
    return root || normalizeHierarchyPath(report, entry?.gameObjectPath) || "PhysBone";
  }

  if (type === "collider") {
    return effectiveColliderBonePath(report, entry) || "PhysBone Collider";
  }

  if (type === "material") return entry?.name || "Material";
  if (type === "mesh") return pathLeaf(normalizeHierarchyPath(report, entry?.path)) || entry?.mesh?.name || "Mesh";
  if (type === "blendshape") return entry?.name || "BlendShape";
  return "Item";
}

/**
 * 対応付けの平均類似度を計算
 * @param {Object} group 対応付けグループ
 * @returns {number|null} 平均類似度
 */
function averageMatchScore(group) {
  const scores = group.scores.filter(score => typeof score === "number" && score < 1);
  if (!scores.length) {
    return group.items.filter(Boolean).length >= 2 ? 1 : null;
  }
  return scores.reduce((sum, value) => sum + value, 0) / scores.length;
}
