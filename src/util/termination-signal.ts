export const waitForTerminationSignal = () => {
  return new Promise<void>((resolve) => {
    // SIGTERM is what Docker and the Home Assistant Supervisor send on stop
    for (const signal of ["SIGINT", "SIGTERM"]) {
      process.on(signal, () => {
        resolve();
      });
    }
  });
};
