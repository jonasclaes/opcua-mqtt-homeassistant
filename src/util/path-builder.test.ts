import assert from "node:assert/strict";
import { test } from "node:test";
import { createPathBuilder } from "./path-builder.ts";

const entity = () => createPathBuilder("root").entity("Lamp");

test("builds device paths", () => {
  assert.equal(
    entity().device().manufacturer(),
    `root."Lamp"."device"."manufacturer"`
  );
  assert.equal(entity().device().model(), `root."Lamp"."device"."model"`);
  assert.equal(entity().device().version(), `root."Lamp"."device"."version"`);
  assert.equal(entity().device().type(), `root."Lamp"."device"."type"`);
  assert.equal(entity().device().name(), `root."Lamp"."device"."name"`);
  assert.equal(
    entity().device().capabilities().onOff(),
    `root."Lamp"."device"."capabilities"."on_off"`
  );
  assert.equal(
    entity().device().capabilities().brightness(),
    `root."Lamp"."device"."capabilities"."brightness"`
  );
});

test("builds status paths", () => {
  assert.equal(entity().status().path, `root."Lamp"."status"`);
  assert.equal(entity().status().onOff(), `root."Lamp"."status"."on"`);
  assert.equal(
    entity().status().brightness(),
    `root."Lamp"."status"."brightness"`
  );
});

test("builds control paths", () => {
  assert.equal(entity().control().onOff(), `root."Lamp"."control"."on"`);
  assert.equal(
    entity().control().brightness(),
    `root."Lamp"."control"."brightness"`
  );
});
