import { describe, it, expect } from "vitest";

import { ChangeSet } from "../lib/changeset/index.js";
import { Rule } from "../lib/rule.js";

describe("Rule", () => {
    it("parse raw.Rule", () => {
        const rule = new Rule({
            expected: "vvakame",
        });

        expect(rule.pattern).toBeInstanceOf(RegExp);
    });
    it("parse pattern same as patterns", () => {
        const ruleA = new Rule({
            expected: "vvakame",
            pattern: "/vvakame/i",
        });
        const ruleB = new Rule({
            expected: "vvakame",
            pattern: ["/vvakame/i"],
        });

        expect(ruleA.pattern.flags).toBe(ruleB.pattern.flags);
    });
    describe("#_patternToRegExp", () => {
        it("filled pattern from null, expected spread to alphabet, number", () => {
            const rule = new Rule({
                expected: "vv",
                pattern: null,
            });

            expect(rule.pattern.source).toBe("[VvＶｖ][VvＶｖ]");
            expect(rule.pattern.global).toBe(true);
        });
        it("filled pattern from null, expected spread to alphabet, number with word boundary", () => {
            const rule = new Rule({
                expected: "vv",
                pattern: null,
                options: {
                    wordBoundary: true,
                },
            });

            expect(rule.pattern.source).toBe("\\b[VvＶｖ][VvＶｖ]\\b");
            expect(rule.pattern.global).toBe(true);
        });
        it("filled pattern from string (not regexp style)", () => {
            const rule = new Rule({
                expected: "vv",
                pattern: "vv",
            });

            expect(rule.pattern.source).toBe("vv");
            expect(rule.pattern.global).toBe(true);
        });
        it("filled pattern from string (not regexp style)", () => {
            const rule = new Rule({
                expected: "vv",
                pattern: "vv",
                options: {
                    wordBoundary: true,
                },
            });

            expect(rule.pattern.source).toBe("\\bvv\\b");
            expect(rule.pattern.global).toBe(true);
        });

        it("filled pattern from string[], string with word boundary", () => {
            const rule = new Rule({
                expected: "vv",
                pattern: ["VV", "AA"],
                options: {
                    wordBoundary: true,
                },
            });

            expect(rule.pattern.source).toBe("(?:\\bVV\\b|\\bAA\\b)");
            expect(rule.pattern.flags).toBe("gmu");
            expect(rule.pattern.global).toBe(true);
        });
        it("filled pattern from string[] (regexp style), string with word boundary", () => {
            const rule = new Rule({
                expected: "vv",
                pattern: ["/VV/i", "/AA/i"],
                options: {
                    wordBoundary: true,
                },
            });

            expect(rule.pattern.source).toBe("(?:\\bVV\\b|\\bAA\\b)");
            expect(rule.pattern.flags).toBe("gimu");
            expect(rule.pattern.global).toBe(true);
        });
        it("filled pattern from string (regexp style)", () => {
            const rule = new Rule({
                expected: "vv",
                pattern: "/vv/m",
            });

            expect(rule.pattern.source).toBe("vv");
            expect(rule.pattern.global).toBe(true);
            expect(rule.pattern.multiline).toBe(true);
        });
        it("filled pattern from string[]", () => {
            const rule = new Rule({
                expected: "vv",
                pattern: ["/vv/", "aa"],
            });

            expect(rule.pattern.source).toBe("(?:vv|aa)");
            expect(rule.pattern.global).toBe(true);
        });
        it("filled pattern**s** from string", () => {
            const rule = new Rule({
                expected: "vv",
                patterns: "vv",
            });

            expect(rule.pattern.source).toBe("vv");
            expect(rule.pattern.global).toBe(true);
        });
        it("filled pattern**s** from string[]", () => {
            const rule = new Rule({
                expected: "vv",
                patterns: ["/vv/", "aa"],
            });

            expect(rule.pattern.source).toBe("(?:vv|aa)");
            expect(rule.pattern.global).toBe(true);
        });
        it("keep s flag from string (regexp style)", () => {
            const rule = new Rule({
                expected: "AB",
                pattern: "/A.B/s",
                specs: [
                    {
                        from: "A\nB",
                        to: "AB",
                    },
                ],
            });

            expect(rule.pattern.dotAll).toBe(true);
            expect(rule.applyRule("A\nB").length).toBe(1);
        });
        it("keep s flag from string[] (regexp style)", () => {
            const rule = new Rule({
                expected: "AB",
                patterns: ["/A.B/s"],
            });

            expect(rule.pattern.dotAll).toBe(true);
            expect(rule.applyRule("A\nB").length).toBe(1);
        });
        it("reject empty pattern", () => {
            expect(() => {
                new Rule({
                    expected: "vv",
                    pattern: "",
                });
            }).toThrow();
        });
    });
    describe("#_shouldIgnore", () => {
        it("ignore expected only pattern", () => {
            const rule = new Rule({
                expected: "vv",
                pattern: null,
            });

            expect(rule._shouldIgnore({ expected: "vv" })).toBe(true);
        });
        it("ignore expected only pattern", () => {
            const rule = new Rule({
                expected: "vv",
                pattern: "vv",
            });

            expect(rule._shouldIgnore({ pattern: "/vv/gmu" })).toBe(true);
        });
    });
    describe("#applyRule", () => {
        it("can process regexpMustEmpty", () => {
            const rule = new Rule({
                expected: "レイヤ",
                pattern: "/(プ)?レイヤー/",
                regexpMustEmpty: "$1",
                specs: [
                    {
                        from: "レイヤー",
                        to: "レイヤ",
                    },
                    {
                        from: "プレイヤー",
                        to: "プレイヤー",
                    },
                ],
            });
            const diffs = rule.applyRule("レイヤーとプレイヤー");
            expect(diffs.length).toBe(1);
            expect(diffs[0].expected).toBe("レイヤ");
        });
        it("supports native negative lookbehind", () => {
            const rule = new Rule({
                expected: "レイヤ",
                pattern: "/(?<!プ)レイヤー/",
                specs: [
                    {
                        from: "レイヤー",
                        to: "レイヤ",
                    },
                    {
                        from: "プレイヤー",
                        to: "プレイヤー",
                    },
                ],
            });
            const diffs = rule.applyRule("レイヤーとプレイヤー");
            expect(diffs.length).toBe(1);
            expect(diffs[0].expected).toBe("レイヤ");
        });
        it("native negative lookbehind and regexpMustEmpty produce the same diffs", () => {
            const content = "広義のソフトウエア と 日経ソフトウエア と ソフトウエア";
            const specs = [
                {
                    from: "広義のソフトウエア",
                    to: "広義のソフトウェア",
                },
                {
                    from: "日経ソフトウエア",
                    to: "日経ソフトウエア",
                },
            ];
            const regexpMustEmptyRule = new Rule({
                expected: "ソフトウェア",
                pattern: "/(日経)?ソフトウエア/",
                regexpMustEmpty: "$1",
                specs,
            });
            const lookbehindRule = new Rule({
                expected: "ソフトウェア",
                pattern: "/(?<!日経)ソフトウエア/",
                specs,
            });
            const viaMustEmpty = regexpMustEmptyRule.applyRule(content);
            const viaLookbehind = lookbehindRule.applyRule(content);
            expect(viaLookbehind.map((d) => d.matches[0])).toEqual(viaMustEmpty.map((d) => d.matches[0]));
            expect(viaLookbehind.map((d) => d.index)).toEqual(viaMustEmpty.map((d) => d.index));
        });
        it("throws when regexpMustEmpty is not in $1 format", () => {
            expect(
                () =>
                    new Rule({
                        expected: "こと",
                        pattern: "/(記)?事/",
                        regexpMustEmpty: "1",
                        specs: [
                            {
                                from: "その事",
                                to: "そのこと",
                            },
                        ],
                    }),
            ).toThrow(/\$1 format/);
        });
        it("applies regexpMustEmpty to the referenced capture group", () => {
            const rule = new Rule({
                expected: "こと",
                pattern: "/(大|記)?(出来)?事/",
                regexpMustEmpty: "$2",
                specs: [
                    {
                        from: "その事",
                        to: "そのこと",
                    },
                    {
                        from: "記事",
                        to: "こと",
                    },
                    {
                        from: "大事",
                        to: "こと",
                    },
                    {
                        from: "出来事",
                        to: "出来事",
                    },
                ],
            });
            const diffs = rule.applyRule("その事 記事 大事 出来事");
            expect(diffs.map((d) => d.matches[0])).toEqual(["事", "記事", "大事"]);
        });
        it("treats a plain string pattern as a literal, not a regex", () => {
            const rule = new Rule({
                expected: "ソフトウェア",
                pattern: "(?<!日経)ソフトウエア",
            });
            // スラッシュなしの素の文字列はそのままエスケープされ、その文字列自体にのみマッチする
            const diffs = rule.applyRule("広義のソフトウエア と (?<!日経)ソフトウエア");
            expect(diffs.length).toBe(1);
            expect(diffs[0].matches[0]).toBe("(?<!日経)ソフトウエア");
        });
        it("supports native negative lookbehind in a patterns array", () => {
            // 各パターンが他方では拾えない表記を担当し、どちらでも否定後読みが効くことを確かめる
            const rule = new Rule({
                expected: "ソフトウェア",
                patterns: ["/(?<!日経)ソフトウエア/", "/(?<!日経)ソフトウヱア/"],
                specs: [
                    {
                        from: "広義のソフトウエア",
                        to: "広義のソフトウェア",
                    },
                    {
                        from: "広義のソフトウヱア",
                        to: "広義のソフトウェア",
                    },
                    {
                        from: "日経ソフトウエア",
                        to: "日経ソフトウエア",
                    },
                    {
                        from: "日経ソフトウヱア",
                        to: "日経ソフトウヱア",
                    },
                ],
            });
            const diffs = rule.applyRule("日経ソフトウエア ソフトウエア 日経ソフトウヱア ソフトウヱア");
            expect(diffs.map((d) => d.matches[0])).toEqual(["ソフトウエア", "ソフトウヱア"]);
        });
        it("excludes a match equal to a candidate when expected is omitted", () => {
            const rule = new Rule({
                candidates: ["作る", "創る"],
                pattern: ["つくる", "作る", "創る"],
            });
            expect(rule.applyRule("作る 創る つくる").map((d) => d.matches[0])).toEqual(["つくる"]);
        });
        it("excludes a match equal to expected or any other candidate", () => {
            const rule = new Rule({
                expected: "作る",
                candidates: ["創る"],
                pattern: ["つくる", "作る", "創る"],
            });
            expect(rule.applyRule("作る 創る つくる").map((d) => d.matches[0])).toEqual(["つくる"]);
        });
        it("returns no diffs when expected equals matched text", () => {
            const rule = new Rule({
                expected: "Web",
            });
            const diffs = rule.applyRule("ここでWebです");
            expect(diffs.length).toBe(0);
        });
    });
    describe("#check", () => {
        it("succeed spec", () => {
            new Rule({
                expected: "vvakame",
                specs: [
                    {
                        from: "ＶＶＡＫＡＭＥ",
                        to: "vvakame",
                    },
                ],
            });
        });
        it("failed spec", () => {
            expect(() => {
                new Rule({
                    expected: "vvakame",
                    specs: [
                        {
                            from: "masahiro",
                            to: "vvakame",
                        },
                    ],
                });
            }).toThrow();
        });
    });
    describe("candidates", () => {
        it("keeps expected and candidates of a plain string rule as before", () => {
            const rule = new Rule({
                expected: "vvakame",
            });

            expect(rule.expected).toBe("vvakame");
            expect(rule.candidates).toEqual([]);
            expect(JSON.parse(JSON.stringify(rule))).not.toHaveProperty("candidates");
        });
        it("accepts candidates with expected as the default candidate", () => {
            const rule = new Rule({
                expected: "作$1",
                candidates: ["作$1", "創$1", "造$1"],
                pattern: "/つく([らりるれろ])/",
            });

            expect(rule.expected).toBe("作$1");
            expect(rule.candidates).toEqual(["作$1", "創$1", "造$1"]);
            expect(JSON.parse(JSON.stringify(rule)).candidates).toEqual(["作$1", "創$1", "造$1"]);
        });
        it("accepts candidates without expected", () => {
            const rule = new Rule({
                candidates: ["作$1", "創$1", "造$1"],
                pattern: "/つく([らりるれろ])/",
            });

            expect(rule.expected).toBe(null);
            expect(rule.candidates).toEqual(["作$1", "創$1", "造$1"]);
        });
        it("treats explicit null expected the same as omitted", () => {
            const rule = new Rule({
                expected: null,
                candidates: ["作$1", "創$1"],
                pattern: "/つく([らりるれろ])/",
            });
            const diffs = rule.applyRule("つくります");

            expect(rule.expected).toBe(null);
            expect(diffs[0].newText).toBe(null);
            expect(diffs[0].candidates).toEqual(["作り", "創り"]);
        });
        it("produces diffs without newText when expected is omitted", () => {
            const rule = new Rule({
                candidates: ["作$1", "創$1"],
                pattern: "/つく([らりるれろ])/",
            });
            const diffs = rule.applyRule("つくります");

            expect(diffs.length).toBe(1);
            expect(diffs[0].newText).toBe(null);
        });
        it("passes candidates to diffs", () => {
            const rule = new Rule({
                expected: "作$1",
                candidates: ["創$1", "造$1"],
                pattern: "/つく([らりるれろ])/",
            });
            const diffs = rule.applyRule("つくります");

            expect(diffs[0].candidates).toEqual(["作り", "創り", "造り"]);
        });
        it("requires expected or candidates", () => {
            expect(() => new Rule({ pattern: "vv" })).toThrow("expected or candidates is required");
            expect(() => new Rule({ candidates: [], pattern: "vv" })).toThrow("expected or candidates is required");
        });
        it("requires expected when pattern is omitted", () => {
            expect(() => new Rule({ candidates: ["vv", "VV"] })).toThrow("expected is required when pattern is omitted");
        });
        it("rejects candidates that is not an array of strings", () => {
            expect(() => new Rule({ expected: "vv", candidates: "vv" as any })).toThrow("candidates must be an array of strings");
            expect(() => new Rule({ expected: "vv", candidates: ["vv", 1] as any })).toThrow("candidates must be an array of strings");
        });
        it("does not replace on spec when expected is omitted", () => {
            new Rule({
                candidates: ["作$1", "創$1"],
                pattern: "/つく([らりるれろ])/",
                specs: [{ from: "つくります", to: "つくります" }],
            });
        });
        it("reports pattern in spec failure when expected is omitted", () => {
            expect(() => {
                new Rule({
                    candidates: ["作$1", "創$1"],
                    pattern: "/つく([らりるれろ])/",
                    specs: [{ from: "つくります", to: "作ります" }],
                });
            }).toThrow(/^\/つく\(\[らりるれろ\]\)\/gmu spec failed\./);
        });
    });

    describe("candidates: 候補と一致した箇所の除外", () => {
        // 候補自身にも一致するpatternでないと、除外の有無を区別できない
        const pattern = "/(?:つく|作|創)([らりるれろ])/";

        function replaceAll(rule: Rule, content: string) {
            return new ChangeSet({ content, diffs: rule.applyRule(content) }).applyChangeSets(content);
        }

        it("compares with candidates after expanding $n", () => {
            const rule = new Rule({ expected: "作$1", candidates: ["創$1"], pattern });

            expect(rule.applyRule("作り 創る つくれ").map((d) => d.matches[0])).toEqual(["つくれ"]);
        });
        it("reports a match that is not a candidate even if the pattern covers it", () => {
            const rule = new Rule({ expected: "作$1", candidates: ["創$1"], pattern: "/(?:つく|作|創|造)([らりるれろ])/" });

            expect(rule.applyRule("造り").map((d) => d.candidates)).toEqual([["作り", "創り"]]);
        });
        it("keeps candidates and replaces the others with expected on bulk replacement", () => {
            const rule = new Rule({ expected: "作$1", candidates: ["創$1"], pattern });

            expect(replaceAll(rule, "創り、作り、つくり")).toBe("創り、作り、作り");
        });
        it("keeps comparing with unexpanded expected for a rule without candidates", () => {
            // 文字列ルールは本家と同じ挙動に保つ（candidatesが空配列の場合も同じ）
            for (const candidates of [undefined, []]) {
                const rule = new Rule({ expected: "作$1", candidates, pattern });

                expect(rule.applyRule("作り").map((d) => d.newText)).toEqual(["作り"]);
            }
        });
        it.each([
            { from: "つくり", to: "作り" },
            { from: "創り", to: "創り" },
        ])("passes a spec from $from to $to", ({ from, to }) => {
            expect(() => new Rule({ expected: "作$1", candidates: ["創$1"], pattern, specs: [{ from, to }] })).not.toThrow();
        });
        it.each([
            { from: "つくり", to: "創り" },
            { from: "創り", to: "作り" },
        ])("fails a spec from $from to $to", ({ from, to }) => {
            expect(() => new Rule({ expected: "作$1", candidates: ["創$1"], pattern, specs: [{ from, to }] })).toThrow("spec failed");
        });
        it("passes a spec without expected only when nothing changes", () => {
            const rule = { candidates: ["作$1", "創$1"], pattern };

            expect(() => new Rule({ ...rule, specs: [{ from: "つくり", to: "つくり" }] })).not.toThrow();
            expect(() => new Rule({ ...rule, specs: [{ from: "つくり", to: "作り" }] })).toThrow("spec failed");
        });
    });
});
