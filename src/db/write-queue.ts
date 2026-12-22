/** Serialize operational writes on the shared SQLite connection. A failed write never poisons the queue. */
export function createWriteQueue() {
  let tail: Promise<void> = Promise.resolve();
  return function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = tail.then(operation);
    tail = result.then(() => undefined, () => undefined);
    return result;
  };
}
export const serializeWrite = createWriteQueue();
