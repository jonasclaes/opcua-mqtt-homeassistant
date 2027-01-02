const SUPERVISOR_URL = "http://supervisor";

export type SupervisorSettings = {
  opcuaUrl: string;
  opcuaRootPath: string;
  mqttUrl: string;
  mqttUsername?: string;
  mqttPassword?: string;
};

type AppOptions = {
  opcua_url: string;
  opcua_root_path: string;
  mqtt_url?: string;
  mqtt_username?: string;
  mqtt_password?: string;
};

type MqttServiceInfo = {
  host: string;
  port: number;
  ssl?: boolean;
  username?: string;
  password?: string;
};

const request = async <T>(path: string, token: string): Promise<T> => {
  const response = await fetch(`${SUPERVISOR_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(`Supervisor returned ${response.status} for ${path}`);
  }

  return ((await response.json()) as { data: T }).data;
};

// Reads the app configuration when running as a Home Assistant app. This uses
// the API because /data/options.json is only readable by root.
export const loadSupervisorSettings = async (
  token: string
): Promise<SupervisorSettings> => {
  const options = await request<AppOptions>(
    "/addons/self/options/config",
    token
  );
  const opcua = {
    opcuaUrl: options.opcua_url,
    opcuaRootPath: options.opcua_root_path,
  };

  if (options.mqtt_url) {
    return {
      ...opcua,
      mqttUrl: options.mqtt_url,
      mqttUsername: options.mqtt_username,
      mqttPassword: options.mqtt_password,
    };
  }

  let mqtt: MqttServiceInfo;
  try {
    mqtt = await request<MqttServiceInfo>("/services/mqtt", token);
  } catch (err) {
    throw new Error(
      "no MQTT broker found: install and start the Mosquitto broker app, or set the MQTT broker URL in the configuration",
      { cause: err }
    );
  }

  return {
    ...opcua,
    mqttUrl: `${mqtt.ssl ? "mqtts" : "mqtt"}://${mqtt.host}:${mqtt.port}`,
    mqttUsername: mqtt.username,
    mqttPassword: mqtt.password,
  };
};
