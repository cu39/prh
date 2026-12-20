import { Rule } from "../rule.js";

/**
 * 置換後文字列のテンプレート中の`$1`〜`$99`を、マッチ結果のキャプチャグループで置き換える。
 * `$0`と、存在しないグループへの参照はそのまま残す。
 */
function expandCaptureReferences(template: string, matches: string[]): string {
    return template.replace(/\$([0-9]{1,2})/g, (match: string, g1: string) => {
        const index = parseInt(g1, 10);
        if (index === 0 || matches.length - 1 < index) {
            return match;
        }
        return matches[index] || "";
    });
}

export interface DiffParams {
    pattern: RegExp;
    expected?: string; // replaceが必要ないパターンの時渡されない場合がある
    candidates?: string[]; // expected 以外の候補。$n を展開する前の形
    index: number;
    matches: string[];
    rule?: Rule;
}

export class Diff {
    pattern: RegExp;
    expected?: string;
    index: number;
    matches: string[];
    /** @internal */
    _newText?: string;
    /** @internal */
    _candidateTemplates: string[];
    rule?: Rule;

    constructor(params: DiffParams) {
        this.pattern = params.pattern;
        this.expected = params.expected;
        this._candidateTemplates = params.candidates ?? [];
        this.index = params.index;
        this.matches = params.matches;
        this.rule = params.rule;
    }

    get tailIndex() {
        return this.index + this.matches[0].length;
    }

    get newText(): string | null {
        if (this._newText != null) {
            return this._newText;
        }

        if (this.expected == null) {
            return null;
        }

        this._newText = expandCaptureReferences(this.expected, this.matches);
        return this._newText;
    }

    /**
     * 置換候補の一覧。`expected`（既定候補）を先頭に置き、`candidates`を続けて、`$n`を展開したうえで重複を除く。
     * `expected`のみのルールでは`[newText]`、どちらも無ければ空配列。
     */
    get candidates(): string[] {
        const templates = this.expected != null ? [this.expected, ...this._candidateTemplates] : this._candidateTemplates;
        const expanded = templates.map((template) => expandCaptureReferences(template, this.matches));
        return [...new Set(expanded)];
    }

    /**
     * Diffの結果を元の文章に反映する
     * @param content 置き換えたいコンテンツ
     * @param delta diffの処理対象の地点がいくつズレているか 複数diffを順次適用する場合に必要
     */
    apply(content: string, delta = 0): { replaced: string; newDelta: number } | null {
        if (this.newText == null) {
            return null;
        }
        content = content.slice(0, this.index + delta) + this.newText + content.slice(this.index + delta + this.matches[0].length);
        delta += this.newText.length - this.matches[0].length;

        return {
            replaced: content,
            newDelta: delta,
        };
    }

    isEncloser(other: { index: number; tailIndex: number }) {
        return this.index < other.index && other.tailIndex < this.tailIndex;
    }

    isCollide(other: { index: number; tailIndex: number }) {
        if (other.index < this.index && this.index < other.tailIndex) {
            return true;
        }
        if (this.index < other.index && other.index < this.tailIndex) {
            return true;
        }
        return false;
    }

    isBefore(other: { index: number }) {
        return this.index < other.index;
    }

    toJSON() {
        const result: any = {};
        Object.keys(this).forEach((key) => {
            if (key[0] === "_") {
                return;
            }
            const value = (this as any)[key];
            if (value instanceof RegExp) {
                result[key] = `/${value.source}/${value.flags}`;
            } else {
                result[key] = value;
            }
        });
        return result;
    }
}
