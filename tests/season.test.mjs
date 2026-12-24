import test from "node:test";
import assert from "node:assert/strict";
import { seasonInfo, easterSunday, thanksgiving } from "../js/season.js";

const on = (y, m, d) => seasonInfo(new Date(y, m - 1, d))?.key || null;

test("seasons follow the church calendar and turn themselves off", () => {
  assert.equal(on(2026, 11, 30), null);
  assert.equal(on(2026, 12, 1), "christmas");
  assert.equal(on(2026, 12, 24), "christmas");
  assert.equal(on(2026, 12, 31), "newyear");
  assert.equal(on(2027, 1, 2), "newyear");
  assert.equal(on(2027, 1, 6), "christmas");
  assert.equal(on(2027, 1, 7), null);
  // Canadian Thanksgiving: second Monday of October, from the Friday before.
  assert.equal(thanksgiving(2026).getDate(), 12);
  assert.equal(on(2026, 10, 9), "thanksgiving");
  assert.equal(on(2026, 10, 12), "thanksgiving");
  assert.equal(on(2026, 10, 13), null);
  // Easter Sunday and Monday.
  assert.deepEqual([easterSunday(2026).getMonth() + 1, easterSunday(2026).getDate()], [4, 5]);
  assert.deepEqual([easterSunday(2027).getMonth() + 1, easterSunday(2027).getDate()], [3, 28]);
  assert.equal(on(2027, 3, 28), "easter");
  assert.equal(on(2027, 3, 29), "easter");
  assert.equal(on(2027, 3, 30), null);
  assert.equal(seasonInfo(new Date(2026, 11, 31)).burst, "fireworks");
  assert.equal(seasonInfo(new Date(2026, 11, 24)).burst, "star");
});
