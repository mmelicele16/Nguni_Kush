# Deferred Supabase scaffold

Supabase is deferred and inactive. The current application runs locally on Next.js with local SQLite and does not read this directory. No Supabase CLI stack, container runtime, hosted project, or Supabase credentials are required or configured by this application.

`config.toml` is retained as a non-sensitive scaffold for a possible future backend decision. Its local service settings are not product approval, a security review, or production configuration. Do not start or connect Supabase as part of local application development. Before any future use, obtain client approval and review service exposure, authentication settings, network restrictions, migrations, access grants, and row-level security for the four-branch/head-office model.

`seed.sql` is intentionally empty apart from its explanatory comment. The migrations and tests folders contain only `.gitkeep` placeholders; no Supabase schema, credentials, or production data are present.
