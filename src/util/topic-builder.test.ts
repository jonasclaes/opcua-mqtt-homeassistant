import assert from "node:assert/strict";
import { test } from "node:test";
import { createTestEntity } from "../testing/fakes.ts";
import {
  buildHomeAssistantCommandTopicName,
  buildHomeAssistantConfigTopicName,
  buildHomeAssistantStateTopicName,
} from "./topic-builder.ts";

test("builds the Home Assistant topics of a light", () => {
  const entity = createTestEntity();

  assert.equal(
    buildHomeAssistantConfigTopicName(entity),
    "homeassistant/light/opcua-mqtt-homeassistant/KitchenLight/config"
  );
  assert.equal(
    buildHomeAssistantStateTopicName(entity),
    "opcua-mqtt-homeassistant/light/KitchenLight/state"
  );
  assert.equal(
    buildHomeAssistantCommandTopicName(entity),
    "opcua-mqtt-homeassistant/light/KitchenLight/command"
  );
});
