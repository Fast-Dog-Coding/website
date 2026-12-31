import { describe, expect, it } from "vitest";
import {
  compareFingerprints,
  fingerprintFromRows,
} from "@/lib/publish/fingerprint";

describe("fingerprint", () => {
  it("maps information_schema rows in order", () => {
    const fingerprint = fingerprintFromRows([
      {
        table_name: "pages",
        column_name: "id",
        data_type: "uuid",
        is_nullable: "NO",
        column_default: "gen_random_uuid()",
      },
      {
        table_name: "pages",
        column_name: "slug",
        data_type: "character varying",
        is_nullable: "NO",
        column_default: null,
      },
    ]);
    expect(fingerprint).toEqual([
      {
        table: "pages",
        column: "id",
        dataType: "uuid",
        nullable: false,
        default: "gen_random_uuid()",
      },
      {
        table: "pages",
        column: "slug",
        dataType: "character varying",
        nullable: false,
        default: null,
      },
    ]);
  });

  it("lists columns that differ between fingerprints", () => {
    const staging = fingerprintFromRows([
      {
        table_name: "pages",
        column_name: "slug",
        data_type: "character varying",
        is_nullable: "NO",
        column_default: null,
      },
    ]);
    const production = fingerprintFromRows([
      {
        table_name: "pages",
        column_name: "slug",
        data_type: "text",
        is_nullable: "YES",
        column_default: null,
      },
    ]);
    expect(compareFingerprints(staging, production)).toEqual([
      {
        table: "pages",
        column: "slug",
        staging: staging[0],
        production: production[0],
      },
    ]);
  });
});
