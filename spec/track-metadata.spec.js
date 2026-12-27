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
  const bandcamp = {
    url: "https://warrenteagarden.bandcamp.com/track/the-calaveras-line-2",
    embedUrl:
      "https://bandcamp.com/EmbeddedPlayer/v=2/track=3552657098/size=large/tracklist=false/artwork=small/",
  };

  it("preserves the Bandcamp player and rejects invalid edits on write and read", (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "music-routes-player-"));
    t.after(() => fs.rmSync(dir, { recursive: true }));
    const data = new Data();
    const entry = { ...track(), ...bandcamp };
    assert.equal(data.create("tracks", entry).status, data.StatusEnum.OK);
    assert.equal(data.write(dir).status, data.StatusEnum.OK);
    const loaded = new Data();
    assert.equal(loaded.read(dir).status, loaded.StatusEnum.OK);
    const [saved] = loaded.search({ collection: "tracks" }).results;
    assert.deepEqual(saved, entry);
    delete saved.url;
    assert.equal(loaded.write(dir).status, loaded.StatusEnum.ERROR);
    const file = path.join(dir, "tracks.json");
    assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), [entry]);
    fs.writeFileSync(file, JSON.stringify([{ ...entry, embedUrl: entry.url }]));
    assert.equal(data.read(dir).status, data.StatusEnum.ERROR);
  });

  it("requires a Spotify player to match the linked track", () => {
    const url = "https://open.spotify.com/track/4ROYC4vHfPZ28mqz0eLrzL";
    const embedUrl =
      "https://open.spotify.com/embed/track/4ROYC4vHfPZ28mqz0eLrzL";
    const data = new Data();
    const entry = { ...track(), url, embedUrl };
    assert.equal(data.create("tracks", entry).status, data.StatusEnum.OK);
    assert.deepEqual(data.search({ collection: "tracks" }).results, [entry]);
    assert.doesNotThrow(() =>
      validateTrack({ ...entry, url: url + "?si=share" }),
    );
    for (const invalid of [
      { url: bandcamp.url },
      { embedUrl: bandcamp.embedUrl },
      { embedUrl: url },
      {
        embedUrl: "https://open.spotify.com/embed/track/6NvXZDCFGIML0bd5JbZ6Xu",
      },
      { embedUrl: embedUrl.replace("https:", "http:") },
      { embedUrl: embedUrl.replace(".com", ".com.example.org") },
      { url: url.slice(0, -1), embedUrl: embedUrl.slice(0, -1) },
    ]) {
      assert.throws(() => validateTrack({ ...entry, ...invalid }), /embedUrl/);
    }
  });

  it("preserves YouTube video IDs and timestamps through creation, write and read", (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "music-routes-youtube-"));
    t.after(() => fs.rmSync(dir, { recursive: true }));
    const data = new Data();
    const entries = [
      {
        ...track(),
        url: "https://www.youtube.com/watch?v=QTh-OOb19a4",
        embedUrl: "https://www.youtube.com/embed/QTh-OOb19a4",
      },
      {
        ...track(),
        _id: "timestamp",
        url: "https://www.youtube.com/watch?v=Vyhx3oaWa8w&t=5062s",
        embedUrl: "https://www.youtube.com/embed/Vyhx3oaWa8w?start=5062",
      },
      {
        ...track(),
        _id: "fallback",
        url: bandcamp.url,
        embedUrl: "https://www.youtube.com/embed/QTh-OOb19a4",
      },
      {
        ...track(),
        _id: "timestamped-fallback",
        url: bandcamp.url,
        embedUrl: "https://www.youtube.com/embed/Vyhx3oaWa8w?start=5062",
      },
    ];
    for (const entry of entries) {
      assert.equal(data.create("tracks", entry).status, data.StatusEnum.OK);
    }
    assert.equal(data.write(dir).status, data.StatusEnum.OK);
    const loaded = new Data();
    assert.equal(loaded.read(dir).status, loaded.StatusEnum.OK);
    const saved = loaded.search({ collection: "tracks" }).results;
    assert.deepEqual(saved, entries);
    saved[1].embedUrl = saved[0].embedUrl;
    assert.equal(loaded.write(dir).status, loaded.StatusEnum.ERROR);
    fs.writeFileSync(path.join(dir, "tracks.json"), JSON.stringify(saved));
    assert.equal(data.read(dir).status, data.StatusEnum.ERROR);
  });

  it("rejects mismatched YouTube IDs, timestamps and origins", () => {
    const url = "https://www.youtube.com/watch?v=Vyhx3oaWa8w";
    const embedUrl = "https://www.youtube.com/embed/Vyhx3oaWa8w";
    for (const invalid of [
      { url: url + "&t=5062s" },
      { embedUrl: embedUrl + "?start=1" },
      { url: url + "&t=5062", embedUrl: embedUrl + "?start=2" },
      { url: url.replace("youtube.com", "youtube.com.example.org") },
      { embedUrl: embedUrl.replace("youtube.com", "youtube.com.example.org") },
      { embedUrl: embedUrl.replace("https:", "http:") },
      { embedUrl: embedUrl + "?autoplay=1" },
      { url: url.slice(0, -1), embedUrl: embedUrl.slice(0, -1) },
      { embedUrl: bandcamp.embedUrl },
    ]) {
      assert.throws(
        () => validateTrack({ ...track(), url, embedUrl, ...invalid }),
        /embedUrl/,
      );
    }
  });

  it("requires a Bandcamp player to be paired with a Bandcamp track link", () => {
    const data = new Data();
    const { url, embedUrl } = bandcamp;
    for (const invalid of [
      { embedUrl },
      { embedUrl, url: "https://example.org/track/song" },
      { embedUrl, url: "https://artist.bandcamp.com/album/album" },
      ...[
        null,
        123,
        [embedUrl],
        "https://www.youtube.com.example.org/embed/QTh-OOb19a4",
        "https://www.youtube.com/embed/QTh-OOb19a4?autoplay=1",
        "https://www.youtube.com/embed/QTh-OOb19a4?start=-1",
        "https://www.youtube.com/embed/short",
        "",
        url,
        "<iframe></iframe>",
        embedUrl.replace("https:", "http:"),
        embedUrl.replace("bandcamp.com", "bandcamp.com.example.org"),
        embedUrl.replace("bandcamp.com", "bandcamp.com@example.org"),
        embedUrl.replace("EmbeddedPlayer", "other"),
        embedUrl.replace("track=", "album="),
        embedUrl.replace("3552657098", "invalid"),
        embedUrl + "../../",
        embedUrl + "?redirect=external",
      ].map((value) => ({ url, embedUrl: value })),
    ]) {
      const result = data.create("tracks", { ...track(), ...invalid });
      assert.equal(result.status, data.StatusEnum.ERROR);
      assert.match(result.message, /embedUrl/);
    }
    assert.deepEqual(data.search({ collection: "tracks" }).results, []);
    assert.doesNotThrow(() => validateTrack({ ...track(), url }));
    assert.doesNotThrow(() =>
      validateTrack({
        ...track(),
        url,
        embedUrl:
          "https://bandcamp.com/EmbeddedPlayer/track=3552657098/size=small/bgcol=ffffff/linkcol=0687f5/transparent=true/",
      }),
    );
  });

  it("preserves a recording URL and rejects invalid edits on write and read", (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "music-routes-url-"));
    t.after(() => fs.rmSync(dir, { recursive: true }));
    const data = new Data();
    const entry = {
      ...track(),
      url: "https://www.youtube.com/watch?v=IvMUDLyMCf4&t=1286s",
    };
    assert.equal(data.create("tracks", entry).status, data.StatusEnum.OK);
    assert.equal(data.write(dir).status, data.StatusEnum.OK);
    const loaded = new Data();
    assert.equal(loaded.read(dir).status, loaded.StatusEnum.OK);
    const [saved] = loaded.search({ collection: "tracks" }).results;
    assert.deepEqual(saved, entry);
    saved.url = "javascript:alert(1)";
    assert.equal(loaded.write(dir).status, loaded.StatusEnum.ERROR);
    fs.writeFileSync(path.join(dir, "tracks.json"), JSON.stringify([saved]));
    assert.equal(data.read(dir).status, data.StatusEnum.ERROR);
  });

  it("accepts only absolute HTTP(S) links when a URL is provided", () => {
    const data = new Data();
    for (const url of [
      null,
      undefined,
      [],
      "",
      "example.com",
      "/song",
      "ftp://example.com",
      "https://",
      "https://example.com/a b",
      "https://example.com:bad",
    ]) {
      const result = data.create("tracks", { ...track(), url });
      assert.equal(result.status, data.StatusEnum.ERROR);
      assert.match(result.message, /url/);
    }
    assert.equal(
      data.create("tracks", { ...track(), url: "http://example.org/song" })
        .status,
      data.StatusEnum.OK,
    );
  });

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
