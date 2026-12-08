import { describe, expect, it } from "vitest";

import { isAdult, talentFormDefaults } from "./talentProfile";

describe("isAdult", () => {
  const today = new Date(Date.UTC(2026, 11, 8));

  it.each([
    ["2008-12-08", true], // 18 today
    ["2008-12-09", false], // 18 tomorrow
    ["1990-02-28", true],
    ["2020-01-01", false],
    ["1890-01-01", false], // not a real age
    ["2001-02-30", false], // not a real date
    ["08/12/2001", false],
    ["", false],
  ])("%s → %s", (dob, expected) => {
    expect(isAdult(dob, today)).toBe(expected);
  });
});

describe("talentFormDefaults", () => {
  it("starts blank, with empty lists", () => {
    expect(talentFormDefaults(null)).toMatchObject({
      display_name: "",
      talent_type: "",
      skills: [],
      languages: [],
      date_of_birth: "",
    });
  });

  it("turns a missing date of birth into an empty field", () => {
    expect(talentFormDefaults({ date_of_birth: null }).date_of_birth).toBe("");
  });
});
