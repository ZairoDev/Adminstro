"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import axios from "@/util/axios";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  SELF_DESCRIPTION_MAX,
  SELF_DESCRIPTION_MIN,
  selfDescriptionError,
} from "@/lib/employee/selfDescription";

type SelfDescriptionPromptProps = {
  onSaved: () => void;
};

export function SelfDescriptionPrompt({ onSaved }: SelfDescriptionPromptProps) {
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const trimmed = description.trim();
  const remaining = SELF_DESCRIPTION_MAX - trimmed.length;

  const handleSave = async () => {
    const validationError = selfDescriptionError(trimmed);
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await axios.put("/api/employee/self-description", {
        description: trimmed,
      });
      onSaved();
    } catch (saveError: unknown) {
      const message =
        axios.isAxiosError(saveError) &&
        typeof saveError.response?.data?.error === "string"
          ? saveError.response.data.error
          : "Could not save your description.";
      setError(message);
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="Write a short description about yourself"
      className="self-bio-glow rounded-xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950 shadow-sm dark:bg-amber-950/50 dark:text-amber-50"
    >
      <style>{`
        @keyframes self-bio-glow {
          0%, 100% { box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.55); }
          50% { box-shadow: 0 0 0 8px rgba(245, 158, 11, 0.12); }
        }
        @keyframes self-bio-blink {
          0%, 40% { opacity: 1; }
          50%, 100% { opacity: 0.25; }
        }
        .self-bio-glow {
          animation: self-bio-glow 1.3s ease-in-out infinite;
        }
        .self-bio-blink {
          animation: self-bio-blink 1.1s steps(1, end) infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .self-bio-glow, .self-bio-blink { animation: none; }
        }
      `}</style>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Sparkles className="h-4 w-4 shrink-0" aria-hidden />
        <h2 className="text-base font-semibold">Introduce yourself</h2>
        <span className="self-bio-blink rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
          Needed
        </span>
      </div>
      <p className="mb-3 text-sm leading-relaxed">
        Write a short bio about your work at Zairo, and update your profile
        photo if you want. You might get a chance to appear on the official
        Zairo website.
      </p>
      <Textarea
        value={description}
        onChange={(event) => {
          setDescription(event.target.value.slice(0, SELF_DESCRIPTION_MAX));
          if (error) setError("");
        }}
        placeholder="A few lines about your role and what you do"
        rows={2}
        maxLength={SELF_DESCRIPTION_MAX}
        disabled={saving}
        aria-invalid={Boolean(error)}
        aria-describedby="self-description-hint"
        className="min-h-0 border-none border-2 border-sky-500 bg-white py-1.5 text-base text-neutral-900 focus-visible:ring-sky-500 dark:border-sky-400 dark:bg-neutral-950 dark:text-neutral-50"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p
          id="self-description-hint"
          className={
            error
              ? "text-xs font-medium text-red-700 dark:text-red-300"
              : "text-xs text-amber-800 dark:text-amber-200"
          }
        >
          {error
            ? error
            : `${trimmed.length}/${SELF_DESCRIPTION_MAX} characters. At least ${SELF_DESCRIPTION_MIN}.`}
        </p>
        <Button type="button" onClick={handleSave} disabled={saving || remaining < 0}>
          {saving ? "Saving..." : "Save description"}
        </Button>
      </div>
    </section>
  );
}
