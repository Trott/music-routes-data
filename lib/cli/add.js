module.exports = function (data, collection, names, metadata) {
  let entry = { names: [names] };
  if (
    collection === "tracks" ||
    (collection === "individuals" && metadata !== undefined)
  ) {
    try {
      const fields = JSON.parse(metadata);
      if (
        collection === "individuals" &&
        (!fields || typeof fields !== "object" || Array.isArray(fields))
      ) {
        throw new Error("Invalid individual metadata");
      }
      entry = { ...fields, names: [names] };
    } catch {
      return {
        status: data.StatusEnum.ERROR,
        message:
          collection === "tracks"
            ? "Tracks require JSON metadata containing artists and releases arrays"
            : "Individual metadata must be a JSON object",
      };
    }
  }
  return data.create(collection, entry);
};
