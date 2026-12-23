"use client";

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  inputClass: string;
};

export default function TravelerCountSelect({
  label,
  value,
  min,
  max,
  onChange,
  inputClass,
}: Props) {
  const options = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  return (
    <label className="block text-xs text-slate-600">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`${inputClass} mt-1 appearance-none bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat pr-9`}
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2394a3b8'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E")`,
        }}
      >
        {options.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}
