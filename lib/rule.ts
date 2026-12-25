import { spreadAlphaNum, addBoundary, addDefaultFlags, parseRegExpString, escapeSpecialChars, combine } from "./utils/regexp.js";

import { Options } from "./options.js";
import { RuleSpec } from "./ruleSpec.js";

import { Diff } from "./changeset/diff.js";

import * as raw from "./raw.js";
import { ChangeSet } from "./changeset/index.js";

export class Rule {
    expected: string | null;
    candidates: string[];
    pattern: RegExp;
    regexpMustEmpty: string | undefined;
    options: Options;
    specs: RuleSpec[];
    raw: any; /* raw.Rule */

    constructor(src: string | raw.Rule) {
        if (!src) {
            throw new Error("src is required");
        }
        let rawRule: raw.Rule;
        if (typeof src === "string") {
            rawRule = {
                expected: src,
            };
        } else {
            rawRule = src;
        }
        function checkEmptyPattern(patterns: string | string[] | null | undefined) {
            if (patterns === "") {
                throw new Error("pattern can't be empty");
            }
            if (Array.isArray(patterns)) {
                patterns.forEach((pattern) => {
                    if (pattern === "") {
                        throw new Error("patterns can't be empty");
                    }
                });
            }
        }
        checkEmptyPattern(rawRule.pattern);
        checkEmptyPattern(rawRule.patterns);

        this.options = new Options(this, rawRule.options);

        this.expected = rawRule.expected ?? null;
        const candidates: unknown = rawRule.candidates ?? [];
        if (!Array.isArray(candidates) || candidates.some((candidate) => typeof candidate !== "string")) {
            throw new Error("candidates must be an array of strings");
        }
        this.candidates = [...candidates];
        if (this.expected == null && this.candidates.length === 0) {
            throw new Error("expected or candidates is required");
        }

        this.pattern = this._patternToRegExp(rawRule.pattern || rawRule.patterns);
        if (this.pattern == null) {
            throw new Error("pattern is required");
        }

        this.regexpMustEmpty = rawRule.regexpMustEmpty;

        // for JSON order
        const options = this.options;
        delete (this as any).options;
        this.options = options;

        this.specs = (rawRule.specs || []).map((spec) => new RuleSpec(spec));

        this.raw = rawRule;

        this.check();
    }

    /* @internal */
    _patternToRegExp(pattern?: string | string[] | null): RegExp {
        if (pattern === "") {
            throw new Error("pattern can't be empty");
        } else if (pattern == null) {
            if (this.expected == null) {
                throw new Error("expected is required when pattern is omitted");
            }
            let result = spreadAlphaNum(this.expected);
            if (this.options.wordBoundary) {
                result = addBoundary(result);
            }
            return addDefaultFlags(result);
        } else if (typeof pattern === "string") {
            let result = parseRegExpString(pattern);
            if (!result) {
                result = new RegExp(escapeSpecialChars(pattern));
            }
            if (this.options.wordBoundary) {
                result = addBoundary(result);
            }
            return addDefaultFlags(result);
        } else if (pattern instanceof Array) {
            const result = combine(pattern.map((p) => this._patternToRegExp(p)));
            return addDefaultFlags(result!);
        } else {
            throw new Error(`unexpected pattern: ${pattern}`);
        }
    }

    /* @internal */
    _shouldIgnore(ignoreRule: raw.IgnoreRule) {
        // NOTE 考え方：--rules-yaml で表示されるpattern or expectedで指定する
        // patternは配列で指定できて、そのうちの1つのパターンが指定された時に
        // そのルール全体が無視されるのか該当の1パターンだけ無視されるのか予想できないため

        if (ignoreRule.pattern != null && this.pattern.toString() === ignoreRule.pattern) {
            return true;
        }
        if (ignoreRule.expected != null && ignoreRule.expected === this.expected) {
            return true;
        }

        return false;
    }

    /**
     * 検出した文字列がすでに受け入れられる表記で、指摘不要かを判定する。
     * `candidates`のあるルールは、`$n`を展開した候補（`expected`を含む）のいずれかと一致すれば指摘しない。
     * `candidates`のないルールは本家と同じく、`$n`を展開しない`expected`との完全一致のみ（ワークスペースのROADMAP D14）。
     * @internal
     */
    _isAccepted(diff: Diff): boolean {
        const matched = diff.matches[0];
        if (this.candidates.length > 0) {
            return diff.candidates.includes(matched);
        }
        return this.expected != null && this.expected === matched;
    }

    /* @internal */
    _label(): string {
        return this.expected ?? this.pattern.toString();
    }

    reset() {
        this.pattern.lastIndex = 0;
    }

    check() {
        this.specs.forEach((spec) => {
            const diffs = this.applyRule(spec.from);
            const changeSet = new ChangeSet({ content: spec.from, diffs });
            const result = changeSet.applyChangeSets(spec.from);
            if (spec.to !== result) {
                throw new Error(
                    `${this._label()} spec failed. "${spec.from}", expected "${spec.to}", but got "${result}", ${this.pattern}`,
                );
            }
        });
    }

    applyRule(content: string): Diff[] {
        this.reset();
        const resultList = [...content.matchAll(this.pattern)];
        return resultList
            .map((matches) => {
                // regexpMustEmpty は、JavaScriptが否定後読み（(?<!...)）をサポートする前に、そのワークアラウンドとして用意されたフィールド。
                // キャプチャグループが空であることを要求して否定後読みを模倣する。
                // 例: /(記|大)?事/ で regexpMustEmpty $1 の場合、第一グループが空じゃないとマッチしない
                // なお、スラッシュ付きの正規表現では否定後読み（/(?<!記|大)事/）がそのまま使える。
                if (this.regexpMustEmpty) {
                    const match = /^\$([0-9]+)$/.exec(this.regexpMustEmpty);
                    if (match == null) {
                        throw new Error(`${this._label()} target failed. please use $1 format.`);
                    }
                    const index = parseInt(match[1], 10);
                    if (matches[index]) {
                        return null;
                    }
                }
                const diff = new Diff({
                    pattern: this.pattern,
                    expected: this.expected ?? undefined,
                    candidates: this.candidates,
                    index: matches.index,
                    matches: matches,
                    rule: this,
                });
                // 検出したものと期待するものが一致している場合無視させる
                return this._isAccepted(diff) ? null : diff;
            })
            .filter((v) => !!v) as any as Diff[]; // (Diff | null)[] を Diff[] に変換したい
    }

    toJSON() {
        const alt: any = {};
        for (const key in this) {
            if (key.indexOf("_") === 0) {
                continue;
            }
            const value = (<any>this)[key];
            if (key === "candidates" && Array.isArray(value) && value.length === 0) {
                // candidates を使わないルールは従来と同じ出力にする
                continue;
            }
            if (value instanceof RegExp) {
                alt[key] = value.toString();
                continue;
            }
            alt[key] = value;
        }
        return alt;
    }
}
