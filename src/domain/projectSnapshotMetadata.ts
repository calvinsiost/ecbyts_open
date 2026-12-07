// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
import type { GeodeticOriginAnchor, ProjectRaciMatrix, RtTechnicalDecisionRecord } from '../contracts/types.ts';

type Obj = Record<string, unknown>;
const obj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string';
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const roles = new Set(['MODELER', 'RT', 'RL', 'AUDITOR', 'FIELD_LAB', 'EXTERNAL_AUTHORITY']);
const textFields = (o: Obj, keys: readonly string[]) => keys.every((k) => text(o[k]));
const optionalText = (o: Obj, keys: readonly string[]) => keys.every((k) => o[k] === undefined || text(o[k]));

export function validGeodeticOrigin(v: unknown): v is GeodeticOriginAnchor {
  return obj(v) && ['local_meters','utm_metric','wgs84_latlon'].includes(String(v.sourceSystem)) &&
    finite(v.originEastingM) && finite(v.originNorthingM) && finite(v.datumEpsg) &&
    (v.utmZone === undefined || (finite(v.utmZone) && Number.isInteger(v.utmZone) && v.utmZone >= 1 && v.utmZone <= 60)) &&
    (v.hemisphere === undefined || v.hemisphere === 'N' || v.hemisphere === 'S');
}
export function validRaciData(v: unknown): v is ProjectRaciMatrix {
  return obj(v) && v.schemaVersion === 'ecbt.raci/1.0.0' && text(v.updatedAtIso) &&
    Array.isArray(v.stakeholders) && v.stakeholders.every((s: unknown) => obj(s) && roles.has(String(s.roleId)) &&
      text(s.displayName) && optionalText(s,['email','councilRegistry','organizationName'])) &&
    Array.isArray(v.activities) && v.activities.every((a: unknown) => obj(a) &&
      textFields(a,['activityId','phaseLabelPtBr','deliverablePtBr']) && obj(a.assignments) &&
      Object.entries(a.assignments).every(([k,r]) => roles.has(k) && ['R','A','C','I'].includes(String(r))));
}
export function validRtDecisions(v: unknown): v is readonly RtTechnicalDecisionRecord[] {
  return Array.isArray(v) && v.every((d: unknown) => {
    if (!obj(d) || !textFields(d,['decisionId','titlePtBr','decisionTakenPtBr','technicalBasisAndAssumptionsPtBr','whatCanGoWrongPtBr']) ||
      !['draft','decided_by_rt','ratified_by_rl','superseded'].includes(String(d.status)) || !Array.isArray(d.linkedElementIds) ||
      !d.linkedElementIds.every(text) || !optionalText(d,['rtName','rtRegistryCode','artDocumentRef','decidedAtIso','rlRatifiedBy','rlRatifiedAtIso'])) return false;
    const impact=d.failureConsequences;
    return obj(impact) && textFields(impact,['humanHealthAndSafetyPtBr','environmentalMediaPtBr','legalAndRegulatoryPtBr','financialAndOperationalPtBr']) &&
      finite(impact.estimatedContingencyBrlCents) && ['low','moderate','high','catastrophic'].includes(String(impact.severity)) &&
      Array.isArray(d.addressingAndEscalation) && d.addressingAndEscalation.every((step: unknown) =>
        obj(step) && finite(step.stepOrder) && finite(step.maxResponseHours) && roles.has(String(step.initiatedByRole)) &&
        roles.has(String(step.addressedToRole)) && textFields(step,['triggerConditionPtBr','recipientNameOrEntityPtBr','contactChannelPtBr','mandatoryActionPtBr']));
  });
}
