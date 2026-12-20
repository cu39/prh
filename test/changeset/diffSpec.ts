import { describe, it, expect } from "vitest";

import { Diff } from "../../lib/changeset/diff.js";

describe("Diff", () => {
    describe(".newText", () => {
        it("hold new text", () => {
            const pattern = /(?:以下|下記)(の|に)/;
            const expected = "次$1";
            const base = "つきまして以下の記述では";

            const matches = pattern.exec(base)!;
            const diff = new Diff({ pattern, expected, index: matches.index, matches });
            expect(diff.newText).toBe("次の");
        });
    });
    describe(".candidates", () => {
        const pattern = /つく([らりるれろ])/;
        const base = "システムをつくり出す";

        it("holds newText only for a rule without candidates", () => {
            const matches = pattern.exec(base)!;
            const diff = new Diff({ pattern, expected: "作$1", index: matches.index, matches });
            expect(diff.candidates).toEqual(["作り"]);
        });
        it("puts expected first as the default candidate", () => {
            const matches = pattern.exec(base)!;
            const diff = new Diff({ pattern, expected: "造$1", candidates: ["作$1", "創$1"], index: matches.index, matches });
            expect(diff.candidates).toEqual(["造り", "作り", "創り"]);
            expect(diff.newText).toBe("造り");
        });
        it("removes duplicates after expanding capture references", () => {
            const matches = pattern.exec(base)!;
            const diff = new Diff({ pattern, expected: "作$1", candidates: ["作$1", "作り", "創$1"], index: matches.index, matches });
            expect(diff.candidates).toEqual(["作り", "創り"]);
        });
        it("holds candidates only and no newText when expected is omitted", () => {
            const matches = pattern.exec(base)!;
            const diff = new Diff({ pattern, candidates: ["作$1", "創$1"], index: matches.index, matches });
            expect(diff.candidates).toEqual(["作り", "創り"]);
            expect(diff.newText).toBe(null);
        });
        it("is empty when neither expected nor candidates is given", () => {
            const matches = pattern.exec(base)!;
            const diff = new Diff({ pattern, index: matches.index, matches });
            expect(diff.candidates).toEqual([]);
        });
        it("does not appear in toJSON output", () => {
            const matches = pattern.exec(base)!;
            const diff = new Diff({ pattern, expected: "作$1", candidates: ["創$1"], index: matches.index, matches });
            expect(JSON.parse(JSON.stringify(diff))).not.toHaveProperty("candidates");
        });
    });
});
