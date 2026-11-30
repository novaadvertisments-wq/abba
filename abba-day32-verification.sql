-- ABBA Day 32: the simpler verification (two rounds for every service)
-- Story services (Snapchat/Instagram/WhatsApp stories): round 1 = your own story, up at least 23 hours, with its views.
--                                                      round 2 = the ABBA poster as a story, with its views.
-- Post services (TikTok, X, Instagram posts):          round 1 = your profile (followers + recent post views).
--                                                      round 2 = the ABBA poster as a post, kept up at least 24 hours, then opened.
-- Round 2 starts right after round 1 is accepted. A story that is too young is not a failed try: the Nova is asked to come back.
-- Safe to run again.

do $$
declare c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.verification_shots'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%kind%' loop
    execute format('alter table public.verification_shots drop constraint %I', c.conname);
  end loop;
  alter table public.verification_shots add constraint verification_shots_kind_check
    check (kind in ('poster_live', 'poster_views', 'story_views', 'profile', 'poster_post'));
end $$;

CREATE OR REPLACE FUNCTION public.shot_outcome(p_status text, p_ai text, p_flags text[])
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  select case
    when p_ai in ('pending', 'reading') then 'checking'
    when p_ai = 'failed' then 'review'
    when p_status = 'ai_passed' then 'accepted'
    when coalesce(p_flags, '{}') && array['looks_edited', 'code_of_another_nova', 'code_from_an_older_poster', 'views_far_above_declared'] then 'foul'
    when coalesce(p_flags, '{}') && array['story_too_young', 'post_too_young'] then 'early'
    when coalesce(p_flags, '{}') && array['views_sent_very_soon_after_poster', 'views_sent_very_soon_after_live', 'ai_unavailable', 'followers_far_from_declared',
                                           'ai_suspected_live', 'ai_suspected_views', 'ai_suspected_story', 'ai_suspected_profile', 'ai_suspected_post'] then 'review'
    when coalesce(array_length(p_flags, 1), 0) = 0 then 'review'
    else 'retry'
  end;
$function$;

