import { describe, expect, it } from "vitest";
import {
  parseVisitorSessionNote,
  serializeVisitorSessionNote,
} from "./visitorSessionNote";

describe("visitorSessionNote", () => {
  it("keeps a plain note as plain text", () => {
    expect(
      serializeVisitorSessionNote({ color: null, text: "  疑似同行  " }),
    ).toBe("疑似同行");
    expect(parseVisitorSessionNote("疑似同行")).toEqual({
      color: null,
      text: "疑似同行",
    });
  });

  it("stores a color and sentence as JSON and reads them back", () => {
    const stored = serializeVisitorSessionNote({
      color: "rose",
      text: "外挂，反复刷价格",
    });
    expect(stored).toBe('{"c":"rose","t":"外挂，反复刷价格"}');
    expect(parseVisitorSessionNote(stored)).toEqual({
      color: "rose",
      text: "外挂，反复刷价格",
    });
  });

  it("keeps line breaks inside the JSON text", () => {
    const stored = serializeVisitorSessionNote({
      color: "mint",
      text: "自己\n测试账号",
    });
    expect(parseVisitorSessionNote(stored).text).toBe("自己\n测试账号");
  });

  it("treats a non-note JSON string as plain text", () => {
    expect(parseVisitorSessionNote('{"hello":1}')).toEqual({
      color: null,
      text: '{"hello":1}',
    });
    expect(parseVisitorSessionNote("{not json")).toEqual({
      color: null,
      text: "{not json",
    });
  });

  it("drops an unknown color but keeps the sentence", () => {
    expect(parseVisitorSessionNote('{"c":"neon","t":"客户"}')).toEqual({
      color: null,
      text: "客户",
    });
  });

  it("clears an empty note", () => {
    expect(
      serializeVisitorSessionNote({ color: null, text: "   " }),
    ).toBeNull();
  });

  it("can store a color with no sentence", () => {
    const stored = serializeVisitorSessionNote({ color: "sky", text: "" });
    expect(parseVisitorSessionNote(stored)).toEqual({
      color: "sky",
      text: "",
    });
  });

  it("keeps the stored string within 500 characters", () => {
    const stored = serializeVisitorSessionNote({
      color: "violet",
      text: "客".repeat(600),
    });
    expect(stored).not.toBeNull();
    expect(stored!.length).toBeLessThanOrEqual(500);
    const parsed = parseVisitorSessionNote(stored);
    expect(parsed.color).toBe("violet");
    expect(parsed.text.startsWith("客")).toBe(true);
    expect(parsed.text.length).toBeLessThan(600);
  });
});
