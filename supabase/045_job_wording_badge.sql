-- Release 65: the last words in e-mails that still said "role": the badge on the top-match card ("NEW ROLE" becomes "NEW JOB").
-- Follow-up to release 64 (044_job_wording.sql), which missed the capital letters inside the e-mail card.
-- Each function is read from the database as it is NOW, the listed words are swapped, and it is saved again.
-- Safe to run twice (a function that already has the new words is left alone).

create temp table if not exists _job_wording2_log (fn text, changed int);
truncate _job_wording2_log;

do $$
declare
  reps text[][] := array[
    ['_mail_hero',  $q$'NEW ROLE'$q$,                              $q$'NEW JOB'$q$],
    ['_email_hero', $q$'NEW ROLE'$q$,                              $q$'NEW JOB'$q$],
    ['_email_hero', 'Role posted ',                                'Job posted '],
    ['_email_hero', 'View role and apply',                         'View job and apply'],
    ['_email_hero', 'View this role',                              'View this job'],
    ['email_test',  'with matching roles)',                        'with matching jobs)']
  ];
  fns text[] := array['_mail_hero', '_email_hero', 'email_test'];
  f text; oid_ oid; def text; nd text; ch int;
begin
  foreach f in array fns loop
    select p.oid into oid_ from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = f;
    if oid_ is null then continue; end if;
    def := pg_get_functiondef(oid_); nd := def; ch := 0;
    for i in 1 .. array_length(reps, 1) loop
      if reps[i][1] = f and position(reps[i][2] in nd) > 0 then nd := replace(nd, reps[i][2], reps[i][3]); ch := ch + 1; end if;
    end loop;
    if nd <> def then execute nd; end if;
    insert into _job_wording2_log values (f, ch);
  end loop;
end $$;

select 'ok' as release65,
       (select count(*) from _job_wording2_log where changed > 0) as functions_changed,
       (select count(*) from pg_proc p join pg_namespace s on s.oid = p.pronamespace
         where s.nspname = 'public' and p.proname in ('_mail_hero', '_email_hero') and pg_get_functiondef(p.oid) like '%NEW ROLE%') as badges_still_saying_role;
