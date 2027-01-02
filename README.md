# OPC-UA to MQTT bridge for Home Assistant

Work in progress.

## Home Assistant restarts

The bridge listens for Home Assistant's MQTT birth message (`online` on
`homeassistant/status`, enabled by default) and then republishes the discovery
config and last known state of every entity. It does the same after reconnecting
to the MQTT broker.

## Availability

The bridge publishes `online` or `offline` (retained) to
`opcua-mqtt-homeassistant/status`. Entities show as unavailable in Home Assistant
while the bridge is offline.

## Tests

```sh
pnpm install
pnpm test
```
