-- MotionClient · 0003 · Storage buckets & policies
-- avatars  : public read, users write only inside their own folder  avatars/<uid>/...
-- releases : private; objects are served only via short-lived signed URLs which the
--            server creates with the user's session — Storage re-checks this policy.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars',  'avatars',  true,  2097152, array['image/png', 'image/jpeg', 'image/webp']),
  ('releases', 'releases', false, null,    null)
on conflict (id) do nothing;

create policy "avatars: owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "releases: subscribers read" on storage.objects
  for select to authenticated
  using (bucket_id = 'releases' and (select private.has_active_subscription((select auth.uid()))));
