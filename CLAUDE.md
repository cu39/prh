# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## プロジェクト概要

prh (proofreading helper) はYAMLベースのルールセットを使って日本語テキストの表記揺れを検出・修正する校正ツール。CLIツールとしてもライブラリとしても動作する。

## コマンド

```bash
# ビルド（TypeScriptコンパイル）
npm run build

# テスト（ビルド + vitest）
npm test

# lint
npm run lint

# フォーマット
npm run format

# gitサブモジュール更新（prh-rules）
npm run update-submodules
```

`npm test`はビルドしてからvitestを実行する（`npm run build && vitest run`）。テストからの`import "../lib/index.js"`は、ビルド済みの`.js`があればそちらに解決され、なければ`.ts`に解決される。`lib/`を変更したら、`vitest`を単体で実行する前にビルドし直すこと。

## CI

GitHub Actions（`.github/workflows/ci.yml`）でCI実行。master へのpush/PRで `npm ci`、`npm run build`、`npm test` を実行。サブモジュール（prh-rules）は自動チェックアウトされる。

## アーキテクチャ

### 処理パイプライン

```
YAML設定 → Engine → テキストをParagraphに分割 → Ruleを適用 → Diff生成 → ChangeSet
```

1. **`lib/index.ts`** — 公開API。YAML設定の読み込み、importsの再帰的解決、`Engine`インスタンスの生成
2. **`lib/engine.ts`** — `Engine`クラス。ルールとターゲットを保持。テキストを空行区切りで`Paragraph`に分割し、ルールを適用して`ChangeSet`を生成。ターゲットによるinclude/excludeフィルタリングも担当
3. **`lib/rule.ts`** — `Rule`クラス。YAMLのルール定義を`RegExp`パターンに変換。patternが未指定の場合、`expected`値から`spreadAlphaNum`で半角/全角のバリエーションを自動生成。`regexpMustEmpty`はキャプチャグループが空であることを指定するフィールド
4. **`lib/paragraph.ts`** — `Paragraph`クラス。`prh:disable`プラグマ（`#@# prh:disable`や`<!-- prh:disable -->`）によるチェック無効化を処理
5. **`lib/changeset/`** — `ChangeSet`（ファイル単位のdiff集合）と`Diff`（単一の置換）。ターゲットフィルタリング用の集合演算（`intersect`, `subtract`, `concat`）をサポート
6. **`lib/utils/regexp.ts`** — 正規表現ユーティリティ: `spreadAlphaNum`（半角/全角展開）、`addBoundary`、`parseRegExpString`、`combine`、`concat`
7. **`lib/raw.ts`** — YAML設定構造のTypeScriptインターフェース定義
8. **`lib/cli.ts`** — `commander`を使ったCLI実装

### 設計上の重要ポイント

- `Engine.merge()`はルールを`expected`値で重複排除する — 同じ`expected`を持つ後からのimportは無視される（`expected`のないルールの扱いは末尾の「fork（prh-optionable）での変更」）
- ルールは構築時に`specs`（from/toのテストケース）を検証し、不正なルールは即座にエラーを投げる
- コンパイル済みの`.js`、`.js.map`、`.d.ts`ファイルは`.ts`ソースと同じディレクトリに出力される（別ディレクトリへの出力なし）
- パッケージはESMのみ（`"type": "module"`）。CommonJSの利用者はNode.jsのrequire(esm)で読み込む。`package.json`の`exports`は、内部ファイルの直接import（`prh/lib/rule`や`prh/lib/raw.js`）を拡張子の有無にかかわらず解決できるようにしている。既存の利用者が使っているため、外さないこと

## リリース手順

1. `npm version patch`（またはminor/major）でpackage.jsonのバージョン更新・コミット・gitタグ作成
2. `git push && git push --tags` でリモートに反映
3. GitHub上でそのタグからReleaseを作成
4. `.github/workflows/publish.yml` が自動的にトリガーされ、npmにpublishされる

## コードスタイル

- TypeScript strictモード、ターゲットES2020、`module: nodenext`。相対importには`.js`拡張子を付け、ディレクトリは`/index.js`まで書く
- lint: eslint + typescript-eslint（`eslint.config.mjs`）— prefer-const、prefer-template、eqeqeq、no-var等
- フォーマット: prettier（`.prettierrc.json`）— eslint-config-prettierでlintとの競合を回避
- `npm run lint`でlintチェック、`npm run format`でフォーマット適用

## fork（prh-optionable）での変更

このブランチは本家 prh に、置換候補を複数持てるルール（`candidates`）を追加している。仕様の背景と決定事項はワークスペースの`docs/ROADMAP.md`（D11、D14）を参照。

### 追加・変更した仕様

- **`Rule`**（`lib/raw.ts`、`lib/rule.ts`）: `candidates: string[]`を追加。`expected`は省略可（`null`も省略と同じ）で、型は`string | null`。`expected`と`candidates`（1要素以上）の少なくとも一方が必須、`pattern`を省略するなら`expected`が必須。`toJSON`は`candidates`が空なら出力しない（既存ルールの`--rules-yaml`出力を変えないため）
- **`Diff.candidates`**（`lib/changeset/diff.ts`）: `[expected, ...candidates]`の`$n`を展開して重複を除いた一覧（既定候補が先頭）。getterなので`toJSON`には出ない。`newText`は従来どおり`expected`だけから求めるので、`expected`がなければnullになり、一括置換（`apply`、`--replace`など）の対象外になる
- **除外判定**: 「検出文字列がすでに正しい表記なら指摘しない」判定は`Rule._isAccepted()`に集約。`candidates`のあるルールは`$n`を展開した候補（`Diff.candidates`）のいずれかと一致すれば除外し、一括置換と`specs`の検証でもそのまま残る。`candidates`のないルールは本家と同じく、`$n`を展開する前の`expected`と比較する
- **`Engine.merge()`**: `expected`が両方nullのルール同士は`pattern`（`equals`）で重複を判定する。`expected`のあるルール同士は本家どおり。両者が混在する場合は重複とみなさない
- **CLI既定出力**: `lib/utils/format.ts`の`formatReplacement()`で`before → 作り | 創り | 造り`の形にする。候補が1つなら本家と同じ出力。`cli.ts`は読み込むとコマンドを実行するので、テストできる処理はこちらに置く

### テスト

- `test/fixture/candidates/`・`test/expected/candidates/`: candidatesルールの一括置換をfixtureで確かめる
- `test/schemaSpec.ts`: 生成された`prh.schema.json`の構造を確かめる（バリデータは依存に持たない）

### 本家との rebase を前提にした書き方

- 本家の更新は`prh-optionable`をrebaseして取り込む。fork固有の処理・テスト・文書は、既存ファイルへの追記より新しいファイルや末尾の独立した節に置き、既存の記述の書き換えは最小限にする
- 文字列だけのルール（`candidates`なし）の挙動と出力は本家と同一に保つ
