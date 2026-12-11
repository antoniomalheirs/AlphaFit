import { describe, it, expect } from "vitest";
import { cn } from "./utils";

describe("cn utility", () => {
    it("should merge classes", () => {
        expect(cn("a", "b")).toBe("a b");
    });

    it("should ignore falsy values", () => {
        expect(cn("a", false, null, undefined, "b")).toBe("a b");
    });
});
