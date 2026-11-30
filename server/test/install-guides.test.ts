import assert from "node:assert/strict";
import { test } from "node:test";

import {
  installGuide,
  projectInstallGuide,
} from "../src/data/install-guides.ts";

test("a project with a per-device guide yields its address", () => {
  assert.equal(
    installGuide("lineageos", "cheetah"),
    "https://wiki.lineageos.org/devices/cheetah/install",
  );
  assert.equal(
    installGuide("calyxos", "cheetah"),
    "https://calyxos.org/install/devices/cheetah/",
  );
  assert.equal(
    installGuide("eos", "cheetah"),
    "https://doc.e.foundation/devices/cheetah/install",
  );
});

test("a codename is used as published, including its case", () => {
  assert.equal(
    installGuide("lineageos", "FP3"),
    "https://wiki.lineageos.org/devices/FP3/install",
  );
});

test("a project without a guide yields no link rather than a guess", () => {
  assert.equal(installGuide("grapheneos", "cheetah"), null);
  assert.equal(installGuide("unknown-project", "cheetah"), null);
});

test("a project-wide guide is separate from a per-device one", () => {
  assert.equal(
    projectInstallGuide("grapheneos"),
    "https://grapheneos.org/install/",
  );
  assert.equal(projectInstallGuide("lineageos"), null);
});
