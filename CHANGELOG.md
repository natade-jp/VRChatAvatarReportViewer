# Changelog

このプロジェクトの主な変更内容を記録します。

## 0.3.0

- Summary比較を専用処理へ変更し、数値項目とComponent型別件数を確実に比較
- 3-way Entity Matchingを先頭レポート固定方式から全レポート相互比較方式へ変更
- VRM 0.xに対応Meshが存在しない場合でも、VRM 1.0とXAvatarのFace / Hairなどを同一グループへ対応付け可能に変更
- VRC PhysBone Colliderの実効対象ボーンを判定する処理を追加
- `rootTransform` が未設定の場合はComponent Pathを対象ボーンとして使用
- XAvatarの `physBoneCollider_<BoneName>_<Index>` 形式では親ボーンを実効対象として使用
- 同じボーンに複数Colliderがある場合はRadiusとPositionの類似度を使って対応付け
- Converter間でSphere / Capsuleが変化する場合があるためShape Typeを強いマッチ条件から除外
- Mesh比較の名前一致を強化し、Face / Hair / Bodyなど同名Rendererを優先して対応付け
- Mesh比較カテゴリにBlendShape比較を追加
- BlendShapeをアバター全体から収集し、格納Meshが異なっていても名前で比較可能に変更
- BlendShape名を大文字小文字と末尾空白を無視して比較
- BlendShapeごとに存在有無、格納Mesh、実際の名前、Weight、Frame数、Frame統計を比較
- BlendShape専用比較カテゴリを追加
- 比較画面で全レポート共通BlendShape数と一部のみ存在するBlendShape数を表示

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
