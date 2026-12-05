const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { isDeepStrictEqual } = require("node:util");
const fs = require("fs");
const path = require("path");

const Data = require("../lib/Data");
const metadata = {
  artists: [{ names: ["Elvis Presley"] }],
  releases: [{ names: ["Sunrise"] }],
};

describe("data constructor", function () {
  it("should begin with no data", function () {
    const data = new Data();
    const tracks = data.search({ collection: "tracks" }).results;
    assert.strictEqual(tracks.length, 0);
  });

  describe("read(dataDir)", function () {
    it("should read from specified directory", function () {
      const dataDir = path.join(__dirname, "fixture", "data");
      const data = new Data();
      data.read(dataDir);
      const tracks = data.search({ collection: "tracks" }).results;
      assert.ok(
        tracks.some((entry) =>
          isDeepStrictEqual(entry, {
            ...metadata,
            _id: "1",
            names: ["That's All Right"],
          }),
        ),
      );
      assert.ok(
        tracks.some((entry) =>
          isDeepStrictEqual(entry, {
            ...metadata,
            _id: "2",
            names: ["Blue Moon of Kentucky"],
          }),
        ),
      );
      assert.strictEqual(tracks.length, 2);
    });

    it("should return ERROR if data directory does not exist", function () {
      const dataDir = path.join(__dirname, "bad/path");
      const data = new Data();
      const rv = data.read(dataDir);
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
    });

    it("should return ERROR if dataDir not specified", function () {
      const data = new Data();
      const rv = data.read();
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
    });
  });
});

