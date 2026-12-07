// AGPL-3.0-only
import {
  buildCrossSectionWellColumnsFromSnapshot,
  renderHydrogeologicalCrossSectionSvg,
} from '../viz3d/cinemaControlsAndCrossSectionEngine.ts';

/** Export is loaded only when the user requests a geological profile. */
export function exportHydrogeologicalProfile(
  snapshot: Parameters<typeof buildCrossSectionWellColumnsFromSnapshot>[0],
  verdicts: Parameters<typeof buildCrossSectionWellColumnsFromSnapshot>[1],
  payloadSha256: string | undefined,
): string {
  const cols = buildCrossSectionWellColumnsFromSnapshot(snapshot, verdicts);
  const crsLabel = `EPSG:${snapshot.crsEpsg}`;
  const svg = renderHydrogeologicalCrossSectionSvg(cols, {
    projectTitle: snapshot.title,
    crsLabel,
    payloadSha256: payloadSha256 ?? '0'.repeat(64),
  });
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `ecbyts-perfil-geologico-${snapshot.projectId}.svg`;
    anchor.click();
  } finally {
    URL.revokeObjectURL(url);
  }
  return crsLabel;
}
