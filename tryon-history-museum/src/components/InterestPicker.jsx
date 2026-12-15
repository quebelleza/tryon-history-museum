"use client";
import { keys, interests } from "@/lib/interests.mjs";
export default function InterestPicker({ value, onChange, disabled }) {
  return (
    <fieldset
      disabled={disabled}
      className="my-4 text-left font-body text-base"
    >
      <legend className="font-semibold mb-2">What interests you?</legend>
      {keys.map((k) => (
        <label
          key={k}
          className="flex items-center gap-3 border-b border-stone-200 py-3 cursor-pointer"
        >
          <input
            type="checkbox"
            className="w-5 h-5 accent-[#7b2d26]"
            checked={value.includes(k)}
            onChange={(e) =>
              onChange(
                e.target.checked ? [...value, k] : value.filter((v) => v !== k),
              )
            }
          />
          {interests[k]}
        </label>
      ))}
      <label className="flex items-center gap-3 py-3 font-semibold text-[#7b2d26]">
        <input
          type="checkbox"
          className="w-5 h-5 accent-[#7b2d26]"
          checked={value.length === keys.length}
          onChange={(e) => onChange(e.target.checked ? keys : [])}
        />
        Send me everything!
      </label>
    </fieldset>
  );
}
