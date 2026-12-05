const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { isDeepStrictEqual } = require("node:util");
const fs = require("fs");
const path = require("path");

const Data = require("../lib/Data");
const cli = require("../lib/cli");
const metadata = {
  artists: [{ names: ["Test Artist"] }],
  releases: [{ names: ["Test Release"] }],
};

describe("cli", function () {
  const inputDir = path.join(__dirname, "fixture", "data");
  let outputDir;
  let argv;

  beforeEach(function (t) {
    outputDir = fs.mkdtempSync(
      path.join(require("node:os").tmpdir(), "music-routes-cli-"),
    );
    argv = { _: [], inputDir, outputDir };
    t.mock.method(cli, "exit", () => {});
    t.mock.method(cli, "error", () => {});
    t.mock.method(cli, "dir", () => {});
  });

  afterEach(function () {
    fs.rmSync(outputDir, { recursive: true, force: true });
  });

  describe("argv()", function () {
    it("should run the command with the given arguments", function () {
      argv._ = ["add", "tracks", "Dis Here", JSON.stringify(metadata)];
      cli.argv(argv);
      const data = new Data();
      data.read(outputDir);
      assert.ok(
        data.search({ collection: "tracks" }).results.some((entry) =>
          isDeepStrictEqual(entry, {
            ...metadata,
            _id: "Dis Here",
            names: ["Dis Here"],
          }),
        ),
      );
    });

    it("should return help file text if command is not recognized", function () {
      argv._ = ["nonexistent command"];
      cli.argv(argv);
      const message = fs.readFileSync(
        path.join(__dirname, "..", "doc", "cli", "help.txt"),
        "utf8",
      );
      assert.ok(
        cli.error.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, [message]),
        ),
      );
    });

    it("should return error code if bad inputdir specified", function () {
      argv.inputDir = "/a/directory/that/does/not/exist";
      argv._ = ["add", "tracks", "Fool For The City", JSON.stringify(metadata)];
      cli.argv(argv);
      assert.ok(
        cli.exit.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, [1]),
        ),
      );
    });

    it("should not print a warning if inputdir specified", function () {
      assert.ok(argv.inputDir);
      argv._ = ["search", "tracks", "My Attorney Bernie"];
      cli.argv(argv);
      assert.strictEqual(cli.error.mock.callCount(), 0);
    });
  });

  describe("add", function () {
    it("rejects a track without JSON metadata and writes no files", function () {
      argv._ = ["add", "tracks", "Missing Metadata"];
      cli.argv(argv);
      assert.ok(
        cli.exit.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, [1]),
        ),
      );
      assert.deepStrictEqual(fs.readdirSync(outputDir), []);
    });

    it("rejects empty release metadata", function () {
      argv._ = [
        "add",
        "tracks",
        "Empty Releases",
        JSON.stringify({ ...metadata, releases: [] }),
      ];
      cli.argv(argv);
      assert.ok(
        cli.exit.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, [1]),
        ),
      );
      assert.deepStrictEqual(fs.readdirSync(outputDir), []);
    });

    it("should create a new track when called with tracks", function () {
      argv._ = [
        "add",
        "tracks",
        "Original Faubus Fables",
        JSON.stringify(metadata),
      ];
      cli.argv(argv);
      assert.ok(
        cli.exit.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, [0]),
        ),
      );
      const data = new Data();
      data.read(outputDir);
      const tracks = data.search({ collection: "tracks" }).results;
      assert.ok(
        tracks.some((entry) =>
          isDeepStrictEqual(entry, {
            ...metadata,
            _id: "Original Faubus Fables",
            names: ["Original Faubus Fables"],
          }),
        ),
      );
      assert.strictEqual(tracks.length, 3);
    });

    it("should return ERROR if collection is invalid", function () {
      argv._ = ["add", "invalid collection name", "Dat Dere"];
      cli.argv(argv);
      assert.ok(
        cli.exit.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, [1]),
        ),
      );
    });

    it("should create a new individual when called with individuals", function () {
      argv._ = ["add", "individuals", "Palace Family Steak House"];
      cli.argv(argv);
      assert.ok(
        cli.exit.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, [0]),
        ),
      );
      const data = new Data();
      data.read(outputDir);
      const artists = data.search({ collection: "individuals" }).results;
      assert.ok(
        artists.some((entry) =>
          isDeepStrictEqual(entry, {
            _id: "Palace Family Steak House",
            names: ["Palace Family Steak House"],
          }),
        ),
      );
      assert.strictEqual(artists.length, 4);
    });

    it("should not print a warning if outputDir specified", function () {
      argv._ = ["add", "individuals", "Palace Family Steak House"];
      cli.argv(argv);
      assert.strictEqual(cli.error.mock.callCount(), 0);
    });
  });

  describe("link", function () {
    it("should link an individual to a track", function () {
      argv._ = ["link", "individual", "1", "track", "1"];
      cli.argv(argv);
      assert.strictEqual(cli.error.mock.callCount(), 0);
      const data = new Data();
      data.read(outputDir);
      const individualTrack = data.search({
        collection: "individual_track",
      }).results;
      assert.deepStrictEqual(individualTrack, [
        { individual_id: "1", track_id: "1" },
      ]);
    });

    it("should allow collections to be specified in reverse order", function () {
      argv._ = ["link", "track", "1", "individual", "1"];
      cli.argv(argv);
      assert.strictEqual(cli.error.mock.callCount(), 0);
      const data = new Data();
      data.read(outputDir);
      const artistTrack = data.search({
        collection: "individual_track",
      }).results;
      assert.deepStrictEqual(artistTrack, [
        { individual_id: "1", track_id: "1" },
      ]);
    });

    it("should not print a warning if outputDir specified", function () {
      argv._ = ["link", "individual", "1", "track", "1"];
      cli.argv(argv);
      assert.strictEqual(cli.error.mock.callCount(), 0);
    });

    it("should convert an integer _id to a string", function () {
      argv._ = ["link", "individual", 1, "track", 1];
      cli.argv(argv);
      assert.strictEqual(cli.error.mock.callCount(), 0);
      const data = new Data();
      data.read(outputDir);
      const artistTrack = data.search({
        collection: "individual_track",
      }).results;
      assert.deepStrictEqual(artistTrack, [
        { individual_id: "1", track_id: "1" },
      ]);
    });

    it("should report an error if we try to link two collections that cannot be linked", function () {
      argv._ = ["link", "individual", "1", "release", "1"];
      cli.argv(argv);
      assert.ok(
        cli.error.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, ["individual and release cannot be linked"]),
        ),
      );
      assert.strictEqual(cli.exit.mock.callCount(), 1);
      assert.ok(
        cli.exit.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, [1]),
        ),
      );
    });
  });

  describe("search", function () {
    it("should return entries with a name that exactly matches the search term", function () {
      argv._ = ["search", "individuals", "Elvis Presley"];
      cli.argv(argv);
      assert.strictEqual(cli.error.mock.callCount(), 0);
      assert.ok(
        cli.dir.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, [[{ _id: "1", names: ["Elvis Presley"] }]]),
        ),
      );
    });

    it("should run using the default data directory if no input or output directories are specified", function () {
      delete argv.inputDir;
      delete argv.outputDir;
      argv._ = ["search", "tracks", "Fanstume [singular] 2024"]; // This track should exist in the default data
      cli.argv(argv);
      assert.strictEqual(cli.error.mock.callCount(), 0);
      assert.ok(
        cli.dir.mock.calls.some(
          ({ arguments: [results] }) =>
            results.length === 1 &&
            results[0]._id === "13483" &&
            isDeepStrictEqual(results[0].names, ["Fanstume [singular] 2024"]),
        ),
      );
    });

    it("should be case insensitive", function () {
      argv._ = ["search", "individuals", "elvis presley"];
      cli.argv(argv);
      assert.strictEqual(cli.error.mock.callCount(), 0);
      assert.ok(
        cli.dir.mock.calls.some(({ arguments: args }) =>
          isDeepStrictEqual(args, [[{ _id: "1", names: ["Elvis Presley"] }]]),
        ),
      );
    });
  });
});
