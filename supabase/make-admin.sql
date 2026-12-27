-- Run AFTER creating the user in Authentication > Users
insert into public.users (id)
select id from auth.users where email = 'admin@srtextile.com'
returning id;   -- must show 1 row
