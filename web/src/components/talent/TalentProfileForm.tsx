"use client";

import "./talent-profile.css";

import { zodResolver } from "@hookform/resolvers/zod";
import { useId } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";

import { Button } from "@/components/ui/Button";
import { FormError, SelectField, TextArea, TextField } from "@/components/ui/fields";
import { api, unwrap } from "@/lib/api/client";
import { ApiError, describeError, fieldErrors } from "@/lib/api/errors";
import type { Skill, TalentProfile } from "@/lib/api/types";
import {
  LANGUAGES,
  MAX_LANGUAGES,
  MAX_SKILLS,
  TALENT_FIELDS,
  TALENT_TYPE_LABELS,
  TALENT_TYPES,
  talentFormDefaults,
  talentProfileSchema,
  type TalentProfilePayload,
  type TalentProfileValues,
} from "@/lib/validation/talentProfile";
import { LANGUAGE_LABELS } from "@/lib/vendor/labels";

const TYPE_OPTIONS = TALENT_TYPES.map((value) => ({ value, label: TALENT_TYPE_LABELS[value] }));
const LANGUAGE_OPTIONS = LANGUAGES.map((value) => ({ value, label: LANGUAGE_LABELS[value] }));

function isTalentField(name: string): name is (typeof TALENT_FIELDS)[number] {
  return (TALENT_FIELDS as readonly string[]).includes(name);
}

/** A fieldset of checkboxes, with its hint and error tied to the group. */
function PickList({
  legend,
  hint,
  error,
  options,
  register,
}: {
  legend: string;
  hint: string;
  error?: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  register: UseFormRegisterReturn;
}) {
  const id = useId();
  return (
    <fieldset
      className="pick-list"
      aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
      aria-invalid={error ? true : undefined}
    >
      <legend className="field__label">{legend}</legend>
      <p id={`${id}-hint`} className="pick-list__hint">
        {hint}
      </p>
      {error ? (
        <p id={`${id}-error`} className="pick-list__error">
          {error}
        </p>
      ) : null}
      {options.map((option) => (
        <label key={option.value} className="pick-list__item">
          <input type="checkbox" value={option.value} {...register} />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

/**
 * Create or edit the talent profile: what hosts see, plus the private details used
 * only for safety (date of birth, emergency contact). The first PATCH creates it.
 * Server-side field errors are shown on the matching fields.
 */
export function TalentProfileForm({
  initial,
  skills,
  onSaved,
}: {
  initial: TalentProfile | null;
  skills: readonly Skill[];
  onSaved: (profile: TalentProfile) => void | Promise<void>;
}) {
  const form = useForm<TalentProfileValues, unknown, TalentProfilePayload>({
    resolver: zodResolver(talentProfileSchema),
    defaultValues: talentFormDefaults(initial),
    mode: "onTouched",
  });
  const { errors, isSubmitting } = form.formState;
  const skillOptions = skills.map((s) => ({ value: s.slug, label: s.name }));

  async function submit(values: TalentProfilePayload) {
    try {
      const profile = await unwrap(api.PATCH("/api/v1/profiles/talent/me/", { body: values }));
      await onSaved(profile);
    } catch (error) {
      const byField = error instanceof ApiError ? fieldErrors(error) : {};
      let shown = false;
      for (const [field, message] of Object.entries(byField)) {
        if (isTalentField(field)) {
          form.setError(field, { message }, { shouldFocus: !shown });
          shown = true;
        }
      }
      if (!shown) form.setError("root", { message: byField.root ?? describeError(error) });
    }
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(submit)}
      className="stack"
      aria-label="Talent profile"
    >
      <fieldset className="form-section">
        <legend className="form-section__title">What hosts see</legend>
        <TextField
          label="Your name"
          hint="As you'd like hosts to see it."
          autoComplete="name"
          error={errors.display_name?.message}
          {...form.register("display_name")}
        />
        <SelectField
          label="What you do"
          options={TYPE_OPTIONS}
          error={errors.talent_type?.message}
          {...form.register("talent_type")}
        />
        <TextArea
          label="About you"
          hint="Your work, what you'd love to do on a stay, and links hosts can look at."
          rows={5}
          error={errors.bio?.message}
          {...form.register("bio")}
        />
        <TextField
          label="Home city"
          autoComplete="address-level2"
          error={errors.home_city?.message}
          {...form.register("home_city")}
        />
        <TextField
          label="Instagram handle"
          optional
          hint="Without the @. Hosts looking for creators check this."
          autoCapitalize="none"
          spellCheck={false}
          error={errors.instagram_handle?.message}
          {...form.register("instagram_handle")}
        />
      </fieldset>

      <fieldset className="form-section">
        <legend className="form-section__title">Skills and languages</legend>
        <PickList
          legend="Skills"
          hint={`Pick up to ${MAX_SKILLS}.`}
          error={errors.skills?.message}
          options={skillOptions}
          register={form.register("skills")}
        />
        <PickList
          legend="Languages you speak"
          hint={`Pick up to ${MAX_LANGUAGES}.`}
          error={errors.languages?.message}
          options={LANGUAGE_OPTIONS}
          register={form.register("languages")}
        />
      </fieldset>

      <fieldset className="form-section">
        <legend className="form-section__title">For your safety</legend>
        <p className="field__hint">
          Only Barterly sees these. Your emergency contact is shared with no one unless you raise an
          SOS.
        </p>
        <TextField
          label="Date of birth"
          type="date"
          autoComplete="bday"
          hint="You need to be 18 or over."
          error={errors.date_of_birth?.message}
          {...form.register("date_of_birth")}
        />
        <TextField
          label="Emergency contact's name"
          error={errors.emergency_contact_name?.message}
          {...form.register("emergency_contact_name")}
        />
        <TextField
          label="Emergency contact's phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          hint="Someone other than you. Numbers without +country code are read as Indian."
          error={errors.emergency_contact_phone?.message}
          {...form.register("emergency_contact_phone")}
        />
      </fieldset>

      <FormError message={errors.root?.message} />
      <Button type="submit" block busy={isSubmitting} busyLabel="Saving…">
        {initial?.profile_complete ? "Save profile" : "Save and continue"}
      </Button>
    </form>
  );
}
