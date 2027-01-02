# OPC-UA to MQTT bridge for Home Assistant

Work in progress.

## Install in Home Assistant OS

[![Add the app repository to your Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fjonasclaes%2Fopcua-mqtt-homeassistant)

Or add `https://github.com/jonasclaes/opcua-mqtt-homeassistant` as a repository
in the app store yourself. Then install **OPC UA to MQTT bridge** and follow its
[documentation](home-assistant-app/DOCS.md).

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

## Container images

Images are published to `ghcr.io/jonasclaes/opcua-mqtt-homeassistant`:

| Trigger        | Tags                                                |
| -------------- | --------------------------------------------------- |
| Push to `main` | `latest`, `<commit sha>` and, on a release, `1.2.3` |
| Pull request   | `<commit sha>`, `pr-<number>`                       |

Versions follow from the [conventional commits](https://www.conventionalcommits.org)
on `main`: `fix:` is a patch, `feat:` a minor and `feat!:` or `BREAKING CHANGE:` a
major release. Other types, such as `chore:`, don't create a release.
