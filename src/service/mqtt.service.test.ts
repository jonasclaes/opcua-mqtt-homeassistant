import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { describe, mock, test, type TestContext } from "node:test";
import { setImmediate } from "node:timers/promises";
import mqtt from "mqtt";
import { createFakeConfigService, createFakeLogger } from "../testing/fakes.ts";
import { createMqttService } from "./mqtt.service.ts";

const setup = async (t: TestContext) => {
  const client = Object.assign(new EventEmitter(), {
    connected: true,
    publishAsync: mock.fn(async (..._args: unknown[]) => {}),
    subscribeAsync: mock.fn(async (..._args: unknown[]) => {}),
    endAsync: mock.fn(async () => {}),
  });
  const connect = mock.fn(async (..._args: unknown[]) => client);
  // mqtt exposes its exports as getters, so mock the getter, not the method
  t.mock.getter(
    mqtt,
    "connectAsync",
    () => connect as unknown as typeof mqtt.connectAsync
  );
  const { logger, warnings } = createFakeLogger();
  const service = await createMqttService(logger, createFakeConfigService());

  return { client, connect, service, warnings };
};

test("connects to the configured broker and disconnects", async (t) => {
  const { client, connect, service } = await setup(t);

  await service.connect();
  assert.equal(connect.mock.calls[0].arguments[0], "mqtt://mqtt.test:1883");
  const options = connect.mock.calls[0].arguments[1] as mqtt.IClientOptions;
  assert.equal(options.username, "user");
  assert.equal(options.password, "secret");

  await service.disconnect();
  assert.equal(client.endAsync.mock.callCount(), 1);
});

test("passes publishes and subscribes on to the client", async (t) => {
  const { client, service } = await setup(t);
  await service.connect();
  client.publishAsync.mock.resetCalls();
  client.subscribeAsync.mock.resetCalls();

  await service.publish("a/b", "hello", { retain: true });
  await service.subscribe("c/d");

  assert.deepEqual(client.publishAsync.mock.calls[0].arguments, [
    "a/b",
    "hello",
    { retain: true },
  ]);
  assert.equal(client.subscribeAsync.mock.calls[0].arguments[0], "c/d");
});

test("warns instead of throwing when not connected", async (t) => {
  const { client, service, warnings } = await setup(t);

  await service.publish("a/b", "hello");
  await service.subscribe("a/b");
  await service.disconnect();

  assert.equal(warnings.length, 3);
  assert.equal(client.publishAsync.mock.callCount(), 0);
});

test("dispatches messages to every handler of the matching topic", async (t) => {
  const { client, service } = await setup(t);
  await service.connect();
  const received: string[] = [];
  service.registerMessageHandler("a", (_t, m) => void received.push(`1:${m}`));
  service.registerMessageHandler("a", (_t, m) => void received.push(`2:${m}`));
  service.registerMessageHandler("b", (_t, m) => void received.push(`3:${m}`));

  client.emit("message", "a", Buffer.from("x"));
  client.emit("message", "unknown", Buffer.from("y"));

  assert.deepEqual(received, ["1:x", "2:x"]);
});

describe("availability", () => {
  const TOPIC = "opcua-mqtt-homeassistant/status";
  const publishes = (client: Awaited<ReturnType<typeof setup>>["client"]) =>
    client.publishAsync.mock.calls.map((call) => call.arguments);
  const online = [TOPIC, "online", { qos: 1, retain: true }];
  const offline = [TOPIC, "offline", { qos: 1, retain: true }];

  test("registers an offline will and announces online", async (t) => {
    const { client, connect, service } = await setup(t);
    await service.connect();

    const options = connect.mock.calls[0].arguments[1] as mqtt.IClientOptions;
    assert.ok(options.will);
    assert.equal(options.will.topic, TOPIC);
    assert.equal(options.will.payload.toString(), "offline");
    assert.equal(options.will.retain, true);
    assert.deepEqual(publishes(client), [online]);
  });

  test("announces offline on disconnect and does not correct it", async (t) => {
    const { client, service } = await setup(t);
    await service.connect();

    await service.disconnect();
    client.emit("message", TOPIC, Buffer.from("offline"));
    await setImmediate();

    assert.deepEqual(publishes(client), [online, offline]);
  });

  test("does not wait for a publish when disconnecting offline", async (t) => {
    const { client, service } = await setup(t);
    await service.connect();
    client.connected = false;

    await service.disconnect();

    assert.deepEqual(publishes(client), [online]);
    assert.equal(client.endAsync.mock.callCount(), 1);
  });

  test("corrects a late will of a previous connection", async (t) => {
    const { client, service } = await setup(t);
    await service.connect();

    client.emit("message", TOPIC, Buffer.from("offline"));
    await setImmediate();

    assert.deepEqual(publishes(client), [online, online]);
  });

  test("announces online before running reconnect handlers", async (t) => {
    const { client, service } = await setup(t);
    await service.connect();
    let publishesBeforeHandler = 0;
    service.registerReconnectHandler(() => {
      publishesBeforeHandler = client.publishAsync.mock.callCount();
    });

    client.emit("connect");
    await setImmediate();

    assert.equal(publishesBeforeHandler, 2);
    assert.deepEqual(publishes(client), [online, online]);
  });
});
