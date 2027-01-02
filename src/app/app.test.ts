import assert from "node:assert/strict";
import { test } from "node:test";
import { createFakeLogger } from "../testing/fakes.ts";
import { runApp } from "./app.ts";

const setup = (failing: Record<string, Error> = {}) => {
  const calls: string[] = [];
  const step = (name: string) => async () => {
    calls.push(name);
    if (failing[name]) throw failing[name];
  };
  const { logger, errors } = createFakeLogger();
  const run = () =>
    runApp(
      logger,
      { connect: step("opcua.connect"), disconnect: step("opcua.disconnect") },
      { connect: step("mqtt.connect"), disconnect: step("mqtt.disconnect") },
      {
        discoverEntities: async () => {
          await step("discover")();
          return [];
        },
        keepEntitiesRegistered: step("keepRegistered"),
        registerEntities: step("register"),
      },
      step("wait")
    );

  return { run, calls, errors };
};

test("disconnects after the termination signal", async () => {
  const { run, calls } = setup();

  await run();

  assert.deepEqual(calls, [
    "opcua.connect",
    "mqtt.connect",
    "discover",
    "keepRegistered",
    "register",
    "wait",
    "opcua.disconnect",
    "mqtt.disconnect",
  ]);
});

for (const name of ["opcua.connect", "mqtt.connect", "discover"]) {
  test(`disconnects and reports the error when ${name} fails`, async () => {
    const error = new Error("nope");
    const { run, calls } = setup({ [name]: error });

    await assert.rejects(run(), error);

    assert.deepEqual(calls.slice(-3), [
      name,
      "opcua.disconnect",
      "mqtt.disconnect",
    ]);
  });
}

test("keeps the original error when disconnecting fails too", async () => {
  const error = new Error("nope");
  const { run, calls, errors } = setup({
    "mqtt.connect": error,
    "opcua.disconnect": new Error("also nope"),
  });

  await assert.rejects(run(), error);

  assert.equal(calls.at(-1), "mqtt.disconnect");
  assert.equal(errors.length, 1);
});
