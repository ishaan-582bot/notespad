-- Drawing assets storage bucket + policies
-- This bucket stores PNG and PDF exports from the shared drawing boards.

insert into storage.buckets (id, name, public)
values ('drawing_assets', 'drawing_assets', true)
on conflict (id) do nothing;

-- Allow nest members to read drawing assets
drop policy if exists nestpad_drawing_assets_objects_select on storage.objects;
create policy nestpad_drawing_assets_objects_select
on storage.objects
for select
using (
  bucket_id = 'drawing_assets'
  and public.nestpad_is_member()
);

-- Allow nest members to upload new drawing assets
drop policy if exists nestpad_drawing_assets_objects_insert on storage.objects;
create policy nestpad_drawing_assets_objects_insert
on storage.objects
for insert
with check (
  bucket_id = 'drawing_assets'
  and public.nestpad_is_member()
);

-- Allow nest members to delete drawing assets
drop policy if exists nestpad_drawing_assets_objects_delete on storage.objects;
create policy nestpad_drawing_assets_objects_delete
on storage.objects
for delete
using (
  bucket_id = 'drawing_assets'
  and public.nestpad_is_member()
);
