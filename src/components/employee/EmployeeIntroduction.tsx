type EmployeeIntroductionProps = {
  description?: string | null;
};

export function EmployeeIntroduction({ description }: EmployeeIntroductionProps) {
  const text = description?.trim() ?? "";
  if (!text) return null;

  return (
    <div>
      <p className="text-xs text-muted-foreground">Featured bio</p>
      <p className="mt-1 text-sm leading-relaxed">{text}</p>
    </div>
  );
}
