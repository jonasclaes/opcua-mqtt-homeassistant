import "dotenv/config";
import { loadSupervisorSettings } from "../util/supervisor.ts";

export type ConfigService = Awaited<ReturnType<typeof createConfigService>>;

export const createConfigService = async () => {
    // Only set when running as a Home Assistant app
    const supervisorToken = process.env.SUPERVISOR_TOKEN;
    const supervisor = supervisorToken
        ? await loadSupervisorSettings(supervisorToken)
        : null;

    const getOpcuaUrl = () => {
        return supervisor?.opcuaUrl ?? process.env.OMH_OPCUA_URL ?? "opc.tcp://192.168.30.4:4840";
    };

    const getOpcuaRootPath = () => {
        return supervisor?.opcuaRootPath ?? process.env.OMH_OPCUA_ROOT_PATH ?? `ns=3;s="SmartHome_Data"`;
    };

    const getMqttUrl = () => {
        return supervisor?.mqttUrl ?? process.env.OMH_MQTT_URL ?? "mqtt://localhost:1883";
    };

    const getMqttCredentials = (): { username?: string; password?: string } => {
        if (supervisor) {
            return { username: supervisor.mqttUsername, password: supervisor.mqttPassword };
        }

        return { username: process.env.OMH_MQTT_USERNAME, password: process.env.OMH_MQTT_PASSWORD };
    };

    return {getOpcuaUrl, getOpcuaRootPath, getMqttUrl, getMqttCredentials};
};
