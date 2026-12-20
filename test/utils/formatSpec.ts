import { describe, it, expect } from "vitest";

import { formatReplacement } from "../../lib/utils/format.js";

describe("format", () => {
    describe("formatReplacement", () => {
        it("shows a single candidate as before", () => {
            expect(formatReplacement("jquery", ["jQuery"])).toBe("jquery → jQuery");
        });
        it("keeps an empty replacement of a deletion rule", () => {
            expect(formatReplacement("えーと", [""])).toBe("えーと → ");
        });
        it("joins multiple candidates with the default candidate first", () => {
            expect(formatReplacement("つくり", ["作り", "創り", "造り"])).toBe("つくり → 作り | 創り | 造り");
        });
        it("returns null when there is no candidate", () => {
            expect(formatReplacement("つくり", [])).toBe(null);
        });
    });
});