describe("data", function () {
  let data;
  const fixtureDir = path.join(__dirname, "fixture", "data");

  beforeEach(function () {
    data = new Data();
    data.read(fixtureDir);
  });

  describe("create(collection, entry)", function () {
    it("should add a track to the track collection", function () {
      const initialLength = data.search({ collection: "tracks" }).results
        .length;
      data.create("tracks", {
        ...metadata,
        _id: "3",
        names: ["If I Needed Someone"],
      });
      const tracks = data.search({ collection: "tracks" }).results;
      assert.strictEqual(tracks.length, initialLength + 1);
      assert.ok(
        tracks.some((entry) =>
          isDeepStrictEqual(entry, {
            ...metadata,
            _id: "3",
            names: ["If I Needed Someone"],
          }),
        ),
      );
    });

    it("should return OK status code if track is added", function () {
      const rv = data.create("tracks", {
        ...metadata,
        _id: "3",
        names: ["Let's Go Away For A While"],
      });
      assert.deepStrictEqual(rv.status, data.StatusEnum.OK);
    });

    it("should return ERROR if _id matches another track", function () {
      const rv = data.create("tracks", {
        ...metadata,
        _id: "2",
        names: ["Someone Keeps Moving My Chair"],
      });
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
    });

    it("should not change the tracks collection if _id matches another track", function () {
      data.create("tracks", {
        ...metadata,
        _id: "2",
        names: ["The Night They Drove Old Dixie Down"],
      });
      assert.ok(
        !data.search({ collection: "tracks" }).results.some((entry) =>
          isDeepStrictEqual(entry, {
            ...metadata,
            _id: "3",
            names: ["The Night They Drove Old Dixie Down"],
          }),
        ),
      );
    });

    it("should generate an _id if _id is not specified", function () {
      const rv = data.create("tracks", {
        ...metadata,
        names: ["Autumn Sweater"],
      });
      assert.ok(
        data.search({ collection: "tracks" }).results.some((entry) =>
          isDeepStrictEqual(entry, {
            ...metadata,
            _id: "Autumn Sweater",
            names: ["Autumn Sweater"],
          }),
        ),
      );
      assert.deepStrictEqual(rv.status, data.StatusEnum.OK);
    });

    it("should generate an _id string if empty string is provided", function () {
      const rv = data.create("tracks", {
        ...metadata,
        _id: "",
        names: ["Quiet Village"],
      });
      assert.ok(
        data.search({ collection: "tracks" }).results.some((entry) =>
          isDeepStrictEqual(entry, {
            ...metadata,
            _id: "Quiet Village",
            names: ["Quiet Village"],
          }),
        ),
      );
      assert.deepStrictEqual(rv.status, data.StatusEnum.OK);
    });

    it("should return ERROR and not update tracks collection if names array is not provided", function () {
      const before = data.search({ collection: "tracks" }).results;
      const rv = data.create("tracks", { ...metadata, _id: "3" });
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
      assert.deepStrictEqual(
        data.search({ collection: "tracks" }).results,
        before,
      );
    });

    it("should return ERROR and not update tracks collection if names property is provided but not an array", function () {
      const before = data.search({ collection: "tracks" }).results;
      const rv = data.create("tracks", {
        ...metadata,
        _id: "3",
        names: "The Battle Of Who Could Care Less",
      });
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
      assert.deepStrictEqual(
        data.search({ collection: "tracks" }).results,
        before,
      );
    });

    it("should discard unknown properties while preserving track metadata", function () {
      const rv = data.create("tracks", {
        ...metadata,
        _id: "3",
        names: ["Uh, Zoom Zip"],
        unknown: ["discard me"],
      });
      assert.deepStrictEqual(rv.status, data.StatusEnum.OK);
      assert.ok(
        data.search({ collection: "tracks" }).results.some((entry) =>
          isDeepStrictEqual(entry, {
            ...metadata,
            _id: "3",
            names: ["Uh, Zoom Zip"],
          }),
        ),
      );
    });

    it("should return ERROR and not change collection if _id is not a string", function () {
      const before = data.search({ collection: "tracks" }).results;
      const rv = data.create("tracks", {
        ...metadata,
        _id: true,
        names: ["Don't Think Twice, It's Alright"],
      });
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
      assert.deepStrictEqual(
        data.search({ collection: "tracks" }).results,
        before,
      );
    });

    it("should return ERROR and not change collection with a names array where one or more elements are not strings", function () {
      const before = data.search({ collection: "tracks" }).results;
      const rv = data.create("tracks", {
        ...metadata,
        _id: "3",
        names: [true, "True"],
      });
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
      assert.deepStrictEqual(
        data.search({ collection: "tracks" }).results,
        before,
      );
    });

    it("should return ERROR if collection does not exist", function () {
      const newTrack = {
        ...metadata,
        _id: "3",
        names: [
          "All The Things You Could Be By Now If Sigmund Freud's Wife Were Your Mother",
        ],
      };
      const rv = data.create("invalid collection", newTrack);
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
    });
  });

  describe("link(collection, entry)", function () {
    it("should connect two entities from different collections", function () {
      const initialLength = data.search({ collection: "individual_track" })
        .results.length;
      data.link("individual_track", { track_id: "1", individual_id: "1" });
      const individualTrack = data.search({
        collection: "individual_track",
      }).results;
      assert.strictEqual(individualTrack.length, initialLength + 1);
      assert.ok(
        individualTrack.some((entry) =>
          isDeepStrictEqual(entry, { track_id: "1", individual_id: "1" }),
        ),
      );
    });

    it("should return ERROR if collection is not a link collection", function () {
      const rv = data.link("tracks", {});
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
    });
  });

  describe("search(options)", function () {
    it("should return ERROR if called without an options argument", function () {
      assert.deepStrictEqual(data.search().status, data.StatusEnum.ERROR);
    });

    it("should return ERROR if called without a collection specified in options", function () {
      assert.deepStrictEqual(data.search({}).status, data.StatusEnum.ERROR);
    });

    it("should return ERROR if the collection does not exist", function () {
      assert.deepStrictEqual(
        data.search({ collection: "a bad collection name" }).status,
        data.StatusEnum.ERROR,
      );
    });

    it("should return OK and all documents in collection if no filter specified", function () {
      const rv = data.search({ collection: "tracks" });
      assert.deepStrictEqual(rv.status, data.StatusEnum.OK);
      assert.strictEqual(rv.results.length, 2);
    });

    it("should return a cloned array, not a reference to the internal results", function () {
      const before = data.search({ collection: "tracks" }).results;
      data.create("tracks", {
        ...metadata,
        _id: "3",
        names: ["Flesh, Blood, and Bone"],
      });
      assert.notDeepStrictEqual(
        data.search({ collection: "tracks" }).results,
        before,
      );
    });

    it("should filter using the filterCallback option", function () {
      const filterCallback = function (individual) {
        return individual.names.indexOf("Elvis Presley") !== -1;
      };
      const rv = data.search({ collection: "individuals", filterCallback });
      assert.deepStrictEqual(rv.status, data.StatusEnum.OK);
      assert.deepStrictEqual(rv.results, [
        { _id: "1", names: ["Elvis Presley"] },
      ]);
    });

    it("should return ERROR if filterCallback is not a function", function () {
      const rv = data.search({
        collection: "individuals",
        filterCallback: "*",
      });
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
    });
  });

  describe("write(outputDir)", function () {
    let outputDir;

    beforeEach(function () {
      outputDir = fs.mkdtempSync(
        path.join(require("node:os").tmpdir(), "music-routes-data-"),
      );
    });

    afterEach(function () {
      fs.rmSync(outputDir, { recursive: true, force: true });
    });

    it("should duplicate the track collection if no changes have been made", function () {
      data.write(outputDir);
      const newData = new Data();
      newData.read(outputDir);
      assert.deepStrictEqual(
        newData.search({ collection: "tracks" }).results,
        data.search({ collection: "tracks" }).results,
      );
    });

    it("should reflect a newly-created track in the output", function () {
      const newTrack = { ...metadata, _id: "3", names: ["Count It Higher"] };
      data.create("tracks", newTrack);
      data.write(outputDir);
      const newData = new Data();
      newData.read(outputDir);
      assert.ok(
        newData
          .search({ collection: "tracks" })
          .results.some((entry) => isDeepStrictEqual(entry, newTrack)),
      );
      const oldData = new Data();
      oldData.read(fixtureDir);
      assert.ok(
        !oldData
          .search({ collection: "tracks" })
          .results.some((entry) => isDeepStrictEqual(entry, newTrack)),
      );
    });

    it("should return ERROR if outputDir not specified", function () {
      const rv = data.write();
      assert.deepStrictEqual(rv.status, data.StatusEnum.ERROR);
    });

    it("should return OK for routine usage", function () {
      const rv = data.write(outputDir);
      assert.deepStrictEqual(rv.status, data.StatusEnum.OK);
    });
  });
});
