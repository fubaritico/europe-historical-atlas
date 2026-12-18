import type { ProgressReport } from '@europe-historical-atlas/core/pipeline/mapCompute'

/**
 * A change of year's progress, said only while that change is the current one (Copilot's review of PR #5): an
 * overtaken change goes on computing in the worker, and its steps would otherwise overwrite the newer change's bar —
 * its phase and its percentage (ATLAS-641: the reader may change the date again while a map loads).
 * @param report - where the progress goes, the bar
 * @param isCurrent - whether the change is still the one asked
 * @returns the same report, silent once the change is overtaken
 */
export function currentReport(report: ProgressReport, isCurrent: () => boolean): ProgressReport {
  return (fraction, phase) => {
    if (isCurrent()) report(fraction, phase)
  }
}
