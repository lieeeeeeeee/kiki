export function createMessageStore(limit = 100) {
  const ids = new Set();
  const queue = [];

  return {
    remember(messageId) {
      if (ids.has(messageId)) {
        return false;
      }

      ids.add(messageId);
      queue.push(messageId);

      if (queue.length > limit) {
        ids.delete(queue.shift());
      }

      return true;
    },
  };
}
