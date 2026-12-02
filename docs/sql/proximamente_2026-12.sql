-- «Próximamente» (02/12/2026): propiedades que se muestran antes de publicarse,
-- con un botón para que la gente se anote y le avisemos primero.
-- Correr en el editor SQL de Supabase ANTES de desplegar el código que lo usa:
-- el formulario del admin manda la columna y sin ella el guardado falla.
alter table public.properties
  add column if not exists proximamente boolean not null default false;
