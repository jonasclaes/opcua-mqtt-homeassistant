import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  createFakeConfigService,
  createFakeLogger,
  createFakeMqttService,
  createFakeOpcuaService,
  createTestEntity,
  ROOT_PATH,
} from "../testing/fakes.ts";
import { createEntityService } from "./entity.service.ts";

const CONFIG_TOPIC =
  "homeassistant/light/opcua-mqtt-homeassistant/KitchenLight/config";
const STATE_TOPIC = "opcua-mqtt-homeassistant/light/KitchenLight/state";
const COMMAND_TOPIC = "opcua-mqtt-homeassistant/light/KitchenLight/command";
const LIGHT_PATH = `${ROOT_PATH}."KitchenLight"`;
const STATUS_PATH = `${LIGHT_PATH}."status"`;
const CONTROL_PATH = `${LIGHT_PATH}."control"`;

const setup = async (
  values: Record<string, unknown> = {},
  browseNames: string[] = []
) => {
  const { logger, warnings, errors } = createFakeLogger();
  const mqtt = createFakeMqttService();
  const opcua = createFakeOpcuaService(values, browseNames);
  const service = await createEntityService(
    logger,
    createFakeConfigService(),
    opcua.service,
    mqtt.service
  );

  return { service, mqtt, opcua, warnings, errors };
};

const deviceValues = (systemName: string, model: string) => {
  const device = `${ROOT_PATH}."${systemName}"."device"`;
  return {
    [`${device}."manufacturer"`]: "jonasclaes.be",
    [`${device}."model"`]: model,
    [`${device}."version"`]: "v2.0.0",
    [`${device}."type"`]: "LIGHT",
    [`${device}."name"`]: systemName,
    [`${device}."capabilities"."on_off"`]: true,
    [`${device}."capabilities"."brightness"`]: false,
  };
};

test("discovers supported entities and skips unsupported ones", async () => {
  const { service } = await setup(
    {
      ...deviceValues("KitchenLight", "LIGHT-UA"),
      ...deviceValues("Toaster", "TOASTER-UA"),
    },
    ["KitchenLight", "Toaster"]
  );

  assert.deepEqual(await service.discoverEntities(), [
    createTestEntity(["on_off"]),
  ]);
});

test("registers an entity through MQTT discovery", async () => {
  const { service, mqtt, opcua } = await setup();

  await service.registerEntities([createTestEntity()]);

  assert.deepEqual(mqtt.subscriptions, [COMMAND_TOPIC]);
  assert.deepEqual(Object.keys(opcua.callbacks), [STATUS_PATH]);
  assert.deepEqual(
    mqtt.published.map(({ topic }) => topic),
    [CONFIG_TOPIC]
  );
  assert.equal(JSON.parse(mqtt.published[0].message).unique_id, "KitchenLight");
});

describe("state updates", () => {
  test("publishes state and brightness of a dimmable light", async () => {
    const { service, mqtt, opcua } = await setup();
    await service.registerEntity(createTestEntity());

    await opcua.emitChange(STATUS_PATH, { on: true, brightness: 40 });

    const last = mqtt.published.at(-1);
    assert.ok(last);
    assert.equal(last.topic, STATE_TOPIC);
    assert.deepEqual(JSON.parse(last.message), { state: "ON", brightness: 40 });
  });

  test("publishes only the state of an on/off light", async () => {
    const { service, mqtt, opcua } = await setup();
    await service.registerEntity(createTestEntity(["on_off"]));

    await opcua.emitChange(STATUS_PATH, { on: false, brightness: 40 });

    assert.deepEqual(JSON.parse(mqtt.published.at(-1)!.message), {
      state: "OFF",
    });
  });

  test("ignores incomplete values", async () => {
    const { service, mqtt, opcua } = await setup();
    await service.registerEntity(createTestEntity());

    await opcua.emitChange(STATUS_PATH, { on: true });

    assert.equal(mqtt.published.length, 1); // only the discovery config
  });
});

