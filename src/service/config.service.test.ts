import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { createConfigService } from "./config.service.ts";

const keys = [
  "OMH_OPCUA_URL",
  "OMH_OPCUA_ROOT_PATH",
  "OMH_MQTT_URL",
  "OMH_MQTT_USERNAME",
  "OMH_MQTT_PASSWORD",
  "SUPERVISOR_TOKEN",
];
const originalEnv = { ...process.env };

beforeEach(() => {
  for (const key of keys) delete process.env[key];
});

afterEach(() => {
  process.env = { ...originalEnv };
});

test("falls back to defaults", async () => {
  const config = await createConfigService();

  assert.equal(config.getOpcuaUrl(), "opc.tcp://192.168.30.4:4840");
  assert.equal(config.getOpcuaRootPath(), `ns=3;s="SmartHome_Data"`);
  assert.equal(config.getMqttUrl(), "mqtt://localhost:1883");
});

test("reads values from the environment", async () => {
  process.env.OMH_OPCUA_URL = "opc.tcp://plc:4840";
  process.env.OMH_OPCUA_ROOT_PATH = "ns=1;s=Other";
  process.env.OMH_MQTT_URL = "mqtt://broker:1883";
  process.env.OMH_MQTT_USERNAME = "me";
  process.env.OMH_MQTT_PASSWORD = "secret";
  const config = await createConfigService();

  assert.equal(config.getOpcuaUrl(), "opc.tcp://plc:4840");
  assert.equal(config.getOpcuaRootPath(), "ns=1;s=Other");
  assert.equal(config.getMqttUrl(), "mqtt://broker:1883");
  assert.deepEqual(config.getMqttCredentials(), {
    username: "me",
    password: "secret",
  });
});
