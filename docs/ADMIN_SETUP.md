# Administrator Bootstrap Guide (`Safa Pokhara`)

Ordinary sign-up in Safa Pokhara **always** creates a `citizen` account. There is no public admin registration page, no hardcoded admin password, and no client-side role selector.

## How to Promote the First Administrator

1. **Register a normal account** through `/register` in the running application using the team lead's email address.
2. Open your **Supabase Dashboard** → **SQL Editor**.
3. Run the following SQL statement (replace `<admin-email>` with the registered email):

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = '<admin-email>';
```

4. Verify the update:

```sql
SELECT id, full_name, email, role
FROM public.profiles
WHERE email = '<admin-email>';
```

5. Log out and log back in (or refresh `/admin`) to access the protected Admin Dashboard.

## Security Model
- Client sessions cannot update `profiles.role` (blocked by `trg_prevent_profile_role_escalation` trigger and RLS).
- `/admin` and `/api/admin/**` verify `profiles.role = 'admin'` on the server and via `public.is_admin()` in PostgreSQL RLS.
