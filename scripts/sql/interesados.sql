-- Lista de interés de la portada en CSV (make interesados). Los textos que empiezan con = + - @ o tabulación llevan
-- un apóstrofo delante: así una planilla no los ejecuta como fórmula (inyección de fórmulas en CSV).
\copy (select kind, case when organization_name ~ '^[=+@\t\r-]' then '''' || organization_name else organization_name end as organization_name, case when commune ~ '^[=+@\t\r-]' then '''' || commune else commune end as commune, email, consent_at, created_at from users.interest_signup order by created_at) to stdout with csv header
