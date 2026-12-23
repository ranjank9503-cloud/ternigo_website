"use client";

type Props = {
  label: string;
  hint?: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
};

export default function StringListEditor({ label, hint, values, onChange, placeholder }: Props) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-600">
        {label}
        {hint ? <span className="mt-0.5 block font-normal text-slate-400">{hint}</span> : null}
      </p>
      <div className="mt-1.5 space-y-2">
        {values.map((value, index) => (
          <div key={index} className="flex gap-2">
            <textarea
              rows={2}
              value={value}
              placeholder={placeholder}
              onChange={(e) => {
                const next = [...values];
                next[index] = e.target.value;
                onChange(next);
              }}
              className="min-w-0 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm leading-snug"
            />
            <button
              type="button"
              onClick={() => onChange(values.filter((_, i) => i !== index))}
              className="shrink-0 rounded-lg px-2 text-xs text-red-600 hover:bg-red-50"
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => onChange([...values, ""])}
          className="text-xs font-semibold text-sky-800 hover:underline"
        >
          + Add line
        </button>
      </div>
    </div>
  );
}
