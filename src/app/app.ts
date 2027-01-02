import type { Logger } from "../logging/logger.ts";
import { createConfigService } from "../service/config.service.ts";
import {
  createEntityService,
  type EntityService,
} from "../service/entity.service.ts";
import { createMqttService, type MqttService } from "../service/mqtt.service.ts";
import {
  createOpcuaService,
  type OpcuaService,
} from "../service/opcua.service.ts";
import { waitForTerminationSignal } from "../util/termination-signal.ts";

export const createApp = async (logger: Logger) => {
  const configService = await createConfigService();
  const opcuaService = await createOpcuaService(logger, configService);
  const mqttService = await createMqttService(logger, configService);
  const entityService = await createEntityService(
    logger,
    configService,
    opcuaService,
    mqttService
  );

  const run = () =>
    runApp(
      logger,
      opcuaService,
      mqttService,
      entityService,
      waitForTerminationSignal
    );

  return { run };
};

export const runApp = async (
  logger: Logger,
  opcuaService: Pick<OpcuaService, "connect" | "disconnect">,
  mqttService: Pick<MqttService, "connect" | "disconnect">,
  entityService: Pick<
    EntityService,
    "discoverEntities" | "keepEntitiesRegistered" | "registerEntities"
  >,
  waitForTermination: () => Promise<void>
) => {
  // Log instead of throwing, so one failure doesn't keep the other connection
  // open or hide the error that stopped the app
  const disconnect = async (
    name: string,
    service: { disconnect: () => Promise<void> }
  ) => {
    try {
      await service.disconnect();
    } catch (err) {
      logger.error(`failed to disconnect from ${name}: ${err}`);
    }
  };

  try {
    await opcuaService.connect();
    await mqttService.connect();

    logger.info("app is running");

    const entities = await entityService.discoverEntities();
    await entityService.keepEntitiesRegistered(entities);
    await entityService.registerEntities(entities);

    await waitForTermination();
  } finally {
    // Also when startup fails: an OPC UA server only allows a limited number of
    // sessions, and keeps the ones that aren't closed until they time out
    await disconnect("OPC UA server", opcuaService);
    await disconnect("MQTT broker", mqttService);
  }
};
