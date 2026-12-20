/**
 * CLIの既定出力で、検出した文字列と置換候補を`before → after`の形にする。
 * 候補が複数ある場合は`before → 作り | 創り | 造り`のように並べる（先頭が既定候補）。
 * 候補が無い場合はnullを返し、表示しない。
 */
export function formatReplacement(before: string, candidates: string[]): string | null {
    if (candidates.length === 0) {
        return null;
    }
    return `${before} → ${candidates.join(" | ")}`;
}
