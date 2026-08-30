# VRChat Avatar Report Viewer

[VRChat Avatar Report Exporter](https://github.com/natade-jp/VRChatAvatarReportExporter) が出力したJSONを、ブラウザ上で見やすく表示・比較するHTML5ツールです。

VRM 0.x / VRM 1.0 / XAvatarなど、異なる変換経路で生成したVRChatアバターの比較を想定しています。

## 使い方

`index.html` をブラウザで開きます。

「JSONを追加」またはドラッグ＆ドロップからAvatar Report JSONを読み込みます。

### Viewer

1つのJSONを選択し、以下を表示できます。

- Summary
- Hierarchy
- Mesh
- Material
- Texture
- Animator
- VRChat
- Components
- Environment
- Raw JSON

### Compare

2つ以上のJSONを読み込み、`Compare` を選択します。

比較カテゴリ:

- Summary
- VRChat
- PhysBone
- PhysBone Collider
- Material
- Mesh + BlendShape
- BlendShape
- 主要項目すべて

## 比較の考え方

変換方式が異なると、同じアバターでもRoot GameObject名やAsset Pathが変化します。

例:

```text
vrm0 (VRChat)/Root/J_Bip_C_Hips
vrm1(VRC_mt)/Root/J_Bip_C_Hips
export/Root/J_Bip_C_Hips
```

v0.2.0では、各レポートのAvatar Rootを除外して以下のように正規化します。

```text
Root/J_Bip_C_Hips
```

そのうえで、Entityごとに異なる条件で対応付けます。

### PhysBone

優先順位:

1. Root Transformの相対Hierarchy Path完全一致
2. Root Transform末尾Bone名の一致
3. Component PathやParameterを補助情報として使用

### PhysBone Collider

優先順位:

1. Root Transformの相対Hierarchy Path完全一致
2. Root Transform末尾Bone名の一致
3. Component Pathを補助情報として使用

### Material

Material名から以下のような変換方式固有Suffixを除外して比較します。

```text
Accessory_CatEar_01_CLOTH_01 (Instance)
Accessory_CatEar_01_CLOTH_01_MToon
Accessory_CatEar_01_CLOTH_01
```

これらは同一候補として扱われます。

名前だけで判断できない場合は、Texture構成やShaderも補助的に使用します。

### Mesh

以下を組み合わせて類似度を計算します。

- Avatar Root相対Hierarchy Path
- GameObject名
- Mesh名
- 頂点数
- 三角形数
- Material構成

VRM 0.xではMeshが統合され、VRM 1.0やXAvatarでは複数Meshに分割される場合があるため、必ず1対1で対応できるとは限りません。

## 注意

このツールの「Match率」は、同一Objectであることを保証する値ではありません。

変換方式によってHierarchy自体が変更されるケースがあるため、対応候補を見つけるための補助情報として表示します。

また、VRM 0.xで1つだったMeshがVRM 1.0やXAvatarで複数に分割されるようなケースは、単純な1対1比較では完全には表現できません。

## GitHub Pages

静的HTML / CSS / JavaScriptのみで構成しているため、そのままGitHub Pagesで公開できます。

`Settings` → `Pages` から通常は以下を選択します。

- Branch: `main`
- Folder: `/ (root)`

## ファイル構成

```text
VRChatAvatarReportViewer/
├─ index.html
├─ README.md
├─ LICENSE
├─ .gitignore
├─ css/
│  └─ style.css
└─ js/
   ├─ app.js
   ├─ loader.js
   ├─ matcher.js
   ├─ viewer.js
   ├─ compare.js
   └─ utils.js
```

## Privacy

読み込んだJSONはブラウザ内だけで処理します。

外部サーバーへAvatar Report JSONを送信する処理はありません。

## License

MIT License
