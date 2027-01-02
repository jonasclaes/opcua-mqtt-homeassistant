import mqtt, {
  type IClientOptions,
  type IClientPublishOptions,
  type IClientSubscribeOptions,
  type IClientSubscribeProperties,
  type ISubscriptionMap,
} from "mqtt";
import type { Logger } from "../logging/logger.ts";
import type { ConfigService } from "./config.service.ts";
import * as uuid from "uuid";
import { BRIDGE_AVAILABILITY_TOPIC } from "../util/topic-builder.ts";

export type MqttService = Awaited<ReturnType<typeof createMqttService>>;

export type MessageHandlerFunc = (
  topic: string,
  message: Buffer<ArrayBufferLike>
) => Promise<void> | void;

export const createMqttService = async (
  logger: Logger,
  configService: ConfigService
) => {
  let client: mqtt.MqttClient | null = null;
  let messageHandlers: Record<string, MessageHandlerFunc[]> = {};
  const reconnectHandlers: (() => Promise<void> | void)[] = [];
  let disconnecting = false;

  const connect = async () => {
    const mqttUrl = configService.getMqttUrl();
    const { username, password } = configService.getMqttCredentials();
    const options: IClientOptions = {
      ...(username && { username, password }),
      reconnectPeriod: 1000,
      clientId: `opcua-mqtt-homeassistant-${uuid.v4()}`,
      // Published by the broker when the bridge disappears unexpectedly
      will: {
        topic: BRIDGE_AVAILABILITY_TOPIC,
        payload: Buffer.from("offline"),
        qos: 1,
        retain: true,
      },
    };

    // The URL can contain credentials, so only log the host
    logger.info(`connecting to MQTT broker at ${new URL(mqttUrl).host}`);
    client = await mqtt.connectAsync(mqttUrl, options);
    logger.info("connected to MQTT broker");

    setupMessageListener();
    setupReconnectListener();

    await publishAvailability("online");
    await setupAvailabilityCorrection();
  };

  const publishAvailability = async (availability: "online" | "offline") => {
    await publish(BRIDGE_AVAILABILITY_TOPIC, availability, {
      qos: 1,
      retain: true,
    });
  };

  // The broker can take a while to notice that a previous connection is dead.
  // Its late "offline" will would otherwise overwrite our "online" for good.
  const setupAvailabilityCorrection = async () => {
    registerMessageHandler(
      BRIDGE_AVAILABILITY_TOPIC,
      async (_topic, message) => {
        if (disconnecting || message.toString() !== "offline") return;

        try {
          await publishAvailability("online");
        } catch (err) {
          logger.error(`failed to correct availability: ${err}`);
        }
      }
    );
    await subscribe(BRIDGE_AVAILABILITY_TOPIC);
  };

  // Only attached after the initial connection, so it only sees reconnects
  const setupReconnectListener = () => {
    client?.on("connect", async () => {
      logger.info("reconnected to MQTT broker");
      try {
        await publishAvailability("online");
        for (const handler of reconnectHandlers) {
          await handler();
        }
      } catch (err) {
        logger.error(`failed to handle MQTT reconnect: ${err}`);
      }
    });
  };

  const registerReconnectHandler = (handler: () => Promise<void> | void) => {
    reconnectHandlers.push(handler);
  };

  const disconnect = async () => {
    if (!client) {
      logger.warn("mqtt client is not initialized, skipping disconnect");
      return;
    }

    logger.info("disconnecting from MQTT broker");
    disconnecting = true;
    // While offline this publish would wait for a reconnect, and the broker has
    // already published the will
    if (client.connected) {
      await publishAvailability("offline");
    }
    await client.endAsync();
    logger.info("disconnected from MQTT broker");
  };

  const publish = async (
    topic: string,
    message: string | Buffer<ArrayBufferLike>,
    opts?: IClientPublishOptions
  ) => {
    if (!client) {
      logger.warn("mqtt client is not initialized, skipping publish");
      return;
    }

    logger.debug(`publishing message to topic ${topic}`);
    await client.publishAsync(topic, message, opts);
  };

  const subscribe = async (
    topicObject: string | string[] | ISubscriptionMap,
    opts?: IClientSubscribeOptions | IClientSubscribeProperties
  ) => {
    if (!client) {
      logger.warn("mqtt client is not initialized, skipping subscribe");
      return;
    }

    await client.subscribeAsync(topicObject, opts);
  };

  const setupMessageListener = () => {
    if (!client) {
      logger.warn("mqtt client is not initialized, skipping message listener");
      return;
    }

    client.on("message", (_topic: string, _message: Buffer) => {
      if (!messageHandlers[_topic]) return;

      logger.debug(
        `received message on topic ${_topic}, firing ${messageHandlers[_topic].length} handlers`
      );
      for (const handler of messageHandlers[_topic]) {
        handler(_topic, _message);
      }
    });
  };

  const registerMessageHandler = (
    topic: string,
    handler: (topic: string, message: Buffer<ArrayBufferLike>) => void
  ) => {
    if (!messageHandlers[topic]) {
      messageHandlers[topic] = [];
    }

    messageHandlers[topic].push(handler);
  };

  return {
    connect,
    disconnect,
    publish,
    subscribe,
    registerMessageHandler,
    registerReconnectHandler,
  };
};
