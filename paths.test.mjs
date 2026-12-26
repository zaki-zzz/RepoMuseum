import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { analyze, hidden, highlight, validate } from "./paths.mjs";

const read = file => readFileSync(new URL(file, import.meta.url), "utf8");
const hash = n => n.toString(16).padStart(40, "0");
const file = (name, id = 500, size = 14) => [name, size, hash(id)];
function trail(...snapshots) {
  return {
    slug: "example/project",
    stop: "root",
    frames: snapshots.map((files, i) => ({
      sha: hash(i + 11), parent: i ? hash(i + 10) : null,
      tree: hash(i + 80), date: "2026-04-06", files,
    })),
  };
}
const inspect = (...frames) => analyze(validate(trail(...frames)));

test("pinned exhibits agree with the independent Git endpoint and per-step diffs", () => {
  const expected = JSON.parse(read("audit.json"));
  const source = read("trails.js").trim();
  assert.ok(source.startsWith("window.trails=") && source.endsWith(";"));
  const samples = JSON.parse(source.slice("window.trails=".length, -1));
  assert.deepEqual(samples.map(s => s.slug).sort(), Object.keys(expected).sort());
  for (const input of samples) {
    const data = validate(input);
    const { rows, seen, endpoints, hidden: count } = analyze(data);
    const invisible = rows.filter(hidden);
    assert.equal(count, invisible.length);
    assert.equal(count, seen - endpoints);
    for (const row of rows) assert.ok(row.states[highlight(row)], row.path);
    assert.deepEqual({
      first: data.frames[0].sha, last: data.frames.at(-1).sha, seen, endpoints,
      // The UI works in zero-based indices. The audit lists one-based frames.
      hidden: Object.fromEntries(invisible.map(r => [
        r.path, r.events.map(e => e.i + 1),
      ])),
    }, expected[data.slug], data.slug);
  }
});

test("same-size edits change content identity, even when the original returns", () => {
  const a = file("a"), b = file("b", 501);
  const result = inspect([a, b], [file("a", 502), file("b", 503)], [a, file("b", 503)]);
  const back = result.paths.get("a");
  assert.deepEqual([result.seen, result.endpoints, result.hidden], [2, 1, 1]);
  assert.equal(back.kind, "back");
  assert.equal(hidden(back), true);
  assert.equal(highlight(back), 1);
  assert.deepEqual(back.events, [{i: 1, kind: "edited"}, {i: 2, kind: "edited"}]);
  assert.equal(result.paths.get("b").kind, "net");
});

test("deletion, absence and reappearance keep separate path histories", () => {
  const original = file("a"), gone = file("deleted"), renamed = file("renamed");
  const result = inspect([original, gone], [renamed], [], [original]);
  const row = result.paths.get("a");
  assert.equal(row.kind, "back");
  assert.deepEqual(row.events, [{i: 1, kind: "removed"}, {i: 3, kind: "added"}]);
  assert.equal(highlight(row), 3);
  assert.equal(result.paths.get("renamed").kind, "brief");
  assert.equal(highlight(result.paths.get("renamed")), 1);
  assert.equal(highlight(result.paths.get("deleted")), 0);
  assert.deepEqual([result.seen, result.endpoints, result.hidden], [3, 1, 2]);
});

test("zero-byte files and special path names stay distinct from absence", () => {
  const names = ["__proto__", "constructor", "toString", "库/🌍 #?.md"];
  const files = names.map(name => file(name, 600, 0));
  const { paths, rows, hidden: count } = inspect([], files, []);
  assert.equal(count, names.length);
  assert.equal(rows.length, names.length);
  for (const name of names) {
    const row = paths.get(name);
    assert.deepEqual(row.states, [null, {size: 0, hash: hash(600)}, null]);
    assert.equal(row.peak, 0);
    assert.equal(row.kind, "brief");
    assert.equal(highlight(row), 1);
  }
});

test("one observed frame establishes no change, even at a history gap", () => {
  const data = trail([file("a")]);
  data.stop = "gap";
  data.frames[0].parent = hash(9);
  const checked = validate(data);
  assert.equal(checked.stop, "gap");
  const result = analyze(checked);
  assert.deepEqual([result.seen, result.endpoints, result.hidden], [0, 0, 0]);
  assert.equal(result.rows[0].kind, "still");
  assert.equal(hidden(result.rows[0]), false);
  assert.equal(highlight(result.rows[0]), 0);
  assert.deepEqual(inspect([]).rows, []);
});

test("a gap before the window cannot excuse a missing edge inside it", () => {
  const data = trail([], [], []);
  data.stop = "gap";
  data.frames[0].parent = hash(9);
  assert.equal(validate(data).frames.length, 3);
  for (const parent of [hash(9), null, data.frames[0].sha, data.frames[2].sha]) {
    data.frames[2].parent = parent;
    assert.throws(() => validate(data));
  }
  data.frames[2].parent = data.frames[1].sha;
  data.frames[0].parent = data.frames[2].sha;
  assert.throws(() => validate(data));
});

test("reject malformed data before analysis", () => {
  const valid = trail([file("a")], [file("b")]);
  for (const invalid of [
    null, trail(), trail(...Array.from({length: 13}, () => [])),
    {...valid, stop: "unknown"}, {...valid, slug: "example/project/extra"},
    trail([file("x"), file("x", 501)]), trail([file("x", 500, -1)]),
    trail([file("x", 500, 1.5)]), trail([file("x")], [file("y", 500, 8)]),
    trail([["x", 1, "abbreviated"]]), trail([["x", 1]]),
    ...["", "/a", "a//b", "../a", "a/./b", "a\\b", "a\nb", "a\0b"].map(p => trail([file(p)])),
  ]) assert.throws(() => validate(invalid));
  for (const change of [
    {date: "2025-02-29"}, {sha: "abc"}, {sha: valid.frames[0].sha},
    {tree: "x".repeat(40)}, {files: {}},
  ]) {
    const data = structuredClone(valid);
    Object.assign(data.frames[1], change);
    assert.throws(() => validate(data));
  }
});

test("reject conflicting root labels and inconsistent repeated trees", () => {
  const input = trail([file("a")], [file("b")]);
  assert.throws(() => validate({...input,stop:"gap"}));
  input.frames[0].parent=hash(4);
  assert.throws(() => validate(input));
  input.stop="gap";
  input.frames[1].tree=input.frames[0].tree;
  assert.throws(() => validate(input));
  input.frames[1].files=input.frames[0].files;
  assert.equal(validate(input).frames.length,2);
});
