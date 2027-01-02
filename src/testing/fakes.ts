import type { Logger } from "../logging/logger.ts";
import type { Capability } from "../model/capability.ts";
import { Entity } from "../model/entity.ts";
import type { ConfigService } from "../service/config.service.ts";
import type {
  MessageHandlerFunc,
  MqttService,
} from "../service/mqtt.service.ts";
import type { OpcuaService } from "../service/opcua.service.ts";

export const ROOT_PATH = `ns=3;s="Root"`;

export const createTestEntity = (
  capabilities: Capability[] = ["on_off", "brightness"],
  systemName = "KitchenLight"
) =>
  new Entity(
    systemName,
    "jonasclaes.be",
    "LIGHT-UA",
    "v2.0.0",
    "LIGHT",
    capabilities,
    systemName
  );

export const createFakeLogger = () => {
  const warnings: string[] = [];
  const errors: string[] = [];
  const logger = {
    debug: () => {},
    info: () => {},
    warn: (message: string) => warnings.push(message),
    error: (message: string) => errors.push(message),
  } as unknown as Logger;

  return { logger, warnings, errors };
};

export const createFakeConfigService = (): ConfigService => ({
  getOpcuaUrl: () => "opc.tcp://opcua.test:4840",
  getOpcuaRootPath: () => ROOT_PATH,
  getMqttUrl: () => "mqtt://mqtt.test:1883",
  getMqttCredentials: () => ({ username: "user", password: "secret" }),
});

export const createFakeMqttService = () => {
  const published: { topic: string; message: string; retain: boolean }[] = [];
  const subscriptions: string[] = [];
  const handlers: Record<string, MessageHandlerFunc[]> = {};
  const reconnectHandlers: (() => Promise<void> | void)[] = [];

  const service: MqttService = {
    connect: async () => {},
    disconnect: async () => {},
    publish: async (topic, message, opts) => {
      published.push({
        topic,
        message: message.toString(),
        retain: opts?.retain ?? false,
      });
    },
    subscribe: async (topic) => {
      subscriptions.push(topic as string);
    },
    registerMessageHandler: (topic, handler) => {
      (handlers[topic] ??= []).push(handler);
    },
    registerReconnectHandler: (handler) => {
      reconnectHandlers.push(handler);
    },
  };

  const receive = async (topic: string, message: string) => {
    for (const handler of handlers[topic] ?? []) {
      await handler(topic, Buffer.from(message));
    }
  };

  const reconnect = async () => {
    for (const handler of reconnectHandlers) await handler();
  };

  return { service, published, subscriptions, handlers, receive, reconnect };
};

export const createFakeOpcuaService = (
  values: Record<string, unknown> = {},
  browseNames: string[] = []
) => {
  const writes: { nodeId: string; value: unknown }[] = [];
  const callbacks: Record<string, ((value: unknown) => unknown)[]> = {};

  const service = {
    connect: async () => {},
    disconnect: async () => {},
    readValue: async (nodeId: string) => values[nodeId] ?? null,
    writeValue: async (
      nodeId: string,
      dataValue: { value: { value: unknown } }
    ) => {
      writes.push({ nodeId, value: dataValue.value.value });
      return true;
    },
    getSession: async () => ({
      browse: async () => ({
        references: browseNames.map((name) => ({ browseName: { name } })),
      }),
    }),
    subscribeToValueChanges: async (
      nodeId: string,
      callback: (value: unknown) => unknown
    ) => {
      (callbacks[nodeId] ??= []).push(callback);
    },
  } as unknown as OpcuaService;

  const emitChange = async (nodeId: string, value: unknown) => {
    for (const callback of callbacks[nodeId] ?? []) {
      await callback(value);
    }
  };

  return { service, writes, callbacks, emitChange };
};
