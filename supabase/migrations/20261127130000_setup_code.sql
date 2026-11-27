-- Hash of the one-time admin setup code (the code itself is never stored).
insert into public.setup (id, code_hash) values (1, '1c9ff9cae9722cab3e99c6d9c62c97efaf10015d907ee1fb8fd9f948a68f4213') on conflict (id) do update set code_hash = excluded.code_hash;
