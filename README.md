# proofreading-helper [![CI](https://github.com/prh/prh/actions/workflows/ci.yml/badge.svg)](https://github.com/prh/prh/actions/workflows/ci.yml)

あなたの校正を手伝ってくれるライブラリ。

今まで、校正作業は主に編集のフェーズの作業でした。
これからは校正情報を編集者が作り、著者が執筆しながら自分で校正を行うようになります。

[![asciicast](https://asciinema.org/a/134406.png)](https://asciinema.org/a/134406)

## インストール

自分のライブラリに組み込んで使う場合。

```
$ npm install --save prh
```

コマンドラインツールとして使う場合。

```
$ npm install -g prh
```

## 利用方法

テキストファイルであれば、どのようなファイルであっても処理対象にすることができます。

```
$ prh --help
  Usage: prh [options] [command] [--] [files...]

  Options:

    --rules-json    emit rule set in json format
    --rules-yaml    emit rule set in yaml format
    --rules <path>  path to rule yaml file
    --verify        checking file validity
    --stdout        print replaced content to stdout
    --diff          show unified diff
    --verbose       makes output more verbose
    -r, --replace   replace input files


  Commands:

    init  generate prh.yml
```

実際に利用した場合の出力例。

```
# 校正前のファイル例
$ cat sample.md
# サンプルですよ

cookieとjqueryという表記は正しいだろうか？

# チェックにひっかかる箇所の表示
$ prh sample.md
sample.md(3,1): cookie → Cookie
sample.md(3,8): jquery → jQuery
```

校正ルールをオプションで指定しない場合、校正対象となるファイルと同じディレクトリ、またはそれより上の階層で最初に見つかったprh.ymlを利用します。
どのファイルに対してどの校正ルールが利用されているか確認したい場合、 `--verbose` オプションを利用してください。

### 設定ファイルについて

基本的な書き方については[misc/prh.yml](https://github.com/prh/prh/blob/master/misc/prh.yml)を参照してください。

実用するための設定ファイルは[prh/rulesのmedia/techbooster.yml](https://github.com/prh/rules/blob/master/media/techbooster.yml)がおすすめです。

その他、[prh/rules](https://github.com/prh/rules)に各種設定を取り揃えてあるので、好きに組み合わせてご利用ください。

`init` サブコマンドでbasicな設定ファイルを作成できます（実用には不向き）。

```
$ prh init
create prh.yml
see prh/rules collection https://github.com/prh/rules
```

実用上は `git submodule add https://github.com/prh/rules.git prh-rules` して好きなルールを使います。
これを参照するprh.ymlは次のように書きます。

```yaml
# yaml-language-server: $schema=https://raw.githubusercontent.com/prh/prh/master/prh.schema.json
version: 1

imports:
  - ./prh-rules/media/techbooster.yml
```

#### 複数の候補を示す（`candidates`）

> この機能は fork（prh-optionable ブランチ）で追加したもので、本家の prh にはありません。

「つくる」を「作る」「創る」「造る」のどれにするかのように、修正先を一つに決められない表記は `candidates` に候補を並べます。`candidates` も `expected` と同じく `$1` などでキャプチャを参照できます。

```yaml
version: 1

rules:
  # expected は既定の候補。一括置換ではこれで置換する
  - expected: 作$1
    candidates:
      - 創$1
      - 造$1
    pattern: /つく([らりるれろ])/

  # expected を省略すると、候補を示すだけで一括置換の対象外になる
  - candidates:
      - 見る
      - 観る
    pattern: みる
```

```
$ prh sample.md
sample.md(1,6): つくり → 作り | 創り | 造り
sample.md(1,13): みる → 見る | 観る
```

- 候補は既定の候補（`expected`）を先頭にし、`candidates` を続けて並べます。`$1` を展開した結果が重複する候補は1つにまとめます。`candidates` に `expected` と同じ値を書いても、書かなくても構いません
- `--replace`・`--stdout`・`--diff` では、`expected` があればそれで置換します。`expected` キーが存在しないか `expected: null` が明記されている場合は置換対象としません
- `pattern` が候補自身にも一致する場合、本文がすでにいずれかの候補と同じ表記になっている箇所は、指摘も置換もしません。たとえば上のルールの `pattern` を `/(?:つく|作|創|造)([らりるれろ])/` にしても、「創り」は「作り」に置換されずそのまま残ります
- `specs` は一括置換の結果を検証するので、`candidates` のあるルールでは既定の候補（`expected`）への置換の確認にだけ使えます。「つくり」から「創り」のように、ほかの候補への置換を書くと失敗します。`expected` のないルールは置換されないため、`from` と `to` が同じ場合だけ成功します
- `expected` と `candidates` の少なくとも一方が必要です。`expected` を省略する場合は `pattern`（または `patterns`）も必要です
- 本家の JSON Schema には `candidates` がなく、エディタで警告が出ます。`candidates` を使う設定ファイルでは、先頭のコメントで fork の Schema を参照してください: `# yaml-language-server: $schema=https://raw.githubusercontent.com/cu39/prh/prh-optionable/prh.schema.json`
- 本家の prh は `candidates` を知らないため、`expected` のあるルールは `candidates` を無視して従来のルールとして扱い、`expected` のないルールは読み込みに失敗します。本家のツール（textlint-rule-prh など）とも共有する設定ファイルでは `expected` を必ず書き、`expected` を省略したルールは別のファイルに分けて `imports` してください

### `--diff` オプション

unified diff形式で変更点を出力します。
[colordiff](https://www.colordiff.org/)と組み合わせると標準のレポートより見やすくなるかもしれません。

```
$ prh --diff sample.md
Index: sample.md
===================================================================
--- sample.md	before
+++ sample.md	replaced
@@ -1,4 +1,4 @@
 # サンプルですよ

-cookieとjqueryという表記は正しいだろうか？
+CookieとjQueryという表記は正しいだろうか？
```

### `--stdout` オプション

校正を適用した結果をstdoutに出力します。

```
$ prh --stdout sample.md
# サンプルですよ

CookieとjQueryという表記は正しいだろうか？
```

v3.x系まではこのオプションがデフォルトの振る舞いでした。

### `--verify` オプション

チェック結果をexit codeとして出力します。
文章のテストやCIなどに組み込む際に便利です。

```
$ prh --verify sample.md
Error: sample.md failed proofreading
    ....
$ echo $?
1
```

### `-r, --replace` オプション

指定したファイルの校正結果を直接ファイルに上書きします。

```
$ prh --replace sample.md
replaced sample.md

$ cat sample.md
# サンプルですよ

CookieとjQueryという表記は正しいだろうか？
```

### 修正点を意図的に無視させる

prh単体の利用ではMarkdownやRe:VIEWなどのファイルの構造は考慮できません。
そのため、URLの一部が変換されてしまったりします。
他にも意図的に指摘内容を無視したい場合があります。

そんな時、 `prh:disable` プラグマを使うことができます。
prhは文章を段落毎に処理し、段落にプラグマが含まれる場合大本のルールよりそちらの支持を優先します。
具体例を見ていきましょう。

```
#@# prh:disable
ここの段落は全く校正されない。

#@# prh:disable:web
web→Webの校正ルールがある場合。
ここの段落はwebというワードが含まれていても無視するよう指定されているので警告されない。

#@# prh:disable:web|jquery|[abc]
無視ルールは正規表現として解釈されるため複雑な条件も記述できる。

ルールは後置することもできる。
#@# prh:disable
```

こんな塩梅です。
この例はRe:VIEWのコメント記法を使っていますが、お使いのフォーマットでコメントと解釈される任意の構造を使うことができます。
Markdownであれば `<!-- prh:disable -->` とすることができます。
このため、無視するルールの記述に半角スペースを利用することができなくなっています。
代わりに `\s` などを使ってください。

## リリース手順

npmへのpublishはGitHub Actionsで自動化されています。
GitHub Releaseを作成すると自動的にnpmにpublishされます。

```bash
# 1. バージョンを更新（package.json更新 + コミット + gitタグ作成）
$ npm version patch   # patch: 5.4.4 → 5.4.5, minor: 5.4.4 → 5.5.0, major: 5.4.4 → 6.0.0

# 2. リモートに反映
$ git push && git push --tags
```

その後、GitHubで該当タグからReleaseを作成してください。

## 関連ツール

Atomのプラグインである[language-review](https://atom.io/packages/language-review)に組み込まれています。
エディタ上で執筆を行うと自動的に校正候補が表示され、その結果を原稿に反映していくことができます。

[VSCodeの拡張](https://marketplace.visualstudio.com/items?itemName=vvakame.vscode-prh-extention)もあります。
これもエディタ上で執筆を行うと自動的に校正候補が表示され、QuickFixか全修正をさせることもできます。

azuさんが作成している[textlint](https://www.npmjs.com/package/textlint)のプラグインとして[textlint-rule-prh](https://www.npmjs.com/package/textlint-rule-prh)が作成されています。

## fork（prh-optionable）での変更

このブランチは本家 prh に次の変更を加えています。

- ルールに置換候補を複数書ける `candidates` を追加しました（[複数の候補を示す（`candidates`）](#複数の候補を示すcandidates)）

### `imports` でのルールの重複排除

`imports` で読み込んだルールは、それまでに読み込んだルールと重複する場合に捨てられます。`imports` を書いた設定ファイル自身のルールが最優先で、`imports` は書いた順に統合されます。重複の判定は次のとおりです。

- `expected` のあるルール同士は、本家と同じく `expected` の値が一致すれば重複とみなします
- `expected` のないルール（`candidates` だけのルール）同士は、`pattern` が一致する場合に重複とみなします
- `expected` のあるルールとないルールは、`pattern` が同じでも重複とみなしません
