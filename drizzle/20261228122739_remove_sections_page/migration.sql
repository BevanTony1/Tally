-- Sections are managed while editing the sidebar now, so their screen and its link are gone
DELETE FROM "pages" WHERE "route" = '/section';
