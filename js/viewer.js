/**
 * Viewerモードの指定セクションをHTMLへ変換
 * @param {Object} report Avatar Report
 * @param {string} section 表示セクション名
 * @returns {string} 表示用HTML
 */
function renderViewerSection(report, section) {
  if (!report) {
    return '<div class="empty-message">レポートを選択してください</div>';
  }

  const data = report.data;

  switch (section) {
    case "summary":
      return renderSummary(data.summary || {});
    case "hierarchy":
      return renderHierarchy(data.hierarchy);
    case "meshes":
      return renderObjectCollection("Skinned Mesh Renderer", data.skinnedMeshes || [])
        + renderObjectCollection("Mesh Renderer", data.staticMeshes || []);
    case "materials":
      return renderObjectCollection("Material", data.materials || []);
    case "textures":
      return renderObjectCollection("Texture", data.textures || []);
    case "animators":
      return renderObjectCollection("Animator", data.animators || []);
    case "vrchat":
      return renderVRChat(data.vrchat || {});
    case "components":
      return renderObjectCollection("Components", data.components || []);
    case "environment":
      return renderGenericObject("Environment", data.environment || {});
    case "raw":
      return `<pre class="raw-json">${escapeHtml(JSON.stringify(data, null, 2))}</pre>`;
    default:
      return '<div class="empty-message">表示できる情報がありません</div>';
  }
}

/**
 * Summaryをカード形式で表示
 * @param {Object} summary Summary情報
 * @returns {string} 表示用HTML
 */
function renderSummary(summary) {
  const entries = Object.entries(summary)
    .filter(([, value]) => typeof value !== "object" || value === null);

  const metrics = entries.map(([key, value]) => `
    <div class="metric">
      <div class="label">${escapeHtml(key)}</div>
      <div class="value">${escapeHtml(formatValue(value))}</div>
    </div>`).join("");

  const objects = Object.entries(summary)
    .filter(([, value]) => typeof value === "object" && value !== null)
    .map(([key, value]) => renderGenericObject(key, value))
    .join("");

  return `
    <div class="card">
      <div class="card-header">Summary</div>
      <div class="card-body"><div class="metric-grid">${metrics}</div></div>
    </div>
    ${objects}`;
}

/**
 * HierarchyをTree表示
 * @param {Object} node Hierarchy Node
 * @returns {string} 表示用HTML
 */
function renderHierarchy(node) {
  if (!node) {
    return '<div class="empty-message">Hierarchy情報がありません</div>';
  }

  return `
    <div class="card">
      <div class="card-header">Hierarchy</div>
      <div class="card-body">
        <ul class="tree">${renderHierarchyNode(node)}</ul>
      </div>
    </div>`;
}

/**
 * Hierarchy Nodeを再帰的にHTMLへ変換
 * @param {Object} node Hierarchy Node
 * @returns {string} 表示用HTML
 */
function renderHierarchyNode(node) {
  const name = node.name || node.gameObjectName || "(unnamed)";
  const path = node.path || node.hierarchyPath || "";
  const components = node.components || node.componentTypes || [];
  const children = node.children || [];

  return `
    <li>
      <span class="tree-label">${escapeHtml(name)}</span>
      ${path ? `<span class="badge">${escapeHtml(path)}</span>` : ""}
      ${components.length ? `<span class="badge">${components.length} components</span>` : ""}
      ${children.length ? `<ul class="tree">${children.map(renderHierarchyNode).join("")}</ul>` : ""}
    </li>`;
}

/**
 * Object配列をDetails一覧へ変換
 * @param {string} title セクション名
 * @param {Array} items 表示対象配列
 * @returns {string} 表示用HTML
 */
