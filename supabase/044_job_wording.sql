-- Release 64: the words people see now say "job" instead of "role" (notifications, e-mails, admin messages, reminder e-mails).
-- Only visible wording changes; no table, column, function name or rule changes.
-- Each function below is read from the database as it is NOW, the listed words are swapped, and it is saved again,
-- so nothing is copied from an older file. Safe to run twice (a function that already has the new words is left alone).
-- "Role type" (Functional, Technical, ...) and the technical words (account type, error codes, audit labels) are NOT changed.
-- Notifications already saved keep their old words; the e-mail grouping reads both the old and the new words.

create temp table if not exists _job_wording_log (fn text, changed int, skipped int);
truncate _job_wording_log;

do $$
declare
  reps text[][] := array[
    -- e-mail pieces (the live design is _mail_*)
    ['_mail_hero',  'Role posted ',                               'Job posted '],
    ['_mail_hero',  'View role and apply',                        'View job and apply'],
    ['_mail_hero',  'View this role',                             'View this job'],
    ['_mail_row',   'View role →',                                'View job →'],
    ['_mail_render', $q$' more matching role'$q$,                 $q$' more matching job'$q$],
    ['_mail_render', $q$'New role'$q$,                            $q$'New job'$q$],
    ['_mail_render', $q$'See all matching roles'$q$,              $q$'See all matching jobs'$q$],
    ['_email_job',  $q$'An SAP role'$q$,                          $q$'An SAP job'$q$],
    ['email_test',  $q$'New role'$q$,                             $q$'New job'$q$],
    ['email_test',  $q$'a role'$q$,                               $q$'a job'$q$],
    -- which e-mail group a notification belongs to: read the new AND the old words
    ['_email_kind', $q$p_text like 'New role matches your profile:%'$q$,
                    $q$(p_text like 'New job matches your profile:%' or p_text like 'New role matches your profile:%')$q$],
    ['_email_kind', $q$p_text like 'The role "%" is now closed. Thank you for applying%'$q$,
                    $q$p_text like 'The job "%" is now closed. Thank you for applying%' or p_text like 'The role "%" is now closed. Thank you for applying%'$q$],
    -- notifications
    ['match_alerts_run',  $q$'New role matches your profile: '$q$, $q$'New job matches your profile: '$q$],
    ['match_alerts_run',  $q$'a role'$q$,                            $q$'a job'$q$],
    ['send_notification', $q$'New role matches your profile: '$q$, $q$'New job matches your profile: '$q$],
    ['send_notification', $q$'a role'$q$,                            $q$'a job'$q$],
    ['set_application_stage', $q$'a role'$q$,                        $q$'a job'$q$],
    ['_job_closed', $q$'The role "'$q$,                              $q$'The job "'$q$],
    ['_job_closed', $q$'the role'$q$,                                $q$'the job'$q$],
    ['respond_intro', 'Hi, your profile looks relevant for a role we are hiring for.', 'Hi, your profile looks relevant for a job we are hiring for.'],
    ['respond_intro', $q$' role', 'opportunities with you'$q$,       $q$' job', 'opportunities with you'$q$],
    -- admin messages
    ['admin_delete_job',     $q$'Your role "'$q$,                    $q$'Your job "'$q$],
    ['admin_moderate',       $q$'Your role "'$q$,                    $q$'Your job "'$q$],
    ['admin_set_job_status', $q$'Your role "'$q$,                    $q$'Your job "'$q$],
    ['admin_import_external_jobs', 'Expected a list of roles',       'Expected a list of jobs'],
    ['admin_import_external_jobs', 'Import at most 50 roles at a time', 'Import at most 50 jobs at a time'],
    -- job feed
    ['feed_notify', ' new draft roles from your job feed',           ' new draft jobs from your job feed'],
    ['feed_notify', 'A new draft role from your job feed',           'A new draft job from your job feed'],
    ['feed_store',  'Many roles disappeared at once (',              'Many jobs disappeared at once ('],
    ['feed_item_done', $q$'no role'$q$,                              $q$'no job'$q$],
    ['feed_item_done', $q$'role too big'$q$,                         $q$'job too big'$q$]
  ];
  fns text[]; f text; i int; def text; nd text; oid_ oid; n int; ch int; sk int;
begin
  select array_agg(distinct reps[k][1]) into fns from generate_subscripts(reps, 1) k;
  foreach f in array fns loop
    select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = f;
    if n = 0 then insert into _job_wording_log values (f, 0, -1); continue; end if;   -- function not in this database: nothing to do
    if n > 1 then raise exception 'More than one function named %', f; end if;
    select p.oid into oid_ from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = f;
    def := pg_get_functiondef(oid_); nd := def; ch := 0; sk := 0;
    for i in 1 .. array_length(reps, 1) loop
      if reps[i][1] <> f then continue; end if;
      if position(reps[i][2] in reps[i][3]) > 0 and position(reps[i][3] in nd) > 0 then sk := sk + 1;   -- the new words contain the old ones (e-mail grouping): already done
      elsif position(reps[i][2] in nd) > 0 then nd := replace(nd, reps[i][2], reps[i][3]); ch := ch + 1;
      else sk := sk + 1; end if;                                                      -- already done, or the words are not in this version
    end loop;
    if nd <> def then execute nd; end if;
    insert into _job_wording_log values (f, ch, sk);
  end loop;
end $$;

-- the reminder e-mail texts (edited in Admin > Reminders > The wording)
update public.reminder_texts set
  subject = regexp_replace(regexp_replace(regexp_replace(regexp_replace(subject, '\mroles\M', 'jobs', 'g'), '\mrole\M', 'job', 'g'), '\mRoles\M', 'Jobs', 'g'), '\mRole\M', 'Job', 'g'),
  body    = regexp_replace(regexp_replace(regexp_replace(regexp_replace(body,    '\mroles\M', 'jobs', 'g'), '\mrole\M', 'job', 'g'), '\mRoles\M', 'Jobs', 'g'), '\mRole\M', 'Job', 'g')
where subject ~* '\mroles?\M' or body ~* '\mroles?\M';

select 'ok' as release64,
       (select count(*) from _job_wording_log where changed > 0) as functions_changed,
       (select coalesce(string_agg(fn || ' (' || skipped || ')', ', '), 'none') from _job_wording_log where skipped <> 0) as words_not_found_or_already_done;
