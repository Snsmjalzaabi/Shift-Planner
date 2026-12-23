// Read a roster image: find the table, then the dates and names.
//
// The normal grid is tried first. Only if it yields no dates or no employee
// rows is a second grid tried that also ignores centred cell text mistaken
// for column lines (common in small, tightly cropped phone screenshots), so
// rosters that already read correctly are never affected.

import { analyseRoster, GridSource, ProgressFn, RosterAnalysis } from "./extract";
import { RgbaImage } from "./image";
import { createImageGridSource, OcrEngine } from "./imageSource";
import { buildTable, TableGrid } from "./table";

export type ImageRosterResult = {
  table: TableGrid;
  source: GridSource;
  analysis: RosterAnalysis | null;
  error?: string;
};

const sameGrid = (a: TableGrid, b: TableGrid) =>
  a.lines.xs.join() === b.lines.xs.join() && a.lines.ys.join() === b.lines.ys.join();

/** Null when no table grid is found at all. */
export async function readImageRoster(
  image: RgbaImage,
  ocr: OcrEngine,
  options: { fallback: { year: number; month: number }; progress?: ProgressFn },
): Promise<ImageRosterResult | null> {
  const normal = buildTable(image);
  const strict = buildTable(image, { dropMidCellText: true });
  const tables = [normal, strict].filter((t): t is TableGrid => t !== null);
  let best: ImageRosterResult | null = null;
  for (let i = 0; i < tables.length; i += 1) {
    const table = tables[i];
    if (i > 0 && sameGrid(table, tables[0])) continue;
    const source = createImageGridSource(image, table, ocr);
    const { analysis, error } = await analyseRoster(source, options);
    const result = { table, source, analysis, error };
    if (!best || score(result) > score(best)) best = result;
    if (looksComplete(result)) break;
  }
  return best;
}

/** Usable readings first, then the one with more dates. */
function score(result: ImageRosterResult): number {
  const { analysis } = result;
  if (!analysis || !analysis.employees.length) return 0;
  return 1 + analysis.dates.length;
}

/**
 * Most columns along the date axis of a roster are dates. When a reading
 * found dates in fewer than half of them, the grid probably split each date
 * column in two, so the other grid is tried as well.
 */
function looksComplete(result: ImageRosterResult): boolean {
  const { analysis, table } = result;
  if (!analysis || !analysis.employees.length) return false;
  const slots = analysis.orientation === "dates-across" ? table.cols : table.rows;
  return analysis.dates.length >= slots * 0.5;
}
