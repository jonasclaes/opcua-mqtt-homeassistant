import assert from "node:assert/strict";
import { test } from "node:test";
import { createTestEntity } from "../../testing/fakes.ts";
import { createHomeAssistantDiscoveryPayloadFromEntity } from "./config.ts";

test("creates a discovery payload for an on/off light", () => {
  const payload = createHomeAssistantDiscoveryPayloadFromEntity(
    createTestEntity(["on_off"])
  );

  assert.equal(payload.platform, "light");
  assert.equal(payload.schema, "json");
  assert.equal(payload.unique_id, "KitchenLight");
  assert.equal(
    payload.command_topic,
    "opcua-mqtt-homeassistant/light/KitchenLight/command"
  );
  assert.equal(
    payload.state_topic,
    "opcua-mqtt-homeassistant/light/KitchenLight/state"
  );
  assert.deepEqual(payload.supported_color_modes, ["onoff"]);
  assert.equal(payload.brightness, undefined);
  assert.deepEqual(payload.availability, [
    {
      topic: "opcua-mqtt-homeassistant/status",
      payload_available: "online",
      payload_not_available: "offline",
    },
  ]);
  assert.deepEqual(payload.device, {
    identifiers: ["KitchenLight"],
    name: "Kitchen Light",
    manufacturer: "jonasclaes.be",
    model: "LIGHT-UA",
    sw_version: "v2.0.0",
  });
});

test("creates a discovery payload for a dimmable light", () => {
  const payload = createHomeAssistantDiscoveryPayloadFromEntity(
    createTestEntity(["on_off", "brightness"])
  );

  assert.deepEqual(payload.supported_color_modes, ["brightness"]);
  assert.equal(payload.brightness, true);
  assert.equal(payload.brightness_scale, 100);
});
