/* global fetch */
import assert from'node:assert/strict'
import{sql,literal,localKeys,api}from'../scripts/local-db.mjs'
export async function cleanupReviewFixtures(ids){
 if(!ids.length||sql("SELECT to_regclass('public.reports') IS NOT NULL").trim()!=='t')return
 const arr=`ARRAY[${ids.map(literal)}]::uuid[]`,paths=JSON.parse(sql(`SELECT coalesce(json_agg(e.object_path),'[]') FROM public.evidence e WHERE e.report_revision_id IN(SELECT rr.id FROM public.report_revisions rr JOIN public.reports r ON r.id=rr.report_id JOIN public.visits v ON v.id=r.visit_id WHERE v.worker_id=ANY(${arr})) OR e.action_submission_id IN(SELECT s.id FROM public.action_submissions s JOIN public.corrective_actions a ON a.id=s.action_id JOIN public.incident_cases c ON c.id=a.case_id JOIN public.execution_incidents i ON i.id=c.incident_id JOIN public.visits v ON v.id=i.visit_id WHERE v.worker_id=ANY(${arr}));`))
 if(paths.length){const k=localKeys(),r=await fetch(api+'/storage/v1/object/mapeo-evidence',{method:'DELETE',headers:{apikey:k.service,Authorization:`Bearer ${k.service}`,'Content-Type':'application/json'},body:JSON.stringify({prefixes:paths})});assert.equal(r.status,200)}
 sql(`BEGIN;
 CREATE TEMP TABLE fixture_m05_reports ON COMMIT DROP AS SELECT r.id FROM public.reports r JOIN public.visits v ON v.id=r.visit_id WHERE v.worker_id=ANY(${arr});
 CREATE TEMP TABLE fixture_m05_cases ON COMMIT DROP AS SELECT c.id FROM public.incident_cases c JOIN public.execution_incidents i ON i.id=c.incident_id JOIN public.visits v ON v.id=i.visit_id WHERE v.worker_id=ANY(${arr});
 CREATE TEMP TABLE fixture_m05_ids ON COMMIT DROP AS SELECT id::text FROM fixture_m05_reports UNION SELECT id::text FROM fixture_m05_cases
 UNION SELECT rr.id::text FROM public.report_revisions rr WHERE rr.report_id IN(SELECT id FROM fixture_m05_reports)
 UNION SELECT rv.id::text FROM public.report_reviews rv JOIN public.report_revisions rr ON rr.id=rv.revision_id WHERE rr.report_id IN(SELECT id FROM fixture_m05_reports)
 UNION SELECT iv.id::text FROM public.implementation_verifications iv WHERE iv.report_id IN(SELECT id FROM fixture_m05_reports)
 UNION SELECT ir.id::text FROM public.implementation_reviews ir JOIN public.implementation_verifications iv ON iv.id=ir.verification_id WHERE iv.report_id IN(SELECT id FROM fixture_m05_reports)
 UNION SELECT a.id::text FROM public.corrective_actions a WHERE a.case_id IN(SELECT id FROM fixture_m05_cases)
 UNION SELECT s.id::text FROM public.action_submissions s JOIN public.corrective_actions a ON a.id=s.action_id WHERE a.case_id IN(SELECT id FROM fixture_m05_cases)
 UNION SELECT ar.id::text FROM public.action_reviews ar JOIN public.action_submissions s ON s.id=ar.submission_id JOIN public.corrective_actions a ON a.id=s.action_id WHERE a.case_id IN(SELECT id FROM fixture_m05_cases)
 UNION SELECT pv.id::text FROM public.incident_priority_versions pv WHERE pv.created_by=ANY(${arr})
 UNION SELECT e.id::text FROM public.evidence e WHERE e.report_revision_id IN(SELECT rr.id FROM public.report_revisions rr WHERE rr.report_id IN(SELECT id FROM fixture_m05_reports)) OR e.action_submission_id IN(SELECT s.id FROM public.action_submissions s JOIN public.corrective_actions a ON a.id=s.action_id WHERE a.case_id IN(SELECT id FROM fixture_m05_cases));
 DELETE FROM private.review_operations WHERE actor_id=ANY(${arr});
 DELETE FROM public.evidence WHERE id::text IN(SELECT id FROM fixture_m05_ids) AND activity_id IS NULL;
 DELETE FROM public.action_reviews WHERE submission_id IN(SELECT s.id FROM public.action_submissions s JOIN public.corrective_actions a ON a.id=s.action_id WHERE a.case_id IN(SELECT id FROM fixture_m05_cases));
 UPDATE public.corrective_actions SET current_submission_id=NULL WHERE case_id IN(SELECT id FROM fixture_m05_cases);
 DO $clean$ DECLARE n integer;BEGIN LOOP DELETE FROM public.action_submissions s WHERE s.action_id IN(SELECT a.id FROM public.corrective_actions a WHERE a.case_id IN(SELECT id FROM fixture_m05_cases)) AND NOT EXISTS(SELECT 1 FROM public.action_submissions child WHERE child.previous_id=s.id);GET DIAGNOSTICS n=ROW_COUNT;EXIT WHEN n=0;END LOOP;END;$clean$;
 DELETE FROM public.corrective_actions WHERE case_id IN(SELECT id FROM fixture_m05_cases);DELETE FROM public.incident_cases WHERE id IN(SELECT id FROM fixture_m05_cases);
 DELETE FROM public.implementation_reviews WHERE verification_id IN(SELECT iv.id FROM public.implementation_verifications iv WHERE iv.report_id IN(SELECT id FROM fixture_m05_reports));DELETE FROM public.implementation_verifications WHERE report_id IN(SELECT id FROM fixture_m05_reports);
 DELETE FROM public.report_reviews WHERE revision_id IN(SELECT rr.id FROM public.report_revisions rr WHERE rr.report_id IN(SELECT id FROM fixture_m05_reports));UPDATE public.reports SET current_revision_id=NULL WHERE id IN(SELECT id FROM fixture_m05_reports);
 DO $clean$ DECLARE n integer;BEGIN LOOP DELETE FROM public.report_revisions rr WHERE rr.report_id IN(SELECT id FROM fixture_m05_reports) AND NOT EXISTS(SELECT 1 FROM public.report_revisions child WHERE child.previous_id=rr.id);GET DIAGNOSTICS n=ROW_COUNT;EXIT WHEN n=0;END LOOP;END;$clean$;
 DELETE FROM public.reports WHERE id IN(SELECT id FROM fixture_m05_reports);DELETE FROM public.incident_priority_versions WHERE created_by=ANY(${arr});DELETE FROM private.audit_events WHERE entity_id IN(SELECT id FROM fixture_m05_ids);COMMIT;`)
}
