-- CreateEnum
CREATE TYPE "PageStatus" AS ENUM ('draft', 'published', 'archived');

-- AlterTable
ALTER TABLE "pages" ADD COLUMN     "status" "PageStatus" NOT NULL DEFAULT 'draft';

-- Backfill existing rows from is_published. New rows keep the default 'draft'.
-- Published pages stay public; unpublished pages, including retired gallery
-- exhibits, become archived so they stay hidden. is_published is left intact.
UPDATE "pages" SET "status" = 'published' WHERE "is_published" = true;
UPDATE "pages" SET "status" = 'archived' WHERE "is_published" = false;