CREATE OR REPLACE FUNCTION public.ai_save_result(p_shot uuid, p_result jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  s public.verification_shots;
  poster public.verification_posters;
  acct public.nova_accounts;
  v_flags text[] := '{}';
  is_shot boolean;
  edited boolean;
  ai_fake boolean;
  poster_seen boolean;
  conf text;
  code_read text;
  code_ok boolean := false;
  v_views bigint;
  v_handle text; v_followers bigint; v_posts numeric[]; v_median numeric; v_n integer; v_minposts integer;
  v_platform text;
  v_age numeric;
  v_status text;
  clean jsonb;
begin
  select * into s from public.verification_shots x where x.id = p_shot for update;
  if s.id is null then raise exception 'shot not found'; end if;
  select * into poster from public.verification_posters p where p.id = s.poster_id;
  select * into acct from public.nova_accounts a where a.id = poster.account_id;

  -- What the AI read (anything of the wrong type counts as "not read").
  is_shot := case when jsonb_typeof(p_result -> 'is_screenshot') = 'boolean' then (p_result ->> 'is_screenshot')::boolean else false end;
  edited := case when jsonb_typeof(p_result -> 'looks_edited') = 'boolean' then (p_result ->> 'looks_edited')::boolean else false end;
  ai_fake := case when jsonb_typeof(p_result -> 'looks_ai_generated') = 'boolean' then (p_result ->> 'looks_ai_generated')::boolean else false end;
  poster_seen := case when jsonb_typeof(p_result -> 'abba_poster_visible') = 'boolean' then (p_result ->> 'abba_poster_visible')::boolean else false end;
  conf := case when jsonb_typeof(p_result -> 'confidence') = 'string' then lower(p_result ->> 'confidence') else null end;
  code_read := case when jsonb_typeof(p_result -> 'code_text') = 'string' then left(p_result ->> 'code_text', 40) else null end;
  v_platform := case when jsonb_typeof(p_result -> 'platform') = 'string' then lower(left(p_result ->> 'platform', 20)) else null end;
  v_views := case when jsonb_typeof(p_result -> 'views') = 'number'
                       and (p_result ->> 'views')::numeric between 0 and 1000000000
                  then floor((p_result ->> 'views')::numeric)::bigint else null end;

  -- How old the story or post is, in hours, as read from the screenshot (the AI reads "23h", "1 day ago", a time of posting...).
  v_age := case when jsonb_typeof(p_result -> 'age_hours') = 'number' and (p_result ->> 'age_hours')::numeric between 0 and 2000
                then round((p_result ->> 'age_hours')::numeric, 1) else null end;

  if not is_shot then v_flags := array_append(v_flags, 'not_a_screenshot'); end if;
  if edited then v_flags := array_append(v_flags, 'looks_edited'); end if;
  -- The AI thinks the picture may be AI-made or fake. This is only a suspicion: it never rejects anything, it sends the screenshot to a person.
  -- The flag is named after what the screenshot is for, so the person knows what to look at.
  if ai_fake then
    v_flags := array_append(v_flags, case s.kind when 'poster_live' then 'ai_suspected_live' when 'poster_views' then 'ai_suspected_views'
                                                  when 'story_views' then 'ai_suspected_story' when 'poster_post' then 'ai_suspected_post' else 'ai_suspected_profile' end);
  end if;
  if conf is distinct from 'high' then v_flags := array_append(v_flags, 'low_confidence'); end if;

  -- The ABBA code: it must match this poster. A code from any other poster is a strong warning.
  if code_read is not null and length(public.norm_code(code_read)) >= 6 then
    if right(public.norm_code(code_read), 6) = right(public.norm_code(poster.code), 6) then
      code_ok := true;
    elsif exists (select 1 from public.verification_posters o where o.nova_id <> s.nova_id
                   and right(public.norm_code(o.code), 6) = right(public.norm_code(code_read), 6)) then
      v_flags := array_append(v_flags, 'code_of_another_nova');
    elsif exists (select 1 from public.verification_posters o where o.id <> poster.id
                   and right(public.norm_code(o.code), 6) = right(public.norm_code(code_read), 6)) then
      v_flags := array_append(v_flags, 'code_from_an_older_poster');
    else
      v_flags := array_append(v_flags, 'code_does_not_match');
    end if;
  end if;

  if s.kind = 'poster_live' and not code_ok then
    v_flags := array_append(v_flags, 'code_not_confirmed');
  elsif s.kind in ('poster_views', 'poster_post') and not (code_ok or poster_seen) then
    -- On the viewers screen the poster is a tiny picture, so seeing the poster is enough there.
    v_flags := array_append(v_flags, 'poster_not_seen');
  end if;

  if s.kind in ('poster_views', 'story_views') then
    if v_views is null then
      v_flags := array_append(v_flags, 'views_unreadable');
    elsif coalesce(acct.avg_views, 0) > 0 and v_views > acct.avg_views * 20 then
      v_flags := array_append(v_flags, 'views_far_above_declared');
    end if;
  end if;

  -- The 23-hour rule. A story must have been up for at least 23 hours (the age is read from the screenshot itself).
  -- Too young: the Nova is told to come back and no try is used. Age not visible: the Nova is asked to send a screenshot that shows it.
  if s.kind = 'story_views' or (s.kind = 'poster_views' and not public.is_post_service(acct.platform)) then
    if v_age is null then v_flags := array_append(v_flags, 'age_not_seen');
    elsif v_age < 23 then v_flags := array_append(v_flags, 'story_too_young'); end if;
  elsif s.kind = 'poster_post' and v_age is not null and v_age < 23 then
    -- A post that clearly says it is younger than a day. (If the age cannot be read the time since the poster was issued decides.)
    v_flags := array_append(v_flags, 'post_too_young');
  end if;

  -- A profile screenshot (TikTok posts, X posts): the handle, the followers and the views on several recent posts.
  if s.kind = 'profile' then
    v_handle := case when jsonb_typeof(p_result -> 'handle') = 'string'
                     then regexp_replace(lower(left(p_result ->> 'handle', 60)), '[^a-z0-9._]', '', 'g') else null end;
    v_followers := case when jsonb_typeof(p_result -> 'followers') = 'number' and (p_result ->> 'followers')::numeric between 0 and 1000000000
                        then floor((p_result ->> 'followers')::numeric)::bigint else null end;
    if jsonb_typeof(p_result -> 'post_views') = 'array' then
      select coalesce(array_agg(q.x order by q.x), '{}'), count(*)::int into v_posts, v_n
        from (select e::numeric as x from jsonb_array_elements_text(p_result -> 'post_views') e where e ~ '^[0-9]{1,10}$' limit 40) q;
    else
      v_posts := '{}'; v_n := 0;
    end if;
    v_minposts := public.post_min_posts(acct.platform);
    if v_handle is null or v_handle = '' then
      v_flags := array_append(v_flags, 'handle_not_seen');
    elsif v_handle <> regexp_replace(lower(acct.handle), '[^a-z0-9._]', '', 'g') then
      v_flags := array_append(v_flags, 'handle_mismatch');
    end if;
    if v_followers is null then
      v_flags := array_append(v_flags, 'followers_unreadable');
    elsif acct.followers > 0 and (v_followers > acct.followers * 5 or v_followers * 5 < acct.followers) then
      v_flags := array_append(v_flags, 'followers_far_from_declared');
    end if;
    -- Few posts is fine (6 on TikTok and 3 on X are only recommended): the median of what is shown is used and the 6-week re-check
    -- corrects the numbers. Only a profile with no readable post views at all is sent back.
    if v_n = 0 then v_flags := array_append(v_flags, 'no_posts_read'); end if;
    if v_n > 0 then select percentile_cont(0.5) within group (order by x) into v_median from unnest(v_posts) x; end if;
  end if;

  if v_platform in ('instagram', 'tiktok', 'x', 'facebook', 'snapchat', 'youtube', 'whatsapp') and v_platform <> public.base_platform(acct.platform) then
    v_flags := array_append(v_flags, 'platform_mismatch');
  end if;

  -- Flags from earlier checks (Day 13) are kept.
  v_flags := (select coalesce(array_agg(distinct f), '{}') from unnest(s.flags || v_flags) f);
  v_status := case when array_length(v_flags, 1) is null and s.status <> 'needs_review' then 'ai_passed' else 'needs_review' end;

  -- Keep only the known fields, so nothing odd from the image is stored.
  clean := jsonb_strip_nulls(jsonb_build_object(
    'is_screenshot', is_shot, 'looks_edited', edited, 'looks_ai_generated', ai_fake, 'ai_signs', left(p_result ->> 'ai_signs', 200), 'abba_poster_visible', poster_seen, 'confidence', conf,
    'code_text', code_read, 'views', v_views, 'platform', v_platform,
    'handle', v_handle, 'followers', v_followers, 'posts_read', v_n, 'median_views', case when v_median is null then null else floor(v_median) end,
    'age_hours', v_age, 'notes', left(p_result ->> 'notes', 200)));

  update public.verification_shots v
     set ai_status = 'done', ai_checked_at = now(), ai_result = clean, flags = v_flags, status = v_status,
         reported_views = case when v_views between 1 and 1000000000 then v_views::integer else v.reported_views end
   where v.id = s.id;
  -- An accepted profile sets the Nova's post metric (followers are the base, recent views the multiplier).
  if s.kind = 'profile' and v_status = 'ai_passed' then
    insert into public.post_metrics (account_id, nova_id, shot_id, followers, posts_read, median_views, view_rate, multiplier, base_points, points, checked_at, next_check_at)
    select acct.id, s.nova_id, s.id, v_followers, v_n, floor(v_median), m.view_rate, m.multiplier, m.base_points, m.points, now(), now() + interval '6 weeks'
      from public.post_points(v_followers, v_median) m
    on conflict (account_id) do update set shot_id = excluded.shot_id, followers = excluded.followers, posts_read = excluded.posts_read,
      median_views = excluded.median_views, view_rate = excluded.view_rate, multiplier = excluded.multiplier,
      base_points = excluded.base_points, points = excluded.points, checked_at = excluded.checked_at, next_check_at = excluded.next_check_at;
  end if;
  return v_status;
end;
$function$;

CREATE OR REPLACE FUNCTION public.recalc_account(p_account uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  a public.nova_accounts;
  v_lumens numeric := 0;
  v_n integer := 0;
  v_verified boolean := false;
  v_old numeric;
  m public.post_metrics;
  v_floor timestamptz;
begin
  select * into a from public.nova_accounts where id = p_account;
  if not found then return; end if;
  -- After a drop only the readings from the drop date count.
  select s.floor_at into v_floor from public.account_scores s where s.account_id = a.id;

  if public.is_post_service(a.platform) then
    select * into m from public.post_metrics where account_id = a.id;
    if found then
      v_lumens := round(m.median_views / 1000.0, 2);
      v_n := m.posts_read;
      v_verified := exists (select 1 from public.verification_shots s join public.verification_posters p on p.id = s.poster_id
                             where p.account_id = a.id and s.kind in ('poster_views', 'poster_post') and s.status = 'ai_passed');
    end if;
  else
    select coalesce(round(avg(s.reported_views) / 1000.0, 2), 0), count(*)::int into v_lumens, v_n
      from public.verification_shots s join public.verification_posters p on p.id = s.poster_id
     where p.account_id = a.id and s.status = 'ai_passed' and s.kind in ('poster_views', 'story_views') and s.reported_views is not null
       and s.created_at >= coalesce(v_floor, '-infinity'::timestamptz);
    v_verified := exists (select 1 from public.verification_shots s join public.verification_posters p on p.id = s.poster_id
                           where p.account_id = a.id and s.kind = 'poster_views' and s.status = 'ai_passed')
              and exists (select 1 from public.verification_shots s join public.verification_posters p on p.id = s.poster_id
                           where p.account_id = a.id and s.kind = 'story_views' and s.status = 'ai_passed');
  end if;
  if not v_verified then v_lumens := 0; end if;

  select lumens into v_old from public.account_scores where account_id = a.id;
  insert into public.account_scores (account_id, nova_id, service, lumens, readings, verified, updated_at)
  values (a.id, a.user_id, a.platform, v_lumens, v_n, v_verified, now())
  on conflict (account_id) do update set lumens = excluded.lumens, readings = excluded.readings, verified = excluded.verified, updated_at = now();
  if v_old is distinct from v_lumens then
    insert into public.lumens_history (account_id, lumens) values (a.id, v_lumens);
  end if;
  update public.nova_accounts set verified = v_verified where id = a.id and verified is distinct from v_verified;
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_shot(p_poster uuid, p_kind text, p_path text, p_hash text, p_bytes integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  me uuid := (select auth.uid());
  poster public.verification_posters;
  v_flags text[] := '{}';
  v_status text := 'received';
  box record;
  v_platform text;
  v_post boolean;
  v_expect text;
begin
  if me is null or not exists (select 1 from public.profiles where id = me and role = 'nova') then
    raise exception 'Only Novas can send screenshots.';
  end if;
  select * into poster from public.verification_posters p where p.id = p_poster and p.nova_id = me;
  if poster.id is null then raise exception 'That poster was not found.'; end if;
  if p_kind not in ('poster_views', 'story_views', 'profile', 'poster_post') then raise exception 'Choose what the screenshot shows.'; end if;
  select a.platform into v_platform from public.nova_accounts a where a.id = poster.account_id;
  v_post := public.is_post_service(v_platform);
  -- Two rounds for every service. Round 1 is about the Nova's own account, round 2 is the ABBA poster.
  --   story services: round 1 = own story with its views (up at least 23 hours), round 2 = poster story with its views.
  --   post services:  round 1 = profile (followers and recent views), round 2 = the poster post, opened (up at least 24 hours).
  v_expect := case when poster.round = 1 then (case when v_post then 'profile' else 'story_views' end)
                   else (case when v_post then 'poster_post' else 'poster_views' end) end;
  if p_kind <> v_expect then
    raise exception 'This is not the screenshot we need now. Follow the steps on your screen.';
  end if;
  if poster.round = 1 then
    if now() > poster.expires_at then raise exception 'The time for this screenshot has passed. Start this check again.'; end if;
  elsif p_kind = 'poster_post' then
    if now() > poster.issued_at + interval '7 days' then raise exception 'This poster has expired. Get a new poster.'; end if;
    -- The poster post must have been up for at least 24 hours. Asking early is not a mistake: no try is used.
    if now() < poster.issued_at + interval '23 hours' then
      raise exception 'Too early. Your poster post needs a full day first. Come back after %.', to_char(poster.issued_at + interval '23 hours', 'FMDay HH24:MI');
    end if;
  else
    if now() > poster.expires_at + interval '1 day' then raise exception 'This poster has expired. Get a new poster.'; end if;
    if now() < poster.issued_at + interval '2 hours' then
      raise exception 'Too early. Your poster needs a few hours on your story first. Come back after %.', to_char(poster.issued_at + interval '2 hours', 'HH24:MI');
    end if;
  end if;
  -- Retry rules: what is allowed for this box (poster views, or my own post) depends on the screenshots already sent.
  select * into box from public.box_info(p_poster, p_kind);
  if box.state = 'accepted' then
    raise exception 'This one was accepted. It stays locked until your next rank check.';
  elsif box.state in ('foul', 'review') then
    raise exception 'A person is looking at this one. You will get feedback.';
  elsif box.state = 'checking' then
    raise exception 'We are still reading your last screenshot. Please wait a moment.';
  elsif box.state = 'wait' then
    raise exception 'Please wait % before sending another.', public.wait_text(box.retry_at);
  end if;
  if split_part(coalesce(p_path, ''), '/', 1) <> me::text or p_path !~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$' then
    raise exception 'That file is not allowed.';
  end if;
  if coalesce(p_hash, '') !~ '^[0-9a-f]{16,64}$' then raise exception 'That file could not be checked. Please try again.'; end if;
  if p_bytes is null or p_bytes < 1024 then raise exception 'That image is too small to read. Send the full screenshot.'; end if;
  if p_bytes > 5242880 then raise exception 'That image is too big. Send a screenshot under 5 MB.'; end if;
  if exists (select 1 from public.verification_shots s where s.file_hash = p_hash or s.file_path = p_path) then
    raise exception 'This screenshot has already been used. Send a new screenshot.';
  end if;
  if (select count(*) from public.verification_shots s where s.poster_id = p_poster) >= 12 then
    raise exception 'You have sent enough screenshots for this poster.';
  end if;
  if (select count(*) from public.verification_shots s where s.nova_id = me and s.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'You have sent many screenshots today. Please try again tomorrow.';
  end if;
  -- Quiet flags, for a person to look at. The Nova never sees them.
  if array_length(v_flags, 1) > 0 then v_status := 'needs_review'; end if;

  insert into public.verification_shots (nova_id, poster_id, kind, file_path, file_hash, file_bytes, reported_views, status, flags)
  values (me, p_poster, p_kind, p_path, p_hash, p_bytes, null, v_status, v_flags);
  return v_status;
end;
$function$;

CREATE OR REPLACE FUNCTION public.issue_poster(p_account uuid)
 RETURNS TABLE(poster_id uuid, code text, issued_at timestamp with time zone, expires_at timestamp with time zone, reused boolean, round smallint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  me uuid := (select auth.uid());
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  bytes bytea;
  v_code text;
  r1 public.verification_posters;
  r2 public.verification_posters;
  new_row public.verification_posters;
  v_post boolean;
  v_r1_kind text;
  v_r2_kind text;
  r1_done boolean := false;
  r2_done boolean := false;
  v_round smallint;
  v_life interval;
begin
  if me is null or not exists (select 1 from public.profiles where id = me and role = 'nova') then
    raise exception 'Only Novas can get a poster.';
  end if;
  if not exists (select 1 from public.nova_accounts a where a.id = p_account and a.user_id = me) then
    raise exception 'That account was not found.';
  end if;
  v_post := public.is_post_service((select a.platform from public.nova_accounts a where a.id = p_account));
  v_r1_kind := case when v_post then 'profile' else 'story_views' end;
  v_r2_kind := case when v_post then 'poster_post' else 'poster_views' end;

  select * into r1 from public.verification_posters p where p.account_id = p_account and p.round = 1 order by p.issued_at desc limit 1;
  if r1.id is not null then
    r1_done := exists (select 1 from public.verification_shots s join public.verification_posters q on q.id = s.poster_id
                        where q.account_id = p_account and s.kind = v_r1_kind and s.created_at >= r1.issued_at
                          and public.shot_outcome(s.status, s.ai_status, s.flags) = 'accepted');
    select * into r2 from public.verification_posters p where p.account_id = p_account and p.round = 2 and p.issued_at >= r1.issued_at order by p.issued_at desc limit 1;
    if r2.id is not null then
      r2_done := exists (select 1 from public.verification_shots s where s.poster_id = r2.id and s.kind = v_r2_kind
                          and public.shot_outcome(s.status, s.ai_status, s.flags) not in ('retry', 'early'));
    end if;
  end if;

  -- Round 1: the Nova's own story / profile. Nothing to show yet, so the first "poster" is only a holder for the screenshots.
  if r1.id is null or (not r1_done and r1.expires_at <= now()) then
    v_round := 1; v_life := interval '8 days';
  elsif not r1_done then
    return query select r1.id, r1.code, r1.issued_at, r1.expires_at, true, r1.round;
    return;
  -- Round 1 is verified: the ABBA poster comes right away.
  elsif r2.id is not null and r2_done then
    raise exception 'You have finished the check for this account. We are looking at your numbers.';
  elsif r2.id is not null and r2.expires_at > now() then
    return query select r2.id, r2.code, r2.issued_at, r2.expires_at, true, r2.round;
    return;
  else
    v_round := 2; v_life := case when v_post then interval '3 days' else interval '24 hours' end;
  end if;

  if (select count(*) from public.verification_posters p where p.account_id = p_account and p.issued_at > now() - interval '30 days') >= 6 then
    raise exception 'You have asked for too many posters this month. Please try again later.';
  end if;

  loop
    bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    v_code := 'ABBA-';
    for i in 0..5 loop
      v_code := v_code || substr(alphabet, (get_byte(bytes, i) % 31) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.verification_posters p where p.code = v_code);
  end loop;

  insert into public.verification_posters (nova_id, account_id, code, round, expires_at)
  values (me, p_account, v_code, v_round, now() + v_life) returning * into new_row;
  return query select new_row.id, new_row.code, new_row.issued_at, new_row.expires_at, false, new_row.round;
end;
$function$;

CREATE OR REPLACE FUNCTION public.my_checks()
 RETURNS TABLE(account_id uuid, state text, round2_date date, poster_id uuid, code text, issued_at timestamp with time zone, expires_at timestamp with time zone, active boolean, round smallint, views_count integer, own_count integer, own_open boolean, own_poster_id uuid)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  me uuid := (select auth.uid());
  a record;
  r1 public.verification_posters;
  r2 public.verification_posters;
  cur public.verification_posters;
  v_r1_kind text; v_r2_kind text;
  r1_done boolean; r2_done boolean; v_state text; v_own integer; v_views integer;
begin
  for a in select na.id, public.is_post_service(na.platform) as is_post from public.nova_accounts na where na.user_id = me loop
    r1 := null; r2 := null;
    v_r1_kind := case when a.is_post then 'profile' else 'story_views' end;
    v_r2_kind := case when a.is_post then 'poster_post' else 'poster_views' end;
    select * into r1 from public.verification_posters p where p.account_id = a.id and p.round = 1 order by p.issued_at desc limit 1;
    continue when r1.id is null;
    select * into r2 from public.verification_posters p where p.account_id = a.id and p.round = 2 and p.issued_at >= r1.issued_at order by p.issued_at desc limit 1;
    -- Round 1 counts as done when its screenshot was accepted (the AI or a person). "Looked at by a person" is not done yet.
    r1_done := exists (select 1 from public.verification_shots s join public.verification_posters q on q.id = s.poster_id
                        where q.account_id = a.id and s.kind = v_r1_kind and s.created_at >= r1.issued_at
                          and public.shot_outcome(s.status, s.ai_status, s.flags) = 'accepted');
    r2_done := r2.id is not null and exists (select 1 from public.verification_shots s where s.poster_id = r2.id and s.kind = v_r2_kind
                          and public.shot_outcome(s.status, s.ai_status, s.flags) not in ('retry', 'early'));
    v_own := (select count(*)::int from public.verification_shots s join public.verification_posters q on q.id = s.poster_id
               where q.account_id = a.id and s.kind = v_r1_kind and s.created_at >= r1.issued_at
                 and public.shot_outcome(s.status, s.ai_status, s.flags) not in ('retry', 'early'));
    if r2_done then v_state := 'review';
    elsif not r1_done then v_state := case when r1.expires_at > now() then 'round1' else 'round1_start' end;
    elsif r2.id is not null and r2.expires_at > now() then v_state := 'round2';
    else v_state := 'ready2';
    end if;
    cur := case when v_state in ('round2', 'review') and r2.id is not null then r2 else r1 end;
    v_views := case when r2.id is null then 0 else
      (select count(*)::int from public.verification_shots s where s.poster_id = r2.id and s.kind = v_r2_kind
          and public.shot_outcome(s.status, s.ai_status, s.flags) not in ('retry', 'early')) end;
    return query select a.id, v_state, null::date, cur.id, cur.code, cur.issued_at, cur.expires_at,
      (cur.expires_at > now()), cur.round, v_views, v_own, false, r1.id;
  end loop;
end;
$function$;

CREATE OR REPLACE FUNCTION public.my_boxes(p_account uuid)
 RETURNS TABLE(poster_id uuid, kind text, state text, tries integer, retry_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  me uuid := (select auth.uid());
  g record;
  b record;
begin
  for g in
    select p.id as pid, k.kind as k
      from public.verification_posters p
      cross join (values ('poster_views'), ('story_views'), ('profile'), ('poster_post')) as k(kind)
     where p.nova_id = me and p.account_id = p_account
  loop
    select * into b from public.box_info(g.pid, g.k);
    if b.state <> 'open' then
      return query select g.pid, g.k, b.state, b.tries, b.retry_at;
    end if;
  end loop;
end;
$function$;
