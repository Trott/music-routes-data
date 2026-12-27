const fs = require("fs");
const validateTrack = require("./validate-track");

function validateIndividual(entry) {
  if (
    Object.hasOwn(entry, "disambiguation") &&
    (typeof entry.disambiguation !== "string" || !entry.disambiguation.trim())
  ) {
    throw new Error(
      `Individual ${entry._id}: disambiguation must be a non-empty string`,
    );
  }
}

const validators = { tracks: validateTrack, individuals: validateIndividual };

function Data() {
  const data = {};
  const collectionFields = {
    tracks: ["names"],
    individuals: ["names"],
  };

  const linkCollectionFields = {
    individual_track: [],
  };

  this.dataCollections = Object.freeze(Object.keys(collectionFields));
  this.linkCollections = Object.freeze(Object.keys(linkCollectionFields));

  const collections = this.dataCollections.concat(this.linkCollections);
  collections.forEach(function (value) {
    data[value] = [];
  });

  const makeReturnValue = function (status, message) {
    return { status, message };
  };

  this.StatusEnum = Object.freeze({ OK: 0, ERROR: 1 });

  this.search = function (options) {
    if (typeof options === "undefined") {
      return makeReturnValue(
        this.StatusEnum.ERROR,
        "options must be specified",
      );
    }

    const collection = options.collection;

    if (typeof collection === "undefined") {
      return makeReturnValue(
        this.StatusEnum.ERROR,
        "collection is a required option.",
      );
    }

    if (collections.indexOf(collection) === -1) {
      return makeReturnValue(
        this.StatusEnum.ERROR,
        "collection " + collection + " does not exist.",
      );
    }

    // If no filterCallback sent, return everything
    const filterCallback =
      options.filterCallback ||
      function () {
        return true;
      };

    if (typeof filterCallback !== "function") {
      return makeReturnValue(
        this.StatusEnum.ERROR,
        "filterCallback must be a function, got " + typeof filterCallback,
      );
    }

    const results = data[collection].filter(filterCallback);

    const rv = makeReturnValue(this.StatusEnum.OK, "");
    rv.results = results;
    return rv;
  };

  this.create = function (collection, entry) {
    const newEntry = {};
    let isFieldMissing = false;

    if (this.dataCollections.indexOf(collection) === -1) {
      return makeReturnValue(
        this.StatusEnum.ERROR,
        "Collection does not exist: " + collection,
      );
    }

    if (!entry._id) {
      entry._id = entry.names?.[0];
    }

    if (typeof entry._id !== "string") {
      return makeReturnValue(
        this.StatusEnum.ERROR,
        "_id must be a string, got " + typeof entry._id,
      );
    }

    // Check if _id already exists. It should not.
    if (
      data[collection].filter(function (value) {
        return value._id === entry._id;
      }).length > 0
    ) {
      return makeReturnValue(
        this.StatusEnum.ERROR,
        "_id " + entry._id + " already exists",
      );
    }

    newEntry._id = entry._id;

    collectionFields[collection].forEach(function (field) {
      if (!entry[field]) {
        isFieldMissing = true;
        return;
      }

      if (!(entry[field] instanceof Array)) {
        isFieldMissing = true;
        return;
      }

      // If some element in field array is not a string, reject the entry.
      if (
        entry[field].some(function (value) {
          return typeof value !== "string";
        })
      ) {
        isFieldMissing = true;
        return;
      }

      newEntry[field] = entry[field];
    });

    if (isFieldMissing) {
      return makeReturnValue(
        this.StatusEnum.ERROR,
        "Required field is missing",
      );
    }

    try {
      validators[collection](entry);
    } catch (error) {
      return makeReturnValue(this.StatusEnum.ERROR, error.message);
    }

    if (collection === "tracks") {
      newEntry.artists = entry.artists;
      newEntry.releases = entry.releases;
      if (Object.hasOwn(entry, "url")) newEntry.url = entry.url;
      if (Object.hasOwn(entry, "embedUrl")) newEntry.embedUrl = entry.embedUrl;
    } else if (Object.hasOwn(entry, "disambiguation")) {
      newEntry.disambiguation = entry.disambiguation;
    }

    data[collection].push(newEntry);
    return makeReturnValue(this.StatusEnum.OK, "");
  };

  this.link = function (collection, entry) {
    // TODO: error checking for linkage that already exists
    // TODO: how to handle credits? separate command? handle it here? I guess real challenge is handling from the command line.
    if (this.linkCollections.indexOf(collection) === -1) {
      return makeReturnValue(
        this.StatusEnum.ERROR,
        "Invalid link collection specified",
      );
    }
    data[collection].push(entry);
    return makeReturnValue(this.StatusEnum.OK, "");
  };

  const fsOp = function (dir, callback) {
    if (!dir || typeof dir !== "string") {
      return makeReturnValue(this.StatusEnum.ERROR, "No directory specified");
    }

    try {
      collections.forEach(callback);
    } catch (e) {
      return makeReturnValue(this.StatusEnum.ERROR, e.message);
    }
    return makeReturnValue(this.StatusEnum.OK, "");
  };

  this.read = function (dir) {
    return fsOp.call(this, dir, function (collection) {
      data[collection] = JSON.parse(
        fs.readFileSync(dir + "/" + collection + ".json"),
      );
      if (validators[collection])
        data[collection].forEach(validators[collection]);
    });
  };

  this.write = function (dir) {
    return fsOp.call(this, dir, function (collection) {
      if (validators[collection])
        data[collection].forEach(validators[collection]);
      fs.writeFileSync(
        dir + "/" + collection + ".json",
        JSON.stringify(data[collection], null, 2),
      );
    });
  };
}

module.exports = Data;
