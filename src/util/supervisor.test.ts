import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { loadSupervisorSettings } from "./supervisor.ts";

const OPTIONS = "http://supervisor/addons/self/options/config";
const MQTT = "http://supervisor/services/mqtt";
const opcua = { opcua_url: "opc.tcp://plc:4840", opcua_root_path: "ns=1;s=X" };

const mockSupervisor = (t: TestContext, responses: Record<string, unknown>) =>
  t.mock.method(globalThis, "fetch", async (url: string) =>
    url in responses
      ? Response.json({ result: "ok", data: responses[url] })
      : Response.json({ result: "error" }, { status: 400 })
  );

test("uses the MQTT service of the Supervisor by default", async (t) => {
  const fetch = mockSupervisor(t, {
    [OPTIONS]: opcua,
    [MQTT]: {
      host: "core-mosquitto",
      port: 1883,
      ssl: false,
      username: "addons",
      password: "secret",
    },
  });

  assert.deepEqual(await loadSupervisorSettings("token"), {
    opcuaUrl: "opc.tcp://plc:4840",
    opcuaRootPath: "ns=1;s=X",
    mqttUrl: "mqtt://core-mosquitto:1883",
    mqttUsername: "addons",
    mqttPassword: "secret",
  });
  assert.deepEqual(
    (fetch.mock.calls[0].arguments as unknown[])[1],
    { headers: { Authorization: "Bearer token" } }
  );
});

test("prefers a configured broker", async (t) => {
  const fetch = mockSupervisor(t, {
    [OPTIONS]: { ...opcua, mqtt_url: "mqtt://other:1883", mqtt_username: "me" },
  });

  const settings = await loadSupervisorSettings("token");

  assert.equal(settings.mqttUrl, "mqtt://other:1883");
  assert.equal(settings.mqttUsername, "me");
  assert.equal(fetch.mock.callCount(), 1);
});

test("explains what to do when there is no broker", async (t) => {
  mockSupervisor(t, { [OPTIONS]: opcua });

  await assert.rejects(loadSupervisorSettings("token"), /install and start/);
});
