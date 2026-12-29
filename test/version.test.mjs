import assert from "node:assert/strict";
import test from "node:test";
import { version } from "../src/version.mjs";

test("the version is stated", () => assert.equal(version, "1.0.0"));
