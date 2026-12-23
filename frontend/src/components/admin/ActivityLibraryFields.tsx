"use client";

import AdminImageUpload from "@/components/admin/AdminImageUpload";
import AdminRichTextEditor from "@/components/admin/AdminRichTextEditor";
import StringListEditor from "@/components/admin/destination-editor/StringListEditor";
import {
  ACTIVITY_CANCELLATION_LABELS,
  ACTIVITY_CATEGORY_SUGGESTIONS,
  ACTIVITY_DURATION_SUGGESTIONS,
  ACTIVITY_EXECUTION_LABELS,
  ACTIVITY_TRANSFER_LABELS,
  type ActivityCancellationPolicy,
  type ActivityExecutionType,
  type ActivityLibraryDetails,
  type ActivityTransferMode,
  mergeActivityLibraryDetails,
  slugifyActivityName,
} from "@/lib/activityLibrary";

type Props = {
  activityName: string;
  description?: string;
  imageUrl?: string;
  gallery?: string[];
  details: ActivityLibraryDetails | undefined;
  itemKey: string;
  onDescriptionChange: (value: string) => void;
  onImageUrlChange: (value: string) => void;
  onGalleryChange: (gallery: string[]) => void;
  onDetailsChange: (details: ActivityLibraryDetails) => void;
};

function toggleTag(tags: string[], tag: string) {
  const set = new Set(tags);
  if (set.has(tag)) set.delete(tag);
  else set.add(tag);
  return [...set];
}

