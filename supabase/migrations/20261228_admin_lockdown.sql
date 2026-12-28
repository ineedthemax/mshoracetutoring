-- Admin lockdown (Dec 28, 2026)
-- 1) Copy each account's role (and a student's parent link) into app_metadata,
--    which only the server can change. The site now trusts only app_metadata.
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('role', case when raw_user_meta_data->>'role' in ('admin','parent','student')
                                     then raw_user_meta_data->>'role' else 'parent' end)
  || case when raw_user_meta_data->>'role' = 'student' and coalesce(raw_user_meta_data->>'parent_email','') <> ''
          then jsonb_build_object('parent_email', lower(raw_user_meta_data->>'parent_email'))
          else '{}'::jsonb end;

-- 2) Sessions: remove the rule that let ANY signed-in account read/edit/delete
--    every session. (The server uses the service role, which doesn't need it.)
drop policy if exists "Service role full access" on public.sessions;
drop policy if exists "Admin can view all sessions" on public.sessions;

-- 3) Profiles: users may edit their name/phone/timezone, but never their role.
revoke update on public.profiles from authenticated, anon;
grant update (name, phone, timezone) on public.profiles to authenticated;
revoke insert, delete, truncate on public.profiles from authenticated, anon;
revoke truncate on public.sessions from authenticated, anon;

-- 4) Policies that trusted user-editable metadata now use app_metadata.
drop policy if exists "Admin can manage bundles" on public.bundles;
create policy "Admin can manage bundles" on public.bundles for all
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admin can view all purchases" on public.course_purchases;
create policy "Admin can view all purchases" on public.course_purchases for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admin can manage courses" on public.courses;
create policy "Admin can manage courses" on public.courses for all
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admin can view all digital purchases" on public.digital_purchases;
create policy "Admin can view all digital purchases" on public.digital_purchases for all
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admin can view all progress" on public.lesson_progress;
create policy "Admin can view all progress" on public.lesson_progress for select
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
drop policy if exists "Admin can manage lessons" on public.lessons;
create policy "Admin can manage lessons" on public.lessons for all
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- 5) Students can't buy themselves free courses by inserting purchase rows.
drop policy if exists "Students can insert purchases" on public.course_purchases;