function renderObjectCollection(title, items) {
  if (!items || items.length === 0) {
    return `
      <div class="card">
        <div class="card-header">${escapeHtml(title)}</div>
        <div class="card-body empty-message">情報がありません</div>
      </div>`;
  }

  const body = items.map((item, index) => {
    const label = item.gameObjectPath
      || item.name
      || item.mesh?.name
      || item.assetPath
      || `${title} ${index + 1}`;

    return `
      <details>
        <summary>${escapeHtml(label)}</summary>
        <div class="details-content">${renderKeyValueTable(item)}</div>
      </details>`;
  }).join("");

  return `
    <div class="card">
      <div class="card-header">${escapeHtml(title)} <span class="badge">${items.length}</span></div>
      <div class="card-body">${body}</div>
    </div>`;
}

/**
 * VRChat専用セクションを表示
 * @param {Object} vrchat VRChat情報
 * @returns {string} 表示用HTML
 */
function renderVRChat(vrchat) {
  return [
    renderObjectCollection("VRC Avatar Descriptor", vrchat.avatarDescriptors || []),
    renderPhysBones(vrchat.physBones || []),
    renderObjectCollection("VRC PhysBone Collider", vrchat.physBoneColliders || [])
  ].join("");
}

/**
 * PhysBoneをVRChat Inspectorに近いグループで表示
 * @param {Array} physBones PhysBone一覧
 * @returns {string} 表示用HTML
 */
function renderPhysBones(physBones) {
  if (!physBones.length) {
    return renderObjectCollection("VRC PhysBone", []);
  }

  const groups = [
    ["Transforms", ["rootTransform", "ignoreTransforms", "endpointPosition", "multiChildType"]],
    ["Forces", ["integrationType", "pull", "spring", "momentum", "stiffness", "gravity", "gravityFalloff", "immobileType", "immobile"]],
    ["Limits", ["limitType", "maxAngle", "maxAngleX", "maxAngleZ", "limitRotation"]],
    ["Collision", ["radius", "allowCollision", "colliders"]],
    ["Stretch & Squish", ["stretchMotion", "maxStretch", "maxSquish"]],
    ["Grab & Pose", ["allowGrabbing", "allowPosing", "grabMovement", "snapToHand"]],
    ["Options", ["parameter", "isAnimated"]]
  ];

  const body = physBones.map((bone, index) => {
    const sections = groups.map(([name, keys]) => {
      const rows = keys
        .filter(key => bone[key] != null)
        .map(key => `<tr><th>${escapeHtml(key)}</th><td>${escapeHtml(formatValue(propertyNodeValue(bone[key])))}</td></tr>`)
        .join("");

      return rows ? `
        <h4>${escapeHtml(name)}</h4>
        <table class="kv-table"><tbody>${rows}</tbody></table>` : "";
    }).join("");

    return `
      <details>
        <summary>${escapeHtml(bone.gameObjectPath || `PhysBone ${index + 1}`)}</summary>
        <div class="details-content">${sections}</div>
      </details>`;
  }).join("");

  return `
    <div class="card">
      <div class="card-header">VRC PhysBone <span class="badge">${physBones.length}</span></div>
      <div class="card-body">${body}</div>
    </div>`;
}

/**
 * ObjectをKey-Value Tableへ変換
 * @param {Object} value 表示対象Object
 * @returns {string} 表示用HTML
 */
function renderKeyValueTable(value) {
  if (value == null || typeof value !== "object") {
    return escapeHtml(formatValue(value));
  }

  const rows = Object.entries(value).map(([key, item]) => {
    const display = (item != null && typeof item === "object")
      ? `<pre class="raw-json">${escapeHtml(JSON.stringify(item, null, 2))}</pre>`
      : escapeHtml(formatValue(item));

    return `<tr><th>${escapeHtml(key)}</th><td>${display}</td></tr>`;
  }).join("");

  return `<table class="kv-table"><tbody>${rows}</tbody></table>`;
}

/**
 * 一般Objectをカード表示
 * @param {string} title セクション名
 * @param {*} value 表示対象
 * @returns {string} 表示用HTML
 */
function renderGenericObject(title, value) {
  return `
    <div class="card">
      <div class="card-header">${escapeHtml(title)}</div>
      <div class="card-body">${renderKeyValueTable(value)}</div>
    </div>`;
}
