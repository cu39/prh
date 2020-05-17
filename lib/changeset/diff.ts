import { Rule } from "../rule";

export interface DiffParams {
    pattern: RegExp;
    expected?: string | string[]; // replaceが必要ないパターンの時渡されない場合がある
    index: number;
    matches: string[];
    rule?: Rule;
}

export class Diff {
    pattern: RegExp;
    expected?: string | string[];
    index: number;
    matches: string[];
    /** @internal */
    _newText?: string;
    rule?: Rule;

    constructor(params: DiffParams) {
        this.pattern = params.pattern;
        this.expected = params.expected;
        this.index = params.index;
        this.matches = params.matches;
        this.rule = params.rule;
    }

    get tailIndex() {
        return this.index + this.matches[0].length;
    }

    get newText(): string | string[] | null {
        if (this._newText != null) {
            return this._newText;
        }

        if (this.expected == null) {
            return null;
        }

        const replacer = (expected: string): string => {
            return expected.replace(/\$([0-9]{1,2})/g, (match: string, g1: string) => {
                const index = parseInt(g1, 10);
                if (index === 0 || (this.matches.length - 1) < index) {
                    return match;
                }
                return this.matches[index] || "";
            });
        };

        if (this.expected instanceof Array) {
            const result: string[] = this.expected.map((exp: string) => {
                return replacer(exp);
            });
            this._newText = result;
        } else {
            const result = replacer(this.expected);
            this._newText = result;
        }
        return this._newText;
    }

    get options(): string[] {
        return [];
    }

    /**
     * Diffの結果を元の文章に反映する
     * @param content 置き換えたいコンテンツ
     * @param delta diffの処理対象の地点がいくつズレているか 複数diffを順次適用する場合に必要
     */
    apply(content: string, delta = 0): { replaced: string; newDelta: number; } | null {
        if (this.newText == null || Array.isArray(this.newText)) {
            return null;
        }
        content = content.slice(0, this.index + delta) + this.newText + content.slice(this.index + delta + this.matches[0].length);
        delta += this.newText.length - this.matches[0].length;

        return {
            replaced: content,
            newDelta: delta,
        };
    }

    isEncloser(other: { index: number; tailIndex: number; }) {
        return this.index < other.index && other.tailIndex < this.tailIndex;
    }

    isCollide(other: { index: number; tailIndex: number; }) {
        if (other.index < this.index && this.index < other.tailIndex) {
            return true;
        }
        if (this.index < other.index && other.index < this.tailIndex) {
            return true;
        }
        return false;
    }

    isBefore(other: { index: number; }) {
        return this.index < other.index;
    }

    toJSON() {
        const result: any = {};
        Object.keys(this).forEach(key => {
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
