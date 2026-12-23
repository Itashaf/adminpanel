-- One teacher per email per school, ignoring case. Teacher sign-in looks a teacher up by email, so two records
-- with the same address make the login ambiguous. Teachers with an empty email are not affected.
--
-- Run only after every duplicate is resolved; this query must return no rows first:
--   SELECT "schoolId", lower("email"), count(*) FROM "Teachers" WHERE "email" <> '' GROUP BY 1, 2 HAVING count(*) > 1;
--
-- Prisma's schema cannot describe an expression index, so it is not in schema.prisma. `prisma db push`
-- does not recreate it: if a push ever removes it, run this file again.
CREATE UNIQUE INDEX IF NOT EXISTS "Teachers_schoolId_email_lower_key"
  ON "Teachers" ("schoolId", lower("email"))
  WHERE "email" <> '';
