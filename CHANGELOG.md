# Changelog

このプロジェクトの主な変更内容を記録します。

## 0.2.0

- 実際のVRM 0.x / VRM 1.0 / XAvatarのAvatar Report JSONを基準に比較処理を再設計
- Avatar Root名が異なっていても比較できるように変更
- `rootScenePath` / `avatarName` をHierarchy Pathの先頭から除外して比較
- Exporter v1.2.0の実際のキー `skinnedMeshRenderers` / `staticMeshRenderers` に対応
- PhysBoneは `Root Transform` を最優先で対応付け
- Root Transformの完全一致がなくても末尾Bone名が一致すれば対応候補として処理
- PhysBone ColliderもRoot Transformを中心に対応付け
- Material名の `(Instance)` / `_MToon` など変換方式固有Suffixを除外して対応付け
- MeshはHierarchy Path、Mesh名、頂点数、三角形数、Material構成から類似度を計算
- 比較画面にMatch率を表示
- 対応付けできない項目を単独項目として表示
- Summaryの `componentTypes` を配列IndexではなくComponent型名で比較
- Bones / Materials / Colliders / Shader Keywordsなどの一部配列を比較前に安定化

## 0.1.0

- 初版
- Avatar Report JSONのローカル読み込みに対応
- Viewerモードを追加
- 複数JSONのCompareモードを追加
- Summary / Hierarchy / Mesh / Material / Texture / Animator / VRChat / Components / Environment / Raw JSONの表示に対応
- PhysBone / PhysBone Colliderの表示・比較に対応
- GitHub Pagesで公開可能な静的HTML構成
