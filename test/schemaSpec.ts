import { describe, it, expect } from "vitest";

import * as fs from "fs";

// prh.schema.json は lib/raw.ts の型から生成される（npm run generate-schema）。
// バリデータは依存に持たないので、生成結果の構造を直接確かめる。
const schema = JSON.parse(fs.readFileSync("prh.schema.json", { encoding: "utf8" }));
const ruleSchema = schema.definitions.Rule;

function acceptedTypes(property: any): string[] {
    if (property.anyOf) {
        return property.anyOf.flatMap((sub: any) => acceptedTypes(sub));
    }
    return Array.isArray(property.type) ? property.type : [property.type];
}

describe("prh.schema.json", () => {
    describe("Rule", () => {
        it("does not require expected", () => {
            expect(ruleSchema.required ?? []).not.toContain("expected");
        });
        it("accepts a string or null as expected", () => {
            expect(acceptedTypes(ruleSchema.properties.expected).sort()).toEqual(["null", "string"]);
        });
        it("accepts an array of strings as candidates", () => {
            expect(acceptedTypes(ruleSchema.properties.candidates)).toEqual(["array"]);
            expect(ruleSchema.properties.candidates.items).toEqual({ type: "string" });
        });
    });
});