describe("commands", () => {
  const send = async (on: boolean, command: object) => {
    const context = await setup({
      [`${STATUS_PATH}."on"`]: on,
      [`${CONTROL_PATH}."on"`]: false,
    });
    await context.service.registerEntity(createTestEntity());
    await context.mqtt.receive(COMMAND_TOPIC, JSON.stringify(command));
    return context;
  };

  const toggle = [{ nodeId: `${CONTROL_PATH}."on"`, value: true }];

  test("ON toggles the control of a light that is off", async () => {
    assert.deepEqual((await send(false, { state: "ON" })).opcua.writes, toggle);
  });

  test("OFF toggles the control of a light that is on", async () => {
    assert.deepEqual((await send(true, { state: "OFF" })).opcua.writes, toggle);
  });

  test("does nothing when the light is already in the wanted state", async () => {
    assert.deepEqual((await send(true, { state: "ON" })).opcua.writes, []);
    assert.deepEqual((await send(false, { state: "OFF" })).opcua.writes, []);
  });

  test("writes brightness", async () => {
    assert.deepEqual((await send(true, { brightness: 55 })).opcua.writes, [
      { nodeId: `${CONTROL_PATH}."brightness"`, value: 55 },
    ]);
  });

  test("rejects invalid brightness", async () => {
    const { opcua, warnings } = await send(true, { brightness: "bright" });
    assert.deepEqual(opcua.writes, []);
    assert.equal(warnings.length, 1);
  });
});

describe("Home Assistant restart", () => {
  const STATUS_TOPIC = "homeassistant/status";

  const setupRegistered = async (values: Record<string, unknown> = {}) => {
    const context = await setup(values);
    const entities = [createTestEntity()];
    await context.service.keepEntitiesRegistered(entities);
    await context.service.registerEntities(entities);
    return context;
  };

  test("republishes config and the latest state when it comes online", async () => {
    const { mqtt, opcua } = await setupRegistered();
    await opcua.emitChange(STATUS_PATH, { on: false, brightness: 0 });
    await opcua.emitChange(STATUS_PATH, { on: true, brightness: 40 });
    const config = mqtt.published[0];
    mqtt.published.length = 0;

    await mqtt.receive(STATUS_TOPIC, "online");

    assert.ok(mqtt.subscriptions.includes(STATUS_TOPIC));
    assert.deepEqual(mqtt.published, [
      config,
      {
        topic: STATE_TOPIC,
        message: JSON.stringify({ state: "ON", brightness: 40 }),
        retain: true,
      },
    ]);
  });

  test("republishes only the config when no state is known yet", async () => {
    const { mqtt } = await setupRegistered();
    mqtt.published.length = 0;

    await mqtt.receive(STATUS_TOPIC, "online");

    assert.deepEqual(
      mqtt.published.map(({ topic }) => topic),
      [CONFIG_TOPIC]
    );
  });

  test("republishes config and state after an MQTT reconnect", async () => {
    const { mqtt, opcua } = await setupRegistered();
    await opcua.emitChange(STATUS_PATH, { on: true, brightness: 40 });
    mqtt.published.length = 0;

    await mqtt.reconnect();

    assert.deepEqual(
      mqtt.published.map(({ topic }) => topic),
      [CONFIG_TOPIC, STATE_TOPIC]
    );
  });

  test("ignores Home Assistant going offline", async () => {
    const { mqtt } = await setupRegistered();
    mqtt.published.length = 0;

    await mqtt.receive(STATUS_TOPIC, "offline");

    assert.deepEqual(mqtt.published, []);
  });

  test("does not handle commands twice after a restart", async () => {
    const { mqtt, opcua } = await setupRegistered({
      [`${STATUS_PATH}."on"`]: false,
      [`${CONTROL_PATH}."on"`]: false,
    });

    await mqtt.receive(STATUS_TOPIC, "online");
    await mqtt.receive(COMMAND_TOPIC, JSON.stringify({ state: "ON" }));

    assert.equal(opcua.writes.length, 1);
    assert.equal(opcua.callbacks[STATUS_PATH].length, 1);
  });

  test("logs publish failures instead of crashing", async () => {
    const { mqtt, errors } = await setupRegistered();
    mqtt.service.publish = async () => {
      throw new Error("broker gone");
    };

    await mqtt.receive(STATUS_TOPIC, "online");

    assert.equal(errors.length, 1);
  });
});
