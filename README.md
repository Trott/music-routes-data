music-routes-data
=================

Music Routes Data: What musicians played on which tracks?

Schema
======

Data is stored in JSON files in the `data` directory.

The graph has three collections:

* `tracks.json`: recordings, identified by a unique `_id` string.
* `individuals.json`: people, each with a unique `_id` string and a `names` array.
* `individual_track.json`: performance relationships with `individual_id` and
  `track_id` strings, plus an optional `credits` array (for example,
  `["vocals", "guitar"]`).

Individuals can include an optional `disambiguation` string to help readers
distinguish people who share a name. Use a short description based on verified
credits. Keep the description separate from the searchable aliases in `names`.
The library rejects empty or whitespace-only strings and non-string values on
creation, reading, and writing.

```json
{
  "_id": "Modesto Briseno (trumpeter)",
  "names": ["Modesto Briseno", "Modesto Briseño"],
  "disambiguation": "Trumpeter with Dawan Muhammad and Jeff Saxton"
}
```

Every track has this structure:

```json
{
  "_id": "36",
  "names": ["Under Pressure"],
  "artists": [
    { "names": ["Queen"] },
    { "names": ["David Bowie"] }
  ],
  "releases": [
    { "names": ["The Best Of 1980/1987"] },
    { "names": ["80s Hits"] }
  ]
}
```

`artists` and `releases` are required arrays with at least one entry. Each entry
has a required, non-empty `names` array containing non-empty strings. Additional
names are aliases for that same artist or release; separate entries represent
separate artists or releases. These metadata objects have no IDs.

An optional `url` on a track links to the recording. Use an absolute HTTP or
HTTPS URL, such as `https://www.youtube.com/watch?v=QTh-OOb19a4` for the
Fred Randolph Quartet at Bird & Beckett. Several tracks can share a concert
video. Include a start time when known. Keep the release title in
`releases` and use `url` for clickable links.

Spotify, YouTube and Bandcamp tracks can include an optional `embedUrl` for the iframe
source. For Spotify, use `https://open.spotify.com/embed/track/{id}` with the
same 22-character ID as `https://open.spotify.com/track/{id}`. Omit sharing
parameters from the player URL.

For YouTube, use `https://www.youtube.com/watch?v={id}` for the ordinary link
and `https://www.youtube.com/embed/{id}` for the player. If the recording begins
partway through a video, convert the timestamp from seconds in the watch URL
to the same number of seconds in the player URL.

```json
{
  "url": "https://www.youtube.com/watch?v=Vyhx3oaWa8w&t=5062s",
  "embedUrl": "https://www.youtube.com/embed/Vyhx3oaWa8w?start=5062"
}
```

Use a visible player that meets [YouTube's size requirements](https://developers.google.com/youtube/player_parameters).
Leave `embedUrl` out if embedding is unavailable.

For example, “The Calaveras Line” on *Haiku Islands Volume One* uses these fields.

```json
{
  "url": "https://warrenteagarden.bandcamp.com/track/the-calaveras-line-2",
  "embedUrl": "https://bandcamp.com/EmbeddedPlayer/v=2/track=3552657098/size=large/tracklist=false/artwork=small/"
}
```

Use the numeric track ID from Bandcamp's player metadata for the exact recording.
If Bandcamp does not offer a player, keep the Bandcamp track `url` and use a
YouTube `embedUrl` only when you can verify the same recording. Choose player
dimensions based on `embedUrl`. The validator checks the format offline and cannot
confirm that the ID matches the recording. Store only the URL, without iframe
markup. Consumers should keep the ordinary link available even when the player
is absent or cannot load.

`bin/verify` validates this requirement when loading the data, in addition to
checking IDs and performance relationships. The data library also rejects invalid
track metadata on creation, reading, and writing. `npm test` runs the tests and
validates the full dataset.

Migration from version 5
========================

This is a breaking schema change. The `artists`, `releases`, `artist_track`, and
`track_release` collections have been removed, including their JSON files and
support in the data library and CLI. Artist and release names (including aliases)
are embedded directly in each associated track. Track IDs, individual IDs, and
performance relationships are unchanged.

Consumers should read `track.artists` and `track.releases` instead of joining the
removed collections. Artist and release metadata is now local to a track;
corrections affecting multiple tracks must update each occurrence. Recordings
with the same title still have distinct track IDs when they are different
performances, such as studio, demo, and live versions.

For CLI usage, see [the command help](doc/cli/help.txt). Adding a track now requires
JSON metadata containing both arrays. Adding individuals and linking people to
tracks continue to work as before.

License
=======

Music Routes Data by Rich Trott is licensed under a [Creative Commons Attribution-ShareAlike 4.0 International License](http://creativecommons.org/licenses/by-sa/4.0/).

<a rel="license" href="http://creativecommons.org/licenses/by-sa/4.0/"><img alt="Creative Commons License" style="border-width:0" src="http://i.creativecommons.org/l/by-sa/4.0/88x31.png" /></a>

