import type { Entity } from "../model/entity.ts";

// Home Assistant publishes "online" here when it has (re)started (birth message)
export const HOME_ASSISTANT_STATUS_TOPIC = "homeassistant/status";

// The bridge publishes its own "online"/"offline" availability here
export const BRIDGE_AVAILABILITY_TOPIC = "opcua-mqtt-homeassistant/status";

const convertEntityTypeToHomeAssistantEntityType = (entity: Entity) => {
  if (entity.type === "LIGHT") {
    return "light";
  }
};

export const buildHomeAssistantConfigTopicName = (entity: Entity): string => {
  const entityType = convertEntityTypeToHomeAssistantEntityType(entity);
  const systemName = entity.systemName;

  return `homeassistant/${entityType}/opcua-mqtt-homeassistant/${systemName}/config`;
};

export const buildHomeAssistantStateTopicName = (entity: Entity): string => {
  const entityType = convertEntityTypeToHomeAssistantEntityType(entity);
  const systemName = entity.systemName;

  return `opcua-mqtt-homeassistant/${entityType}/${systemName}/state`;
};

export const buildHomeAssistantCommandTopicName = (entity: Entity): string => {
  const entityType = convertEntityTypeToHomeAssistantEntityType(entity);
  const systemName = entity.systemName;

  return `opcua-mqtt-homeassistant/${entityType}/${systemName}/command`;
};
