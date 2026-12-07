import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { errorBody, jsonResponse } from "../../../test/http";

import type { Skill, TalentProfile } from "@/lib/api/types";

import { TalentProfileForm } from "./TalentProfileForm";

let network: ReturnType<typeof vi.fn>;

beforeEach(() => {
  network = vi.fn();
  vi.stubGlobal("fetch", network);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const skills: Skill[] = [
  { slug: "mural-painting", name: "Mural painting" },
  { slug: "photography", name: "Photography" },
];

const saved = {
  id: "t1",
  display_name: "Meera",
  bio: "Muralist from Pune.",
  talent_type: "artist",
  skills: ["mural-painting"],
  languages: ["en", "hi"],
  home_city: "Pune",
  emergency_contact_name: "Asha",
  emergency_contact_phone: "+919811112222",
  date_of_birth: "1998-04-02",
  instagram_handle: "meera.paints",
  instagram_followers: null,
  profile_complete: true,
  missing_fields: [] as string[],
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
} satisfies TalentProfile;

async function fillRequired() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/Your name/), "Meera");
  await user.selectOptions(screen.getByLabelText("What you do"), "artist");
  await user.type(screen.getByLabelText(/About you/), "Muralist from Pune.");
  await user.type(screen.getByLabelText("Home city"), "Pune");
  const skillGroup = screen.getByRole("group", { name: "Skills" });
  await user.click(within(skillGroup).getByLabelText("Mural painting"));
  const languages = screen.getByRole("group", { name: "Languages you speak" });
  await user.click(within(languages).getByLabelText("English"));
  await user.click(within(languages).getByLabelText("Hindi"));
  await user.type(screen.getByLabelText(/Date of birth/), "1998-04-02");
  await user.type(screen.getByLabelText("Emergency contact's name"), "Asha");
  await user.type(screen.getByLabelText(/Emergency contact's phone/), "98111 12222");
  return user;
}

describe("TalentProfileForm", () => {
  it("lists every missing field, including the skill and language groups, without calling the API", async () => {
    const user = userEvent.setup();
    render(<TalentProfileForm initial={null} skills={skills} onSaved={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    expect(await screen.findByText("Enter the name hosts will see.")).toBeVisible();
    expect(screen.getByText("Choose what you do.")).toBeVisible();
    expect(screen.getByText("Pick at least one skill.")).toBeVisible();
    expect(screen.getByText("Pick at least one language you speak.")).toBeVisible();
    expect(screen.getByText("Enter your date of birth.")).toBeVisible();
    expect(screen.getByRole("group", { name: "Skills" })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/Your name/)).toHaveFocus();
    expect(network).not.toHaveBeenCalled();
  });

  it("refuses anyone under 18", async () => {
    render(<TalentProfileForm initial={null} skills={skills} onSaved={vi.fn()} />);
    const user = await fillRequired();
    const dob = screen.getByLabelText(/Date of birth/);
    await user.clear(dob);
    const year = new Date().getUTCFullYear() - 10;
    await user.type(dob, `${year}-01-01`);
    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(await screen.findByText("You need to be at least 18 to use Barterly.")).toBeVisible();
    expect(network).not.toHaveBeenCalled();
  });

  it("PATCHes the profile with arrays for skills and languages, and the handle without @", async () => {
    network.mockResolvedValueOnce(jsonResponse(201, saved));
    const onSaved = vi.fn();
    render(<TalentProfileForm initial={null} skills={skills} onSaved={onSaved} />);
    const user = await fillRequired();
    await user.type(screen.getByLabelText(/Instagram handle/), "@meera.paints");
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    const request = network.mock.calls[0]![0] as Request;
    expect(request.method).toBe("PATCH");
    expect(new URL(request.url).pathname).toBe("/api/v1/profiles/talent/me/");
    expect(await request.json()).toMatchObject({
      display_name: "Meera",
      talent_type: "artist",
      skills: ["mural-painting"],
      languages: ["en", "hi"],
      date_of_birth: "1998-04-02",
      emergency_contact_phone: "98111 12222",
      instagram_handle: "meera.paints",
    });
  });

  it("puts the API's field errors on the matching fields", async () => {
    network.mockResolvedValueOnce(
      jsonResponse(
        400,
        errorBody("validation_error", "Invalid input.", {
          emergency_contact_phone: ["Use someone else's number, not your own."],
        }),
      ),
    );
    render(<TalentProfileForm initial={null} skills={skills} onSaved={vi.fn()} />);
    const user = await fillRequired();
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    expect(await screen.findByText("Use someone else's number, not your own.")).toBeVisible();
    expect(screen.getByLabelText(/Emergency contact's phone/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("starts from the saved profile when editing", () => {
    render(<TalentProfileForm initial={saved} skills={skills} onSaved={vi.fn()} />);
    expect(screen.getByLabelText(/Your name/)).toHaveValue("Meera");
    expect(screen.getByLabelText("Mural painting")).toBeChecked();
    expect(screen.getByLabelText("Photography")).not.toBeChecked();
    expect(screen.getByLabelText("Hindi")).toBeChecked();
    expect(screen.getByRole("button", { name: "Save profile" })).toBeVisible();
  });
});
