import { readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";

import { decodePng, padImage, RgbaImage } from "../image";
import { buildTable, dropMidCellRules, LineMasks } from "../table";

// Phone screenshots of one or two roster rows: tight crops with the table
// border on the image edge, and centred cell text lining up into a stripe.

const FIXTURES = join(__dirname, "..", "..", "..", "test-fixtures", "rosters");

describe("tight roster crops", () => {
  it("finds a one-row table whose borders touch the image edge once padded", () => {
    // Fictional: one name row under 42 sideways dates, cropped to the border.
    const image = decodePng(new Uint8Array(readFileSync(join(FIXTURES, "tight_crop_one_row.png"))));
    const table = buildTable(padImage(image));
    expect(table).not.toBeNull();
    expect(table!.rows).toBe(2); // header + the one row
    expect(table!.cols).toBe(43); // name column + 42 dates
  });

  it("pads with white and keeps the pixels", () => {
    const image: RgbaImage = { width: 1, height: 1, data: new Uint8Array([10, 20, 30, 255]) };
    const padded = padImage(image, 2);
    expect([padded.width, padded.height]).toEqual([5, 5]);
    expect(Array.from(padded.data.subarray(48, 52))).toEqual([10, 20, 30, 255]);
    expect(Array.from(padded.data.subarray(0, 4))).toEqual([255, 255, 255, 255]);
  });
});

describe("dropMidCellRules", () => {
  const width = 200;
  const height = 60;
  const masksWith = (full: number[], partial: number[], coverage: number): LineMasks => {
    const vertical = new Uint8Array(width * height);
    const horizontal = new Uint8Array(width * height);
    for (const x of full) for (let y = 0; y < height; y += 1) vertical[y * width + x] = 1;
    // A text stripe: on for `coverage` of each 10 px, off in between letters.
    for (const x of partial)
      for (let y = 0; y < height; y += 1) if (y % 10 < coverage * 10) vertical[y * width + x] = 1;
    for (const y of [2, 57]) for (let x = 0; x < width; x += 1) horizontal[y * width + x] = 1;
    return { vertical, horizontal };
  };

  it("drops a centred text stripe between two column borders", () => {
    const full = [10, 44, 78, 112, 146, 180];
    const stripes = [27, 61, 95, 129, 163];
    const masks = masksWith(full, stripes, 0.7);
    const lines = [...full, ...stripes].sort((a, b) => a - b);
    expect(dropMidCellRules(masks, width, height, lines, [2, 57]).xs).toEqual(full);
  });

  it("keeps a faint border that is a full column away from its neighbours", () => {
    const strong = [10, 44, 78, 146, 180];
    const masks = masksWith(strong, [112], 0.7);
    const lines = [10, 44, 78, 112, 146, 180];
    expect(dropMidCellRules(masks, width, height, lines, [2, 57]).xs).toEqual(lines);
  });

  it("keeps every border when all of them run the full height", () => {
    const full = [10, 44, 78, 112, 146, 180];
    expect(dropMidCellRules(masksWith(full, [], 0), width, height, full, [2, 57]).xs).toEqual(full);
  });
});
