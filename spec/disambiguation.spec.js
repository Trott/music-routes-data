const { it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Data = require("../lib/Data");
const add = require("../lib/cli/add");

it("keeps namesakes distinct through CLI creation, writing and reading", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "music-routes-"));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const data = new Data();
  const metadata = { _id: "Alex Lee (drummer)", disambiguation: "Drummer" };
  assert.equal(add(data, "individuals", "Alex Lee").status, data.StatusEnum.OK);
  assert.equal(
    add(data, "individuals", "Alex Lee", JSON.stringify(metadata)).status,
    data.StatusEnum.OK,
  );
  assert.equal(data.write(dir).status, data.StatusEnum.OK);

  const loaded = new Data();
  assert.equal(loaded.read(dir).status, loaded.StatusEnum.OK);
  const people = loaded.search({ collection: "individuals" }).results;
  assert.deepEqual(people, [
    { _id: "Alex Lee", names: ["Alex Lee"] },
    { ...metadata, names: ["Alex Lee"] },
  ]);

  const file = path.join(dir, "individuals.json");
  const saved = fs.readFileSync(file, "utf8");
  people[1].disambiguation = " ";
  assert.equal(loaded.write(dir).status, loaded.StatusEnum.ERROR);
  assert.equal(fs.readFileSync(file, "utf8"), saved);
  fs.writeFileSync(file, JSON.stringify(people));
  assert.equal(data.read(dir).status, data.StatusEnum.ERROR);
});

it("rejects invalid labels and malformed individual metadata", () => {
  const data = new Data();
  for (const disambiguation of [undefined, null, false, 1, [], {}, "", " \t"]) {
    const result = data.create("individuals", {
      names: ["Alex"],
      disambiguation,
    });
    assert.equal(result.status, data.StatusEnum.ERROR);
    assert.match(result.message, /disambiguation/);
  }
  for (const metadata of ["{", "null", "1", "[]"]) {
    assert.equal(
      add(data, "individuals", "Alex", metadata).status,
      data.StatusEnum.ERROR,
    );
  }
  assert.deepEqual(data.search({ collection: "individuals" }).results, []);
});
