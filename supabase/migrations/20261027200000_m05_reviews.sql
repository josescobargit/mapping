-- M05: revisión documental por visita; la ejecución M04 sigue siendo la única fuente de hechos.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='60s';
GRANT mapeo_authz,mapeo_audit_writer TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE TABLE public.reports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),visit_id uuid NOT NULL UNIQUE REFERENCES public.visits(id) ON DELETE RESTRICT,state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','approved','observed')),current_revision_id uuid,version bigint NOT NULL DEFAULT 1 CHECK(version>0),created_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE TABLE public.report_revisions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE RESTRICT,revision_number integer NOT NULL CHECK(revision_number>0),previous_id uuid REFERENCES public.report_revisions(id) ON DELETE RESTRICT,author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,kind text NOT NULL CHECK(kind IN('original','clarification','correction_proposal')),statement text NOT NULL DEFAULT '' CHECK(length(statement)<=8000),reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 500),created_at timestamptz NOT NULL DEFAULT statement_timestamp(),submitted_at timestamptz,abandoned_at timestamptz,CHECK(NOT(submitted_at IS NOT NULL AND abandoned_at IS NOT NULL)),UNIQUE(report_id,revision_number));
ALTER TABLE public.reports ADD CONSTRAINT reports_current_fk FOREIGN KEY(current_revision_id) REFERENCES public.report_revisions(id) ON DELETE RESTRICT;
CREATE INDEX report_revisions_previous_idx ON public.report_revisions(previous_id);CREATE INDEX report_revisions_author_idx ON public.report_revisions(author_id);
CREATE TABLE public.report_reviews(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),revision_id uuid NOT NULL UNIQUE REFERENCES public.report_revisions(id) ON DELETE RESTRICT,reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,decision text NOT NULL CHECK(decision IN('approved','observed')),reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 500),reviewed_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE INDEX report_reviews_reviewer_idx ON public.report_reviews(reviewer_id);
CREATE TABLE public.implementation_verifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),activity_id uuid NOT NULL UNIQUE REFERENCES public.activity_executions(id) ON DELETE RESTRICT,report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE RESTRICT,revision_id uuid NOT NULL REFERENCES public.report_revisions(id) ON DELETE RESTRICT,state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','verified','observed')),version bigint NOT NULL DEFAULT 1);
CREATE INDEX impl_report_idx ON public.implementation_verifications(report_id);CREATE INDEX impl_revision_idx ON public.implementation_verifications(revision_id);
CREATE TABLE public.implementation_reviews(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),verification_id uuid NOT NULL REFERENCES public.implementation_verifications(id) ON DELETE RESTRICT,revision_id uuid NOT NULL REFERENCES public.report_revisions(id) ON DELETE RESTRICT,reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,decision text NOT NULL CHECK(decision IN('verified','observed')),reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 500),reviewed_at timestamptz NOT NULL DEFAULT statement_timestamp(),UNIQUE(verification_id,revision_id));
CREATE INDEX impl_reviews_revision_idx ON public.implementation_reviews(revision_id);CREATE INDEX impl_reviews_actor_idx ON public.implementation_reviews(reviewer_id);
CREATE TABLE public.incident_priority_versions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),code text NOT NULL CHECK(code IN('low','normal','high','critical')),label text NOT NULL CHECK(length(btrim(label)) BETWEEN 1 AND 80),due_hours integer NOT NULL CHECK(due_hours BETWEEN 1 AND 8760),created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,created_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE INDEX priority_code_time_idx ON public.incident_priority_versions(code,created_at DESC);
CREATE TABLE public.incident_cases(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),incident_id uuid NOT NULL UNIQUE REFERENCES public.execution_incidents(id) ON DELETE RESTRICT,classification text NOT NULL DEFAULT '' CHECK(length(classification)<=120),priority_id uuid REFERENCES public.incident_priority_versions(id) ON DELETE RESTRICT,owner_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,due_at timestamptz,state text NOT NULL DEFAULT 'open' CHECK(state IN('open','in_progress','resolved_pending_verification','closed')),version bigint NOT NULL DEFAULT 1,closed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,closed_at timestamptz,close_reason text,CHECK((state='closed')=(closed_by IS NOT NULL AND closed_at IS NOT NULL AND length(btrim(close_reason)) BETWEEN 1 AND 500)));
CREATE INDEX case_priority_idx ON public.incident_cases(priority_id);CREATE INDEX case_owner_due_idx ON public.incident_cases(owner_id,due_at);CREATE INDEX case_closed_by_idx ON public.incident_cases(closed_by);
CREATE TABLE public.corrective_actions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),case_id uuid NOT NULL REFERENCES public.incident_cases(id) ON DELETE RESTRICT,assignee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,instructions text NOT NULL CHECK(length(btrim(instructions)) BETWEEN 1 AND 2000),due_at timestamptz NOT NULL,state text NOT NULL DEFAULT 'assigned' CHECK(state IN('assigned','in_progress','resolved_pending','observed','closed','cancelled')),current_submission_id uuid,version bigint NOT NULL DEFAULT 1,created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,created_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE INDEX actions_case_idx ON public.corrective_actions(case_id);CREATE INDEX actions_assignee_due_idx ON public.corrective_actions(assignee_id,due_at);CREATE INDEX actions_creator_idx ON public.corrective_actions(created_by);
CREATE TABLE public.action_submissions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),action_id uuid NOT NULL REFERENCES public.corrective_actions(id) ON DELETE RESTRICT,previous_id uuid REFERENCES public.action_submissions(id) ON DELETE RESTRICT,author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,statement text NOT NULL CHECK(length(btrim(statement)) BETWEEN 1 AND 8000),reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 500),created_at timestamptz NOT NULL DEFAULT statement_timestamp(),submitted_at timestamptz,abandoned_at timestamptz,CHECK(NOT(submitted_at IS NOT NULL AND abandoned_at IS NOT NULL)));
ALTER TABLE public.corrective_actions ADD CONSTRAINT action_current_submission_fk FOREIGN KEY(current_submission_id) REFERENCES public.action_submissions(id) ON DELETE RESTRICT;
CREATE INDEX action_submission_previous_idx ON public.action_submissions(previous_id);CREATE INDEX action_submission_author_idx ON public.action_submissions(author_id);CREATE INDEX action_submission_parent_idx ON public.action_submissions(action_id);
CREATE TABLE public.action_reviews(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),submission_id uuid NOT NULL UNIQUE REFERENCES public.action_submissions(id) ON DELETE RESTRICT,reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,decision text NOT NULL CHECK(decision IN('closed','observed')),reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 500),reviewed_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE INDEX action_review_actor_idx ON public.action_reviews(reviewer_id);
CREATE TABLE private.review_operations(actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,operation_key uuid NOT NULL,payload_hash text NOT NULL,result jsonb NOT NULL,PRIMARY KEY(actor_id,operation_key));
ALTER TABLE public.evidence ALTER COLUMN activity_id DROP NOT NULL;
ALTER TABLE public.evidence ADD COLUMN report_revision_id uuid REFERENCES public.report_revisions(id) ON DELETE RESTRICT,ADD COLUMN action_submission_id uuid REFERENCES public.action_submissions(id) ON DELETE RESTRICT;
ALTER TABLE public.evidence ADD CONSTRAINT evidence_exact_parent CHECK(num_nonnulls(activity_id,report_revision_id,action_submission_id)=1);
CREATE INDEX evidence_revision_idx ON public.evidence(report_revision_id);CREATE INDEX evidence_action_submission_idx ON public.evidence(action_submission_id);
CREATE ROLE mapeo_reviewer NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT mapeo_reviewer TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT USAGE ON SCHEMA public,private TO mapeo_reviewer;
GRANT EXECUTE ON FUNCTION private.active_actor(),private.actor_uid(),private.jwt_claims(),private.m02_role(),private.global_admin(),private.zone_allowed(uuid),private.m02_admin_zone(uuid),private.m03_team(uuid,uuid,uuid),private.m04_read(uuid),private.m04_lock(text) TO mapeo_reviewer;
DO $ddl$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['public.profiles','public.visits','public.stores','public.zones','public.cities','public.activity_executions','public.form_templates','public.form_versions','public.assignment_items','public.activity_quantities','public.evidence','public.execution_incidents','public.gps_events','public.gps_exceptions','private.user_access','private.user_zones','private.supervisor_workers','private.audit_events'] LOOP
 EXECUTE format('GRANT SELECT ON %s TO mapeo_reviewer',t);EXECUTE format('CREATE POLICY m05_review_read ON %s FOR SELECT TO mapeo_reviewer USING(true)',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['public.reports','public.report_revisions','public.report_reviews','public.implementation_verifications','public.implementation_reviews','public.incident_priority_versions','public.incident_cases','public.corrective_actions','public.action_submissions','public.action_reviews','private.review_operations'] LOOP
 EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON %s FROM PUBLIC,anon,authenticated,service_role',t);EXECUTE format('GRANT SELECT,INSERT,UPDATE ON %s TO mapeo_reviewer',t);EXECUTE format('GRANT SELECT ON %s TO mapeo_authz',t);EXECUTE format('CREATE POLICY m05_writer ON %s TO mapeo_reviewer USING(true) WITH CHECK(true)',t);EXECUTE format('CREATE POLICY m05_authz ON %s FOR SELECT TO mapeo_authz USING(true)',t);
 IF t<>'private.review_operations' THEN EXECUTE format('GRANT SELECT ON %s TO authenticated',t);EXECUTE format('CREATE TRIGGER m05_audit AFTER INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit()',t);END IF;
 END LOOP;
END;$ddl$;
GRANT INSERT,UPDATE ON public.evidence TO mapeo_reviewer;
CREATE POLICY m05_evidence_write ON public.evidence TO mapeo_reviewer USING(report_revision_id IS NOT NULL OR action_submission_id IS NOT NULL) WITH CHECK(report_revision_id IS NOT NULL OR action_submission_id IS NOT NULL);

ALTER TABLE private.audit_events DROP CONSTRAINT audit_events_entity_name_check;
ALTER TABLE private.audit_events ADD CONSTRAINT audit_events_entity_name_check CHECK(entity_name IN('profiles','roles','user_access','cities','zones','user_zones','supervisor_workers','chains','stores','supervisor_stores','store_access_grants','store_requests','route_templates','route_template_stops','route_runs','assignments','assignment_items','form_templates','form_versions','visits','activity_executions','activity_quantities','gps_events','gps_exceptions','execution_incidents','evidence','reports','report_revisions','report_reviews','implementation_verifications','implementation_reviews','incident_priority_versions','incident_cases','corrective_actions','action_submissions','action_reviews'));
CREATE FUNCTION private.m05_report_read(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT EXISTS(SELECT 1 FROM public.reports r WHERE r.id=target AND private.m04_read(r.visit_id));$f$;
CREATE FUNCTION private.m05_report_decide(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT private.active_actor() AND private.m02_role()='supervisor' AND EXISTS(SELECT 1 FROM public.reports r JOIN public.visits v ON v.id=r.visit_id WHERE r.id=target AND v.worker_id<>private.actor_uid() AND private.m04_read(v.id) AND private.m03_team(private.actor_uid(),v.worker_id,v.store_id));$f$;
CREATE FUNCTION private.m05_can_respond(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT private.active_actor() AND private.m02_role()='field' AND EXISTS(SELECT 1 FROM public.reports r JOIN public.visits v ON v.id=r.visit_id WHERE r.id=target AND v.worker_id=private.actor_uid() AND private.m04_read(v.id) AND(r.state='observed' OR EXISTS(SELECT 1 FROM public.implementation_verifications iv WHERE iv.report_id=r.id AND iv.revision_id=r.current_revision_id AND iv.state='observed')));$f$;
CREATE FUNCTION private.m05_revision_read(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT EXISTS(SELECT 1 FROM public.report_revisions rr WHERE rr.id=target AND private.m05_report_read(rr.report_id) AND(rr.submitted_at IS NOT NULL OR rr.author_id=private.actor_uid()));$f$;
CREATE FUNCTION private.m05_revision_write(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT EXISTS(SELECT 1 FROM public.report_revisions rr JOIN public.reports r ON r.id=rr.report_id WHERE rr.id=target AND private.m05_can_respond(r.id) AND rr.author_id=private.actor_uid() AND rr.submitted_at IS NULL AND rr.abandoned_at IS NULL AND rr.previous_id=r.current_revision_id);$f$;
CREATE FUNCTION private.m05_case_read(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT EXISTS(SELECT 1 FROM public.incident_cases c JOIN public.execution_incidents i ON i.id=c.incident_id WHERE c.id=target AND private.m04_read(i.visit_id));$f$;
CREATE FUNCTION private.m05_case_manage(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT private.m02_role() IN('admin','supervisor') AND private.m05_case_read(target);$f$;
CREATE FUNCTION private.m05_action_read(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT private.active_actor() AND EXISTS(SELECT 1 FROM public.corrective_actions a JOIN public.incident_cases c ON c.id=a.case_id JOIN public.execution_incidents i ON i.id=c.incident_id JOIN public.visits v ON v.id=i.visit_id WHERE a.id=target AND(private.m05_case_manage(a.case_id) OR(a.assignee_id=private.actor_uid() AND private.zone_allowed(v.zone_id))));$f$;
CREATE FUNCTION private.m05_action_work(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT private.m05_action_read(target) AND EXISTS(SELECT 1 FROM public.corrective_actions a JOIN public.incident_cases c ON c.id=a.case_id WHERE a.id=target AND a.assignee_id=private.actor_uid() AND a.state IN('assigned','in_progress','observed') AND c.state<>'closed');$f$;
CREATE FUNCTION private.m05_submission_read(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT EXISTS(SELECT 1 FROM public.action_submissions s WHERE s.id=target AND private.m05_action_read(s.action_id) AND(s.submitted_at IS NOT NULL OR s.author_id=private.actor_uid()));$f$;
CREATE FUNCTION private.m05_submission_write(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$ SELECT EXISTS(SELECT 1 FROM public.action_submissions s JOIN public.corrective_actions a ON a.id=s.action_id WHERE s.id=target AND private.m05_action_work(a.id) AND s.author_id=private.actor_uid() AND s.submitted_at IS NULL AND s.abandoned_at IS NULL AND s.previous_id IS NOT DISTINCT FROM a.current_submission_id);$f$;
CREATE FUNCTION private.m05_storage(path text,mode text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM public.evidence e WHERE e.object_path=path AND CASE WHEN mode='read' THEN (e.state='ready' AND(private.m05_revision_read(e.report_revision_id) OR private.m05_submission_read(e.action_submission_id))) OR(e.state='pending' AND e.uploaded_by=private.actor_uid() AND(private.m05_revision_write(e.report_revision_id) OR private.m05_submission_write(e.action_submission_id))) ELSE e.uploaded_by=private.actor_uid() AND e.state=ANY(CASE WHEN mode='delete' THEN ARRAY['pending','failed'] ELSE ARRAY['pending'] END) AND(private.m05_revision_write(e.report_revision_id) OR private.m05_submission_write(e.action_submission_id)) END);
$f$;
GRANT CREATE ON SCHEMA private TO mapeo_authz;
DO $own$ DECLARE f record;BEGIN FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p WHERE p.pronamespace='private'::regnamespace AND p.proname IN('m05_report_read','m05_report_decide','m05_can_respond','m05_revision_read','m05_revision_write','m05_case_read','m05_case_manage','m05_action_read','m05_action_work','m05_submission_read','m05_submission_write','m05_storage') LOOP
 EXECUTE format('ALTER FUNCTION %s OWNER TO mapeo_authz',f.signature);EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated,mapeo_reviewer,supabase_storage_admin',f.signature);
 END LOOP;END;$own$;
REVOKE CREATE ON SCHEMA private FROM mapeo_authz;
CREATE POLICY report_read ON public.reports FOR SELECT TO authenticated USING(private.m05_report_read(id));
CREATE POLICY revision_read ON public.report_revisions FOR SELECT TO authenticated USING(private.m05_revision_read(id));
CREATE POLICY review_read ON public.report_reviews FOR SELECT TO authenticated USING(private.m05_revision_read(revision_id));
CREATE POLICY implementation_read ON public.implementation_verifications FOR SELECT TO authenticated USING(private.m05_report_read(report_id));
CREATE POLICY implementation_review_read ON public.implementation_reviews FOR SELECT TO authenticated USING(private.m05_revision_read(revision_id));
CREATE POLICY priority_read ON public.incident_priority_versions FOR SELECT TO authenticated USING(private.active_actor());
CREATE POLICY case_read ON public.incident_cases FOR SELECT TO authenticated USING(private.m05_case_read(id));
CREATE POLICY action_read ON public.corrective_actions FOR SELECT TO authenticated USING(private.m05_action_read(id));
CREATE POLICY submission_read ON public.action_submissions FOR SELECT TO authenticated USING(private.m05_submission_read(id));
CREATE POLICY action_review_read ON public.action_reviews FOR SELECT TO authenticated USING(private.m05_submission_read(submission_id));
CREATE POLICY evidence_supplement_read ON public.evidence FOR SELECT TO authenticated USING(private.m05_revision_read(report_revision_id) OR private.m05_submission_read(action_submission_id));
CREATE FUNCTION private.m05_lock(reason text) RETURNS void LANGUAGE plpgsql SET search_path='' AS $f$ BEGIN PERFORM private.m04_lock(reason);PERFORM pg_advisory_xact_lock(741923,5);IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión revocada';END IF;END;$f$;
CREATE FUNCTION private.m05_replay(key uuid,payload jsonb) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE op private.review_operations;h text;BEGIN IF key IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Clave de operación requerida';END IF;h:=encode(sha256(convert_to(payload::text,'UTF8')),'hex');SELECT x.* INTO op FROM private.review_operations x WHERE x.actor_id=private.actor_uid() AND x.operation_key=key;IF FOUND THEN IF op.payload_hash<>h THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Operación reutilizada con otro contenido';END IF;RETURN op.result;END IF;RETURN NULL;END;$f$;
CREATE FUNCTION private.m05_remember(key uuid,payload jsonb,result jsonb) RETURNS void LANGUAGE sql SET search_path='' AS $f$ INSERT INTO private.review_operations VALUES(private.actor_uid(),key,encode(sha256(convert_to(payload::text,'UTF8')),'hex'),result);$f$;
CREATE FUNCTION private.m05_create_report(visit uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE vr public.visits;rid uuid;rev uuid;BEGIN
 PERFORM pg_advisory_xact_lock(741923,5);SELECT v.* INTO vr FROM public.visits v WHERE v.id=visit AND v.state='finished';IF NOT FOUND THEN RETURN;END IF;
 INSERT INTO public.reports(visit_id) VALUES(visit) ON CONFLICT(visit_id) DO NOTHING RETURNING reports.id INTO rid;IF rid IS NULL THEN RETURN;END IF;
 INSERT INTO public.report_revisions(report_id,revision_number,author_id,kind,reason,submitted_at) VALUES(rid,1,vr.worker_id,'original','Reporte automático de visita finalizada',statement_timestamp()) RETURNING report_revisions.id INTO rev;
 UPDATE public.reports SET current_revision_id=rev WHERE reports.id=rid;
 INSERT INTO public.implementation_verifications(activity_id,report_id,revision_id) SELECT a.id,rid,rev FROM public.activity_executions a JOIN public.form_versions fv ON fv.id=a.form_version_id JOIN public.form_templates ft ON ft.id=fv.template_id WHERE a.visit_id=visit AND ft.activity_type='implementation';
END;$f$;
CREATE FUNCTION private.m05_create_case(incident uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$ BEGIN PERFORM pg_advisory_xact_lock(741923,5);INSERT INTO public.incident_cases(incident_id) VALUES(incident) ON CONFLICT(incident_id) DO NOTHING;END;$f$;
CREATE FUNCTION private.m05_auto_report() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$ BEGIN IF NEW.state='finished' THEN PERFORM private.m05_create_report(NEW.id);END IF;RETURN NULL;END;$f$;
CREATE FUNCTION private.m05_auto_case() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$ BEGIN PERFORM private.m05_create_case(NEW.id);RETURN NULL;END;$f$;
CREATE FUNCTION private.m05_immutable_submission() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF (to_jsonb(NEW)-ARRAY['submitted_at','abandoned_at']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['submitted_at','abandoned_at']) OR OLD.submitted_at IS NOT NULL OR OLD.abandoned_at IS NOT NULL OR(NEW.submitted_at IS NULL AND NEW.abandoned_at IS NULL) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Contenido inmutable: prepara otro anexo, sin reemplazar el original';END IF;RETURN NEW;
END;$f$;
CREATE TRIGGER immutable_report_revision BEFORE UPDATE ON public.report_revisions FOR EACH ROW EXECUTE FUNCTION private.m05_immutable_submission();
CREATE TRIGGER immutable_action_submission BEFORE UPDATE ON public.action_submissions FOR EACH ROW EXECUTE FUNCTION private.m05_immutable_submission();
CREATE FUNCTION private.m05_immutable_decision() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$ BEGIN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Decisión/versionado inmutable';END;$f$;
CREATE TRIGGER immutable_report_review BEFORE UPDATE ON public.report_reviews FOR EACH ROW EXECUTE FUNCTION private.m05_immutable_decision();
CREATE TRIGGER immutable_implementation_review BEFORE UPDATE ON public.implementation_reviews FOR EACH ROW EXECUTE FUNCTION private.m05_immutable_decision();
CREATE TRIGGER immutable_action_review BEFORE UPDATE ON public.action_reviews FOR EACH ROW EXECUTE FUNCTION private.m05_immutable_decision();
CREATE TRIGGER immutable_priority BEFORE UPDATE ON public.incident_priority_versions FOR EACH ROW EXECUTE FUNCTION private.m05_immutable_decision();
CREATE FUNCTION private.m05_eligible(target uuid,visit uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM private.user_access ua JOIN public.visits v ON v.id=visit WHERE ua.user_id=target AND ua.active AND ua.role_code IN('admin','supervisor','field') AND((ua.role_code='admin' AND ua.scope_mode='global') OR EXISTS(SELECT 1 FROM private.user_zones uz WHERE uz.user_id=target AND uz.zone_id=v.zone_id)) AND(private.m02_role()='admin' OR target=private.actor_uid() OR private.m03_team(private.actor_uid(),target,v.store_id)));
$f$;
CREATE FUNCTION public.m05_review(report uuid,expected_revision uuid,decision text,reason text,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE rr public.reports;revision public.report_revisions;p jsonb;BEGIN
 PERFORM private.m05_lock(reason);IF NOT private.m05_report_decide(report) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Revisión reservada al supervisor autorizado, distinto del autor';END IF;
 SELECT r.* INTO rr FROM public.reports r WHERE r.id=report FOR UPDATE;SELECT x.* INTO revision FROM public.report_revisions x WHERE x.id=expected_revision;
 IF revision.author_id=private.actor_uid() OR revision.report_id IS DISTINCT FROM report THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='No puedes aprobar tu presentación o una versión ajena';END IF;
 p:=jsonb_build_array('review',report,expected_revision,decision,reason);IF private.m05_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF decision IS NULL OR decision NOT IN('approved','observed') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Decisión inválida';END IF;
 IF rr.state<>'pending' OR rr.current_revision_id IS DISTINCT FROM expected_revision OR revision.submitted_at IS NULL THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La presentación ya cambió o fue revisada';END IF;
 INSERT INTO public.report_reviews(revision_id,reviewer_id,decision,reason) VALUES(expected_revision,private.actor_uid(),decision,reason);UPDATE public.reports SET state=decision,version=version+1 WHERE reports.id=report;PERFORM private.m05_remember(operation_key,p,'[true]');
END;$f$;
CREATE FUNCTION public.m05_prepare_response(report uuid,expected_revision uuid,kind text,statement text,reason text,operation_key uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE r public.reports;result uuid;p jsonb;replay jsonb;n integer;BEGIN
 PERFORM private.m05_lock(reason);IF NOT private.m05_can_respond(report) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sólo el autor puede responder a observaciones vigentes';END IF;
 SELECT x.* INTO r FROM public.reports x WHERE x.id=report FOR UPDATE;
 IF r.current_revision_id IS DISTINCT FROM expected_revision THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La observación cambió';END IF;
 IF kind IS NULL OR kind NOT IN('clarification','correction_proposal') OR length(btrim(coalesce(statement,''))) NOT BETWEEN 1 AND 8000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Aclaración o propuesta documental requerida';END IF;
 p:=jsonb_build_array('response',report,expected_revision,kind,statement,reason);replay:=private.m05_replay(operation_key,p);IF replay IS NOT NULL THEN RETURN(replay->>0)::uuid;END IF;
 SELECT coalesce(max(x.revision_number),0)+1 INTO n FROM public.report_revisions x WHERE x.report_id=report;
 INSERT INTO public.report_revisions(report_id,revision_number,previous_id,author_id,kind,statement,reason) VALUES(report,n,expected_revision,private.actor_uid(),kind,btrim(statement),reason) RETURNING report_revisions.id INTO result;PERFORM private.m05_remember(operation_key,p,jsonb_build_array(result));RETURN result;
END;$f$;
CREATE FUNCTION public.m05_submit_response(revision uuid,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE s public.report_revisions;p jsonb;BEGIN
 PERFORM private.m05_lock('Presentar anexo documental');SELECT x.* INTO s FROM public.report_revisions x WHERE x.id=revision;
 IF NOT private.m05_report_read(s.report_id) OR s.author_id<>private.actor_uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Anexo ajeno';END IF;
 p:=jsonb_build_array('submit_response',revision);IF private.m05_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF NOT private.m05_revision_write(revision) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Anexo ya presentado o contexto de observación cambió';END IF;
 IF EXISTS(SELECT 1 FROM public.evidence e WHERE e.report_revision_id=revision AND e.state='pending') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Completa o descarta las cargas pendientes';END IF;
 UPDATE public.report_revisions SET submitted_at=statement_timestamp() WHERE report_revisions.id=revision;
 UPDATE public.reports SET current_revision_id=revision,state='pending',version=version+1 WHERE reports.id=s.report_id;
 UPDATE public.implementation_verifications SET revision_id=revision,state='pending',version=version+1 WHERE report_id=s.report_id;
 PERFORM private.m05_remember(operation_key,p,'[true]');
END;$f$;
CREATE FUNCTION public.m05_verify_implementation(verification uuid,expected_revision uuid,decision text,reason text,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE iv public.implementation_verifications;rr public.report_revisions;p jsonb;BEGIN
 PERFORM private.m05_lock(reason);SELECT x.* INTO iv FROM public.implementation_verifications x WHERE x.id=verification FOR UPDATE;SELECT x.* INTO rr FROM public.report_revisions x WHERE x.id=expected_revision;
 IF iv.id IS NULL OR NOT private.m05_report_decide(iv.report_id) OR rr.author_id=private.actor_uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Verificación no autorizada o propia';END IF;
 p:=jsonb_build_array('implementation',verification,expected_revision,decision,reason);IF private.m05_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF decision IS NULL OR decision NOT IN('verified','observed') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Decisión de implementación inválida';END IF;
 IF iv.state<>'pending' OR iv.revision_id IS DISTINCT FROM expected_revision OR rr.report_id IS DISTINCT FROM iv.report_id OR rr.submitted_at IS NULL THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Verificación ya resuelta o revisión distinta';END IF;
 INSERT INTO public.implementation_reviews(verification_id,revision_id,reviewer_id,decision,reason) VALUES(verification,expected_revision,private.actor_uid(),decision,reason);UPDATE public.implementation_verifications SET state=decision,version=version+1 WHERE implementation_verifications.id=verification;PERFORM private.m05_remember(operation_key,p,'[true]');
END;$f$;
CREATE FUNCTION public.m05_priority(code text,label text,due_hours integer,reason text,operation_key uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE result uuid;p jsonb;r jsonb;BEGIN PERFORM private.m05_lock(reason);IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sólo global configura plazos';END IF;p:=jsonb_build_array('priority',code,label,due_hours,reason);r:=private.m05_replay(operation_key,p);IF r IS NOT NULL THEN RETURN(r->>0)::uuid;END IF;INSERT INTO public.incident_priority_versions(code,label,due_hours,created_by) VALUES(code,label,due_hours,private.actor_uid()) RETURNING incident_priority_versions.id INTO result;PERFORM private.m05_remember(operation_key,p,jsonb_build_array(result));RETURN result;END;$f$;
CREATE FUNCTION public.m05_triage(case_id uuid,expected_version bigint,classification text,priority uuid,owner uuid,reason text,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE c public.incident_cases;policy public.incident_priority_versions;visit uuid;p jsonb;BEGIN
 PERFORM private.m05_lock(reason);IF NOT private.m05_case_manage(case_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Incidencia fuera de ámbito';END IF;SELECT x.* INTO c FROM public.incident_cases x WHERE x.id=case_id FOR UPDATE;SELECT i.visit_id INTO visit FROM public.execution_incidents i WHERE i.id=c.incident_id;SELECT x.* INTO policy FROM public.incident_priority_versions x WHERE x.id=priority;
 p:=jsonb_build_array('triage',case_id,expected_version,classification,priority,owner,reason);IF private.m05_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF c.state='closed' OR c.version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La incidencia cambió o ya cerró';END IF;
 IF length(btrim(coalesce(classification,''))) NOT BETWEEN 1 AND 120 OR policy.id IS NULL OR NOT private.m05_eligible(owner,visit) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Clasificación, prioridad y responsable autorizado requeridos';END IF;
 UPDATE public.incident_cases SET classification=btrim(m05_triage.classification),priority_id=priority,owner_id=owner,due_at=CASE WHEN c.priority_id IS DISTINCT FROM priority THEN statement_timestamp()+make_interval(hours=>policy.due_hours) ELSE c.due_at END,version=version+1 WHERE incident_cases.id=case_id;PERFORM private.m05_remember(operation_key,p,'[true]');
END;$f$;
CREATE FUNCTION private.m05_sync_case(target uuid) RETURNS void LANGUAGE sql SET search_path='' AS $f$
 UPDATE public.incident_cases c SET state=CASE WHEN EXISTS(SELECT 1 FROM public.corrective_actions a WHERE a.case_id=c.id AND a.state='resolved_pending') THEN 'resolved_pending_verification' WHEN EXISTS(SELECT 1 FROM public.corrective_actions a WHERE a.case_id=c.id) THEN 'in_progress' ELSE 'open' END,version=version+1 WHERE c.id=target AND c.state<>'closed';
$f$;
CREATE FUNCTION public.m05_save_action(target uuid,case_id uuid,assignee uuid,instructions text,expected_version bigint,reason text,operation_key uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE c public.incident_cases;a public.corrective_actions;visit uuid;result uuid;p jsonb;r jsonb;BEGIN
 PERFORM private.m05_lock(reason);IF NOT private.m05_case_manage(case_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acción fuera de ámbito';END IF;SELECT x.* INTO c FROM public.incident_cases x WHERE x.id=case_id FOR UPDATE;SELECT i.visit_id INTO visit FROM public.execution_incidents i WHERE i.id=c.incident_id;
 p:=jsonb_build_array('action',target,case_id,assignee,instructions,expected_version,reason);r:=private.m05_replay(operation_key,p);IF r IS NOT NULL THEN RETURN(r->>0)::uuid;END IF;
 IF c.state='closed' OR c.due_at IS NULL OR NOT private.m05_eligible(assignee,visit) OR length(btrim(coalesce(instructions,''))) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Clasifica la incidencia y selecciona responsable/instrucciones válidos';END IF;
 IF target IS NULL THEN INSERT INTO public.corrective_actions(case_id,assignee_id,instructions,due_at,created_by) VALUES(case_id,assignee,btrim(instructions),c.due_at,private.actor_uid()) RETURNING corrective_actions.id INTO result;
 ELSE SELECT x.* INTO a FROM public.corrective_actions x WHERE x.id=target FOR UPDATE;IF a.case_id IS DISTINCT FROM case_id OR a.state NOT IN('assigned','in_progress','observed') OR a.version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Acción cambió, fue presentada o ya se cerró';END IF;UPDATE public.corrective_actions SET assignee_id=assignee,instructions=btrim(m05_save_action.instructions),version=version+1 WHERE corrective_actions.id=target;result:=target;END IF;
 PERFORM private.m05_sync_case(case_id);PERFORM private.m05_remember(operation_key,p,jsonb_build_array(result));RETURN result;
END;$f$;
CREATE FUNCTION public.m05_action_response(action uuid,statement text,reason text,operation_key uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a public.corrective_actions;result uuid;p jsonb;r jsonb;BEGIN
 PERFORM private.m05_lock(reason);IF NOT private.m05_action_work(action) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acción ajena o no editable';END IF;SELECT x.* INTO a FROM public.corrective_actions x WHERE x.id=action FOR UPDATE;p:=jsonb_build_array('action_response',action,statement,reason);r:=private.m05_replay(operation_key,p);IF r IS NOT NULL THEN RETURN(r->>0)::uuid;END IF;
 INSERT INTO public.action_submissions(action_id,previous_id,author_id,statement,reason) VALUES(action,a.current_submission_id,private.actor_uid(),btrim(statement),reason) RETURNING action_submissions.id INTO result;UPDATE public.corrective_actions SET state='in_progress',version=version+1 WHERE corrective_actions.id=action;PERFORM private.m05_sync_case(a.case_id);PERFORM private.m05_remember(operation_key,p,jsonb_build_array(result));RETURN result;
END;$f$;
CREATE FUNCTION public.m05_submit_action(submission uuid,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE s public.action_submissions;p jsonb;BEGIN
 PERFORM private.m05_lock('Presentar resolución de acción');SELECT x.* INTO s FROM public.action_submissions x WHERE x.id=submission;
 IF NOT private.m05_action_read(s.action_id) OR s.author_id<>private.actor_uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Resolución ajena';END IF;p:=jsonb_build_array('submit_action',submission);IF private.m05_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF NOT private.m05_submission_write(submission) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Acción o presentación cambió';END IF;
 IF EXISTS(SELECT 1 FROM public.evidence e WHERE e.action_submission_id=submission AND e.state='pending') OR NOT EXISTS(SELECT 1 FROM public.evidence e WHERE e.action_submission_id=submission AND e.state='ready') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Carga evidencia de resolución y resuelve reservas pendientes';END IF;
 UPDATE public.action_submissions SET submitted_at=statement_timestamp() WHERE action_submissions.id=submission;UPDATE public.corrective_actions SET state='resolved_pending',current_submission_id=submission,version=version+1 WHERE corrective_actions.id=s.action_id;PERFORM private.m05_sync_case((SELECT a.case_id FROM public.corrective_actions a WHERE a.id=s.action_id));PERFORM private.m05_remember(operation_key,p,'[true]');
END;$f$;
CREATE FUNCTION public.m05_decide_action(action uuid,expected_version bigint,decision text,reason text,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a public.corrective_actions;s public.action_submissions;p jsonb;BEGIN
 PERFORM private.m05_lock(reason);SELECT x.* INTO a FROM public.corrective_actions x WHERE x.id=action FOR UPDATE;IF NOT private.m05_case_manage(a.case_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acción fuera de ámbito';END IF;
 p:=jsonb_build_array('decide_action',action,expected_version,decision,reason);IF private.m05_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF a.version IS DISTINCT FROM expected_version OR a.state IN('closed','cancelled') THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La acción cambió';END IF;
 IF decision='cancelled' THEN UPDATE public.corrective_actions SET state='cancelled',version=version+1 WHERE corrective_actions.id=action;
 ELSIF decision IN('closed','observed') THEN
 SELECT x.* INTO s FROM public.action_submissions x WHERE x.id=a.current_submission_id;
 IF a.state<>'resolved_pending' OR s.submitted_at IS NULL OR s.author_id=private.actor_uid() OR a.assignee_id=private.actor_uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='No puedes verificar tu propia corrección ni una acción sin resolución presentada';END IF;
 INSERT INTO public.action_reviews(submission_id,reviewer_id,decision,reason) VALUES(s.id,private.actor_uid(),decision,reason);UPDATE public.corrective_actions SET state=decision,version=version+1 WHERE corrective_actions.id=action;
 ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Decisión de acción inválida';END IF;
 PERFORM private.m05_sync_case(a.case_id);PERFORM private.m05_remember(operation_key,p,'[true]');
END;$f$;
CREATE FUNCTION public.m05_close_case(case_id uuid,expected_version bigint,reason text,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE c public.incident_cases;p jsonb;BEGIN
 PERFORM private.m05_lock(reason);IF NOT private.m05_case_manage(case_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Incidencia fuera de ámbito';END IF;SELECT x.* INTO c FROM public.incident_cases x WHERE x.id=case_id FOR UPDATE;p:=jsonb_build_array('close_case',case_id,expected_version,reason);IF private.m05_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF c.state='closed' OR c.version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La incidencia cambió';END IF;
 IF NOT EXISTS(SELECT 1 FROM public.corrective_actions a WHERE a.case_id=m05_close_case.case_id AND a.state='closed') OR EXISTS(SELECT 1 FROM public.corrective_actions a WHERE a.case_id=m05_close_case.case_id AND a.state NOT IN('closed','cancelled')) OR EXISTS(SELECT 1 FROM public.action_submissions s JOIN public.corrective_actions a ON a.id=s.action_id WHERE a.case_id=m05_close_case.case_id AND s.submitted_at IS NOT NULL AND s.author_id=private.actor_uid()) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Verifica todas las acciones; el cierre no puede validar una corrección propia';END IF;
 UPDATE public.incident_cases SET state='closed',closed_by=private.actor_uid(),closed_at=statement_timestamp(),close_reason=reason,version=version+1 WHERE incident_cases.id=case_id;PERFORM private.m05_remember(operation_key,p,'[true]');
END;$f$;
CREATE FUNCTION public.m05_abandon(kind text,target uuid,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE p jsonb;BEGIN
 PERFORM private.m05_lock('Abandonar anexo no presentado');p:=jsonb_build_array('abandon',kind,target);IF private.m05_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF kind='report' AND EXISTS(SELECT 1 FROM public.report_revisions x WHERE x.id=target AND x.author_id=private.actor_uid() AND x.submitted_at IS NULL AND x.abandoned_at IS NULL AND private.m05_revision_read(x.id)) THEN UPDATE public.report_revisions SET abandoned_at=statement_timestamp() WHERE report_revisions.id=target;
 ELSIF kind='action' AND EXISTS(SELECT 1 FROM public.action_submissions x WHERE x.id=target AND x.author_id=private.actor_uid() AND x.submitted_at IS NULL AND x.abandoned_at IS NULL AND private.m05_submission_read(x.id)) THEN UPDATE public.action_submissions SET abandoned_at=statement_timestamp() WHERE action_submissions.id=target;
 ELSE RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Anexo ajeno o ya presentado';END IF;PERFORM private.m05_remember(operation_key,p,'[true]');
END;$f$;
CREATE FUNCTION public.m05_prepare_attachment(parent_kind text,parent uuid,mime text,bytes bigint,operation_key uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE eid uuid;path text;p jsonb;r jsonb;BEGIN
 PERFORM private.m05_lock('Reservar documento complementario');
 IF NOT (CASE WHEN parent_kind='report' THEN private.m05_revision_write(parent) WHEN parent_kind='action' THEN private.m05_submission_write(parent) ELSE false END) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Presentación ajena, enviada o sin autorización';END IF;
 IF mime IS NULL OR mime NOT IN('image/jpeg','image/png','image/webp') OR bytes IS NULL OR bytes NOT BETWEEN 1 AND 10485760 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Imagen JPEG/PNG/WebP requerida, máximo 10 MiB';END IF;
 p:=jsonb_build_array('attachment',parent_kind,parent,mime,bytes);r:=private.m05_replay(operation_key,p);IF r IS NOT NULL THEN RETURN r;END IF;
 IF(SELECT count(*) FROM public.evidence e WHERE(e.report_revision_id=parent OR e.action_submission_id=parent) AND e.state<>'failed')>=12 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Máximo 12 anexos por presentación';END IF;
 eid:=gen_random_uuid();path:='m05/'||parent_kind||'/'||parent::text||'/'||eid::text;
 INSERT INTO public.evidence(id,report_revision_id,action_submission_id,uploaded_by,kind,object_path,mime_type,byte_size) VALUES(eid,CASE WHEN parent_kind='report' THEN parent END,CASE WHEN parent_kind='action' THEN parent END,private.actor_uid(),'other',path,mime,bytes);
 r:=jsonb_build_object('id',eid,'path',path);PERFORM private.m05_remember(operation_key,p,r);RETURN r;
END;$f$;
CREATE FUNCTION public.m05_finish_attachment(target uuid,complete boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE e public.evidence;meta jsonb;BEGIN
 PERFORM private.m05_lock('Confirmar o descartar documento complementario');SELECT x.* INTO e FROM public.evidence x WHERE x.id=target FOR UPDATE;
 IF e.id IS NULL OR e.uploaded_by<>private.actor_uid() OR NOT(private.m05_revision_write(e.report_revision_id) OR private.m05_submission_write(e.action_submission_id)) OR complete IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Anexo no editable';END IF;
 SELECT o.metadata INTO meta FROM storage.objects o WHERE o.bucket_id='mapeo-evidence' AND o.name=e.object_path;
 IF complete THEN
 IF e.state='failed' OR meta IS NULL OR meta->>'mimetype' IS DISTINCT FROM e.mime_type OR(meta->>'size')::bigint IS DISTINCT FROM e.byte_size THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Carga ausente o diferente de la reserva';END IF;IF e.state='ready' THEN RETURN;END IF;UPDATE public.evidence SET state='ready',uploaded_at=statement_timestamp() WHERE evidence.id=target;
 ELSE IF e.state='ready' OR meta IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Conserva archivos listos; elimina primero el objeto incompleto';END IF;UPDATE public.evidence SET state='failed' WHERE evidence.id=target AND state='pending';END IF;
END;$f$;
-- Propietario técnico sin privilegios de edición sobre los hechos M04.
GRANT CREATE ON SCHEMA public,private TO mapeo_reviewer;
DO $acl$ DECLARE f record;BEGIN
 FOR f IN SELECT p.oid::regprocedure signature,n.nspname,p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE(n.nspname='public' AND p.proname LIKE 'm05_%') OR(n.nspname='private' AND p.proname IN('m05_lock','m05_replay','m05_remember','m05_create_report','m05_create_case','m05_auto_report','m05_auto_case','m05_immutable_submission','m05_immutable_decision','m05_eligible','m05_sync_case')) LOOP
 EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);IF f.nspname='public' OR f.proname IN('m05_create_report','m05_create_case','m05_auto_report','m05_auto_case') THEN EXECUTE format('ALTER FUNCTION %s OWNER TO mapeo_reviewer',f.signature);END IF;EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO mapeo_reviewer',f.signature);IF f.nspname='public' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',f.signature);END IF;
 END LOOP;
END;$acl$;
REVOKE CREATE ON SCHEMA public,private FROM mapeo_reviewer;
CREATE TRIGGER m05_finished_report AFTER INSERT OR UPDATE OF state ON public.visits FOR EACH ROW EXECUTE FUNCTION private.m05_auto_report();
CREATE TRIGGER m05_incident_case AFTER INSERT ON public.execution_incidents FOR EACH ROW EXECUTE FUNCTION private.m05_auto_case();
-- Backfill aditivo: los registros históricos originales no se actualizan.
DO $backfill$ DECLARE item record;BEGIN FOR item IN SELECT v.id FROM public.visits v WHERE v.state='finished' LOOP PERFORM private.m05_create_report(item.id);END LOOP;FOR item IN SELECT i.id FROM public.execution_incidents i LOOP PERFORM private.m05_create_case(item.id);END LOOP;END;$backfill$;
GRANT mapeo_reviewer,mapeo_authz,mapeo_audit_writer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