export default function ActivityLibraryFields({
  activityName,
  description,
  imageUrl,
  gallery,
  details,
  itemKey,
  onDescriptionChange,
  onImageUrlChange,
  onGalleryChange,
  onDetailsChange,
}: Props) {
  const d = mergeActivityLibraryDetails(details);
  const slugPreview = d.slug || slugifyActivityName(activityName);

  function patch(partial: Partial<ActivityLibraryDetails>) {
    onDetailsChange(mergeActivityLibraryDetails({ ...d, ...partial }));
  }

  return (
    <div className="mt-4 space-y-4 border-t border-slate-100 pt-4 sm:col-span-2">
      <p className="text-sm font-semibold text-ocean">Activity catalog</p>

      <label className="block text-sm">
        URL slug
        <input
          value={d.slug ?? ""}
          onChange={(e) => patch({ slug: e.target.value })}
          placeholder={slugPreview || "mount-batur-sunrise-trek"}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
        />
        <span className="mt-1 block text-xs text-slate-500">
          Generated from name when left blank: {slugPreview || "—"}
        </span>
      </label>

      <AdminRichTextEditor
        label="Description"
        value={description ?? ""}
        onChange={onDescriptionChange}
        placeholder="Full narrative for the experience…"
      />

      <div>
        <p className="text-xs font-medium text-slate-600">Category / tags</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {ACTIVITY_CATEGORY_SUGGESTIONS.map((tag) => {
            const active = (d.categoryTags ?? []).includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => patch({ categoryTags: toggleTag(d.categoryTags ?? [], tag) })}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  active
                    ? "bg-sky-100 text-sky-900 ring-1 ring-sky-300"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
        <StringListEditor
          label="Custom tags"
          values={(d.categoryTags ?? []).filter(
            (t) => !(ACTIVITY_CATEGORY_SUGGESTIONS as readonly string[]).includes(t),
          )}
          onChange={(custom) => {
            const preset = (d.categoryTags ?? []).filter((t) =>
              (ACTIVITY_CATEGORY_SUGGESTIONS as readonly string[]).includes(t),
            );
            patch({ categoryTags: [...preset, ...custom.filter(Boolean)] });
          }}
          placeholder="Add custom tag"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Execution type
          <select
            value={d.executionType ?? "private"}
            onChange={(e) =>
              patch({ executionType: e.target.value as ActivityExecutionType })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          >
            {Object.entries(ACTIVITY_EXECUTION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          Duration
          <input
            list="activity-duration-suggestions"
            value={d.duration ?? ""}
            onChange={(e) => patch({ duration: e.target.value })}
            placeholder="e.g. 4 Hours, Half Day"
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          />
          <datalist id="activity-duration-suggestions">
            {ACTIVITY_DURATION_SUGGESTIONS.map((opt) => (
              <option key={opt} value={opt} />
            ))}
          </datalist>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Start time
          <input
            type="time"
            value={d.operatingTime?.startTime ?? ""}
            onChange={(e) =>
              patch({
                operatingTime: { ...d.operatingTime, startTime: e.target.value },
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          End time
          <input
            type="time"
            value={d.operatingTime?.endTime ?? ""}
            onChange={(e) =>
              patch({
                operatingTime: { ...d.operatingTime, endTime: e.target.value },
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Adult price (INR)
          <input
            type="number"
            min={0}
            step={1}
            value={d.adultPrice ?? ""}
            onChange={(e) =>
              patch({
                adultPrice: e.target.value ? Number(e.target.value) : undefined,
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          Child price (INR)
          <input
            type="number"
            min={0}
            step={1}
            value={d.childPricing?.childPrice ?? ""}
            onChange={(e) =>
              patch({
                childPricing: {
                  ...d.childPricing,
                  childPrice: e.target.value ? Number(e.target.value) : undefined,
                },
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          Child max age
          <input
            type="number"
            min={0}
            max={17}
            value={d.childPricing?.childMaxAge ?? ""}
            onChange={(e) =>
              patch({
                childPricing: {
                  ...d.childPricing,
                  childMaxAge: e.target.value ? Number(e.target.value) : undefined,
                },
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          />
        </label>
        <label className="flex items-end gap-2 text-sm">
          <input
            type="checkbox"
            checked={d.childPricing?.infantFree === true}
            onChange={(e) =>
              patch({
                childPricing: { ...d.childPricing, infantFree: e.target.checked },
              })
            }
            className="rounded border-slate-300"
          />
          Infant travels free
        </label>
      </div>

      <StringListEditor
        label="Inclusions"
        values={d.inclusions ?? []}
        onChange={(inclusions) => patch({ inclusions })}
        placeholder="English-speaking guide"
      />
      <StringListEditor
        label="Exclusions"
        values={d.exclusions ?? []}
        onChange={(exclusions) => patch({ exclusions })}
        placeholder="Gratuities"
      />
      <StringListEditor
        label="What to bring"
        values={d.whatToBring ?? []}
        onChange={(whatToBring) => patch({ whatToBring })}
        placeholder="Trekking shoes"
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Transfer
          <select
            value={d.transferDetails?.mode ?? "hotel_pickup"}
            onChange={(e) =>
              patch({
                transferDetails: {
                  ...d.transferDetails,
                  mode: e.target.value as ActivityTransferMode,
                },
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          >
            {Object.entries(ACTIVITY_TRANSFER_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Cancellation policy
          <select
            value={d.cancellationPolicy ?? "fully_refundable_24h"}
            onChange={(e) =>
              patch({
                cancellationPolicy: e.target.value as ActivityCancellationPolicy,
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          >
            {Object.entries(ACTIVITY_CANCELLATION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {d.transferDetails?.mode === "meet_at_checkpoint" ? (
        <div className="grid gap-3 rounded-lg border border-slate-100 bg-slate-50/80 p-3 sm:grid-cols-3">
          <label className="block text-sm sm:col-span-3">
            Checkpoint label
            <input
              value={d.transferDetails?.checkpoint?.label ?? ""}
              onChange={(e) =>
                patch({
                  transferDetails: {
                    mode: d.transferDetails?.mode ?? "meet_at_checkpoint",
                    checkpoint: {
                      ...d.transferDetails?.checkpoint,
                      label: e.target.value,
                    },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            Latitude
            <input
              type="number"
              step="any"
              value={d.transferDetails?.checkpoint?.lat ?? ""}
              onChange={(e) =>
                patch({
                  transferDetails: {
                    mode: d.transferDetails?.mode ?? "meet_at_checkpoint",
                    checkpoint: {
                      ...d.transferDetails?.checkpoint,
                      lat: e.target.value ? Number(e.target.value) : undefined,
                    },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            Longitude
            <input
              type="number"
              step="any"
              value={d.transferDetails?.checkpoint?.lng ?? ""}
              onChange={(e) =>
                patch({
                  transferDetails: {
                    mode: d.transferDetails?.mode ?? "meet_at_checkpoint",
                    checkpoint: {
                      ...d.transferDetails?.checkpoint,
                      lng: e.target.value ? Number(e.target.value) : undefined,
                    },
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </label>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Minimum age
          <input
            type="number"
            min={0}
            value={d.ageRestrictions?.minAge ?? ""}
            onChange={(e) =>
              patch({
                ageRestrictions: {
                  ...d.ageRestrictions,
                  minAge: e.target.value ? Number(e.target.value) : undefined,
                },
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          />
        </label>
        <label className="block text-sm sm:col-span-2">
          Health / age warning
          <textarea
            rows={2}
            value={d.ageRestrictions?.healthWarning ?? ""}
            onChange={(e) =>
              patch({
                ageRestrictions: {
                  ...d.ageRestrictions,
                  healthWarning: e.target.value,
                },
              })
            }
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
          />
        </label>
      </div>

      <AdminImageUpload
        label="Thumbnail (WebP recommended)"
        segment={`library/${itemKey}`}
        value={imageUrl ?? ""}
        onChange={onImageUrlChange}
        onClear={() => onImageUrlChange("")}
        compact
      />

      <div>
        <AdminImageUpload
          label="Add gallery image"
          segment={`library/${itemKey}-gallery`}
          value=""
          onChange={(key) => onGalleryChange([...(gallery ?? []), key])}
          compact
        />
        {(gallery ?? []).length > 0 ? (
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            {(gallery ?? []).map((url, gi) => (
              <li key={gi} className="flex justify-between gap-2">
                <span className="truncate">{url}</span>
                <button
                  type="button"
                  onClick={() => onGalleryChange((gallery ?? []).filter((_, j) => j !== gi))}
                  className="text-red-600 hover:underline"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
