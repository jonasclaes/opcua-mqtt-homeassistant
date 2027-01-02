# OPC UA to MQTT bridge

## Setup

1. Install and start the **Mosquitto broker** app, and set up the **MQTT**
   integration in Home Assistant.
2. In the **Configuration** tab of this app, set the OPC UA server URL, for
   example `opc.tcp://192.168.1.10:4840`.
3. Turn on **Watchdog** in the **Info** tab. The bridge stops when the OPC UA
   server can't be reached while it starts, and the watchdog restarts it.
4. Start the app. The lights appear under the MQTT integration.

## Options

| Option            | Description                                                                       |
| ----------------- | --------------------------------------------------------------------------------- |
| `opcua_url`       | URL of the OPC UA server.                                                         |
| `opcua_root_path` | Node ID of the object containing the entities.                                    |
| `mqtt_url`        | Only for a broker other than the Mosquitto broker app, such as `mqtt://host:1883`. |
| `mqtt_username`   | Username for the broker in `mqtt_url`.                                            |
| `mqtt_password`   | Password for the broker in `mqtt_url`.                                            |

Connections to the OPC UA server are anonymous and not encrypted.
