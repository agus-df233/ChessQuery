-- Borra un correo de la lista de interés (derecho de supresión, Ley 21.719): make interesado-borrar EMAIL=correo@dominio
-- El correo llega como variable de psql y :'email' lo cita como literal: no hay inyección de SQL.
delete from users.interest_signup where lower(email) = lower(:'email');
