const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const Data = require("../lib/Data");
const validateTrack = require("../lib/Data/validate-track");

const track = () => ({
  _id: "test",
  names: ["Test"],
  artists: [{ names: ["Artist", "Alias"] }, { names: ["Collaborator"] }],
  releases: [
    { names: ["Album"] },
    { names: ["Compilation", "Alternate title"] },
  ],
});

describe("track metadata", function () {
  for (const field of ["artists", "releases"]) {
    for (const names of [
      new Array(1),
      ["Valid"].concat(new Array(1), ["Alias"]),
    ]) {
      it(`rejects sparse ${field} names of length ${names.length} on creation`, function () {
        const data = new Data();
        const entry = { ...track(), [field]: [{ names }] };
        assert.throws(() => validateTrack(entry), new RegExp(field));
        assert.strictEqual(
          data.create("tracks", entry).status,
          data.StatusEnum.ERROR,
        );
        assert.deepStrictEqual(
          data.search({ collection: "tracks" }).results,
          [],
        );
      });
    }

    it(`rejects a deleted ${field} name without overwriting valid saved data`, function () {
      const dir = fs.mkdtempSync(
        path.join(os.tmpdir(), "music-routes-sparse-"),
      );
      try {
        const data = new Data();
        assert.strictEqual(
          data.create("tracks", track()).status,
          data.StatusEnum.OK,
        );
        assert.strictEqual(data.write(dir).status, data.StatusEnum.OK);
        const saved = fs.readFileSync(path.join(dir, "tracks.json"), "utf8");
        delete data.search({ collection: "tracks" }).results[0][field][0]
          .names[0];
        assert.strictEqual(data.write(dir).status, data.StatusEnum.ERROR);
        assert.strictEqual(
          fs.readFileSync(path.join(dir, "tracks.json"), "utf8"),
          saved,
        );
        const loaded = new Data();
        assert.strictEqual(loaded.read(dir).status, loaded.StatusEnum.OK);
        assert.deepStrictEqual(
          loaded.search({ collection: "tracks" }).results,
          [track()],
        );
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });

    for (const value of [
      undefined,
      null,
      "name",
      {},
      [],
      [null],
      ["name"],
      [{}],
      [{ names: "name" }],
      [{ names: [] }],
      [{ names: [42] }],
      [{ names: [""] }],
      [{ names: ["   "] }],
      [{ names: ["Valid", false] }],
    ]) {
      it(`rejects ${field} = ${JSON.stringify(value)} without adding the track`, function () {
        const data = new Data();
        const entry = { ...track(), [field]: value };
        assert.throws(() => validateTrack(entry), new RegExp(field));
        assert.strictEqual(
          data.create("tracks", entry).status,
          data.StatusEnum.ERROR,
        );
        assert.deepStrictEqual(
          data.search({ collection: "tracks" }).results,
          [],
        );
      });
    }
  }

  it("preserves multiple artists, releases, and aliases through creation and file round trips", function () {
    const dir = fs.mkdtempSync(
      path.join(os.tmpdir(), "music-routes-metadata-"),
    );
    try {
      const data = new Data();
      assert.strictEqual(
        data.create("tracks", track()).status,
        data.StatusEnum.OK,
      );
      assert.strictEqual(data.write(dir).status, data.StatusEnum.OK);
      assert.deepStrictEqual(fs.readdirSync(dir).sort(), [
        "individual_track.json",
        "individuals.json",
        "tracks.json",
      ]);
      const loaded = new Data();
      assert.strictEqual(loaded.read(dir).status, loaded.StatusEnum.OK);
      assert.deepStrictEqual(loaded.search({ collection: "tracks" }).results, [
        track(),
      ]);
      // Direct JSON edits must be rejected on load, as used by bin/verify.
      fs.writeFileSync(
        path.join(dir, "tracks.json"),
        JSON.stringify([{ ...track(), artists: [] }]),
      );
      assert.strictEqual(new Data().read(dir).status, data.StatusEnum.ERROR);
      // Mutating a returned entry must not allow invalid metadata to be saved.
      loaded.search({ collection: "tracks" }).results[0].releases = [];
      assert.strictEqual(loaded.write(dir).status, data.StatusEnum.ERROR);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("returns an error rather than throwing when a new entry has neither an ID nor names", function () {
    const data = new Data();
    assert.strictEqual(data.create("tracks", {}).status, data.StatusEnum.ERROR);
  });
});
