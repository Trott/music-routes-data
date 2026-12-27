const assert = require("assert");

const bandcampTrack =
  /^https?:\/\/[a-z0-9-]+\.bandcamp\.com\/track\/[a-z0-9-]+\/?(?:[?#].*)?$/i;
const bandcampPlayer =
  /^https:\/\/bandcamp\.com\/EmbeddedPlayer\/(?:v=2\/)?track=[1-9]\d*\/(?:(?:size|tracklist|artwork|bgcol|linkcol|transparent)=[a-zA-Z0-9]+\/)*$/;

module.exports = function (track) {
  if (Object.hasOwn(track, "url")) {
    const { url } = track;
    assert.ok(
      typeof url === "string" &&
        /^https?:\/\/[^/\s\\]+[^\s\\]*$/i.test(url) &&
        URL.canParse(url),
      `Track ${track._id}: url must be an absolute HTTP or HTTPS URL`,
    );
  }

  if (Object.hasOwn(track, "embedUrl")) {
    assert.ok(
      Object.hasOwn(track, "url") && bandcampTrack.test(track.url),
      `Track ${track._id}: embedUrl requires a Bandcamp track url`,
    );
    assert.ok(
      typeof track.embedUrl === "string" && bandcampPlayer.test(track.embedUrl),
      `Track ${track._id}: embedUrl must be an HTTPS Bandcamp track player URL`,
    );
  }

  for (const field of ["artists", "releases"]) {
    const entries = track[field];
    assert.ok(
      Array.isArray(entries) && entries.length > 0,
      `Track ${track._id}: ${field} must be a non-empty array`,
    );
    for (const entry of entries) {
      assert.ok(
        entry &&
          Array.isArray(entry.names) &&
          entry.names.length > 0 &&
          Array.from(entry.names).every(
            (name) => typeof name === "string" && name.trim().length > 0,
          ),
        `Track ${track._id}: each ${field} entry must have a non-empty names array of non-empty strings`,
      );
    }
  }
};
