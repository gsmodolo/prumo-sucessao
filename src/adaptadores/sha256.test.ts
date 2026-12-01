// O SHA-256 da cadeia de auditoria no navegador tem de dar o mesmo que o SHA-256 do Node, para qualquer texto.
import { createHash } from "node:crypto";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sha256 } from "./sha256";

const doNode = (t: string) => createHash("sha256").update(t, "utf8").digest("hex");

describe("SHA-256 da auditoria", () => {
  it("bate com os vetores conhecidos (texto vazio e 'abc')", () => {
    expect(sha256("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("dá o mesmo que o Node para qualquer texto, com acento e em qualquer tamanho (300 casos)", () => {
    fc.assert(
      fc.property(fc.string({ unit: "grapheme", maxLength: 300 }), (t) => {
        expect(sha256(t)).toBe(doNode(t));
      }),
      { numRuns: 300 },
    );
    for (const n of [55, 56, 63, 64, 65, 119, 120, 1000]) expect(sha256("ç".repeat(n))).toBe(doNode("ç".repeat(n)));
  });
});
