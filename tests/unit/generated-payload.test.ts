import test from "node:test";
import assert from "node:assert/strict";
import { isValidGeneratedPayload } from "../../src/app/api/ai/generate/route";

test("accepts a complete GUI payload", () => {
  const payload = JSON.stringify({
    gui: { elements: [{ type: "ScreenGui", parentId: null }] },
  });
  assert.equal(isValidGeneratedPayload(payload), true);
});

test("rejects empty, incomplete and non-JSON payloads", () => {
  assert.equal(isValidGeneratedPayload("{}"), false);
  assert.equal(isValidGeneratedPayload('{"gui":{"elements":[]}}'), false);
  assert.equal(isValidGeneratedPayload("not-json"), false);
});
