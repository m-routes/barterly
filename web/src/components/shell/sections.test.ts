import { describe, expect, it } from "vitest";

import { groupSections } from "./sections";

describe("groupSections", () => {
  it("keeps sidebar order and gathers sections under their group, first-seen first", () => {
    const groups = groupSections([
      { href: "/a", label: "A", icon: "", group: "Main menu" },
      { href: "/b", label: "B", icon: "", group: "Account" },
      { href: "/c", label: "C", icon: "", group: "Main menu" },
      { href: "/d", label: "D", icon: "" },
    ]);
    expect(groups.map((g) => [g.label, g.sections.map((s) => s.label)])).toEqual([
      ["Main menu", ["A", "C"]],
      ["Account", ["B"]],
      ["", ["D"]],
    ]);
  });
});
