# VRChat Avatar Report Viewer

`VRChat Avatar Report Exporter` が出力したJSONを、ブラウザ上で見やすく表示・比較するためのHTML5ツールです。

VRM 0.x / VRM 1.0 / XAvatarなど、異なる経路でVRChat向けに変換したアバターの差分確認を想定しています。

## 特徴

- サーバー不要
- HTML / CSS / JavaScriptのみ
- 外部ライブラリなし
- JSONはブラウザ内だけで処理
- 1つのJSONをViewerとして表示
- 2〜3個以上のJSONを比較
- Summary比較
- VRC Avatar Descriptor比較
- VRC PhysBone比較
- VRC PhysBone Collider比較
- Material比較
- Mesh比較
- 差分のみ表示
- Raw JSON表示
- GitHub Pagesでそのまま公開可能

## 対応するJSON

以下のUnity Editor拡張が出力したJSONを想定しています。

- VRChat Avatar Report Exporter
- https://github.com/natade-jp/VRChatAvatarReportExporter

## 使い方

### ローカルで使用

`index.html` をブラウザで開きます。

画面上部の「JSONを追加」またはドラッグ＆ドロップからAvatar Report JSONを読み込みます。

### Viewer

JSONを1つ選択し、左側メニューから表示したい情報を選択します。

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

VRC PhysBoneは、Transforms / Forces / Limits / Collision / Stretch & Squish / Grab & Poseなどに分けて表示します。

### Compare

2つ以上のJSONを読み込んで `Compare` を選択します。

比較カテゴリ:

- Summary
- VRChat
- PhysBone
- PhysBone Collider
- Material
- Mesh
- 主要項目すべて

「差分のみ表示」を有効にすると、同一のPropertyを非表示にできます。

`Raw Propertyも比較` を有効にすると、`rawProperties` も比較対象へ含めます。

## 比較キー

単純な配列Indexではなく、できるだけ意味的なキーで対応付けます。

### VRC PhysBone

主に以下を使用します。

1. `gameObjectPath`
2. `rootTransform`

### VRC PhysBone Collider

主に以下を使用します。

1. `gameObjectPath`
2. `rootTransform`

### Material

主に以下を使用します。

1. `assetPath`
2. Material名
3. Shader名

### Mesh

主にHierarchy PathまたはMesh名を使用します。

これにより、配列内の順番が変わっただけで大量の差分になることを避けます。

## GitHub Pages

このリポジトリは静的ファイルだけで構成されているため、GitHub Pagesでそのまま公開できます。

GitHubリポジトリの:

`Settings` → `Pages`

から、公開元として通常は以下を選択します。

- Branch: `main`
- Folder: `/ (root)`

保存後、GitHub PagesのURLから利用できます。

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
   ├─ viewer.js
   ├─ compare.js
   └─ utils.js
```

## プライバシー

読み込んだJSONはブラウザ内だけで処理します。

このアプリ自体には、JSONを外部サーバーへ送信する処理はありません。

ただし、GitHub Pagesなど第三者のWebサーバー上で公開して使用する場合、HTML/CSS/JavaScriptファイル自体はそのサーバーから配信されます。

## 制限事項

- Unity Objectを復元するためのツールではありません。
- VRChat SDKやExporterのバージョンによってJSON構造が変わる場合があります。
- MaterialやMeshなどの自動対応付けは完全ではありません。
- 大きな`rawProperties`を複数比較すると、ブラウザの描画に時間がかかる場合があります。
- JSON差分ではなく「アバター情報の比較」を目的としているため、すべての値を単純なPath単位で比較しているわけではありません。

## 今後追加しやすい機能

- 検索
- Hierarchy Path絞り込み
- Contact Sender / Receiver専用表示
- Expressions Menu専用表示
- Playable Layers専用比較
- 比較結果のCSV出力
- 比較結果のHTML保存
- VRM 0.x / VRM 1.0 / XAvatarのラベル手動変更
- 3列比較専用レイアウト
- Propertyごとの差分件数表示

## License

MIT License
