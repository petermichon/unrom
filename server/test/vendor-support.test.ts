import assert from "node:assert/strict";
import { test } from "node:test";

import { matchVendorSupport } from "../src/data/vendor-support.ts";
import type { VendorSupportSnapshot } from "../src/data/vendor-support.ts";

const snapshot: VendorSupportSnapshot = {
  fetchedAt: "2026-11-30T12:00:00.000Z",
  source: "https://endoflife.date",
  products: {
    fairphone: [
      {
        label: "Fairphone 6",
        eol: "2033-06-25",
        link: "https://support.fairphone.com/6",
      },
      {
        label: "Fairphone 5",
        eol: "2031-09-14",
        link: "https://support.fairphone.com/5",
      },
    ],
    oneplus: [
      {
        label: "11",
        eol: "2028-02-07",
        link: "https://service.oneplus.com/11",
      },
    ],
    google: [
      {
        label: "Pixel 9",
        eol: "2031-10-01",
        link: "https://en.wikipedia.org/wiki/Pixel_9",
      },
    ],
    samsung: [
      {
        label: "Galaxy A16",
        eol: "2030-11-20",
        link: "https://doc.samsungmobile.com/a16",
      },
      {
        label: "Galaxy A16",
        eol: "2031-11-20",
        link: "https://doc.samsungmobile.com/a16-other",
      },
    ],
  },
};

test("a vendor-stated date is matched to the model", () => {
  assert.deepEqual(matchVendorSupport(snapshot, "fairphone", "Fairphone 5"), {
    endsAt: "2031-09-14",
    sourceUrl: "https://support.fairphone.com/5",
    checkedAt: "2026-11-30",
  });
});

test("the catalogue's brand words and Gen. do not block a match", () => {
  assert.equal(
    matchVendorSupport(snapshot, "fairphone", "The Fairphone (Gen. 6)")?.endsAt,
    "2033-06-25",
  );
});

test("a 5G device falls back to the one model entry without a 5G label", () => {
  assert.equal(
    matchVendorSupport(snapshot, "oneplus", "OnePlus 11 5G")?.endsAt,
    "2028-02-07",
  );
});

test("a non-vendor citation is not evidence the vendor stated the date", () => {
  assert.equal(matchVendorSupport(snapshot, "google", "Pixel 9"), null);
});

test("two entries that disagree leave the date unrecorded", () => {
  assert.equal(matchVendorSupport(snapshot, "samsung", "Galaxy A16"), null);
});

test("a name that does not match exactly is not guessed", () => {
  assert.equal(matchVendorSupport(snapshot, "fairphone", "Fairphone 4"), null);
  assert.equal(matchVendorSupport(snapshot, "fairphone", null), null);
});

test("a non-Latin variant is left unrecorded rather than stripped to a match", () => {
  assert.equal(
    matchVendorSupport(snapshot, "oneplus", "OnePlus 11 5G 中国版"),
    null,
  );
});
