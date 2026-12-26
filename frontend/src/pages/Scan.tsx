import { useState, type ChangeEvent } from "react";
import { Camera } from "lucide-react";
import type { TriggerResult } from "../../server/types";
import { LabelResults, LabelSummary } from "../components/LabelResults";
import { useTriggers } from "../hooks/useTriggers";
import { checkLabel } from "../utils/checkLabel";
import { preparePhoto } from "../utils/preparePhoto";

type Check =
  | { state: "idle" }
  | { state: "checking"; photo?: string }
  | { state: "done"; photo: string; results: TriggerResult[] }
  | { state: "failed"; photo?: string };

export default function Scan() {
  const { triggers } = useTriggers();
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const idle = check.state === "idle";
  const checking = check.state === "checking";
  const photo = check.state === "idle" ? undefined : check.photo;

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // so that the same photo can be chosen again
    if (!file) return;

    setCheck({ state: "checking" });
    let photo: string | undefined;
    try {
      photo = await preparePhoto(file);
      setCheck({ state: "checking", photo });
      const image = photo.slice(photo.indexOf(",") + 1);
      setCheck({ state: "done", photo, results: await checkLabel({ image, triggers }) });
    } catch {
      setCheck({ state: "failed", photo });
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div>
        <h1 className="text-xl font-bold text-text">Check a label</h1>
        {idle && (
          <p className="mt-1 text-sm text-text-secondary">
            Choose a photo of the ingredients list to check it against your triggers.
          </p>
        )}
      </div>

      <section className={idle ? "" : "rounded-2xl border border-border bg-surface p-5 shadow-card"}>
        <div className="flex flex-wrap items-center gap-4">
          {photo && (
            <img
              src={photo}
              alt="Selected label photo"
              className="size-24 shrink-0 rounded-xl bg-background object-contain"
            />
          )}
          <div className="flex min-w-36 flex-1 flex-col items-start gap-2">
            {/* Always on the page, so that screen readers announce what appears in it. */}
            <div role="status">
              {check.state === "checking" && <p className="text-sm font-medium text-text">Checking the label…</p>}
              {check.state === "done" && <LabelSummary results={check.results} />}
              {check.state === "failed" && (
                <p className="text-sm font-medium text-text">Couldn't check this label. Please try another photo.</p>
              )}
            </div>
            <label
              className={`rounded-xl text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${
                idle
                  ? "flex items-center gap-2 bg-primary px-5 py-3 text-white transition-colors hover:bg-primary-hover"
                  : "text-primary hover:text-primary-hover"
              } ${checking ? "opacity-50" : "cursor-pointer"}`}>
              {idle && <Camera aria-hidden="true" className="size-4" />}
              {idle ? "Choose photo" : "Choose another photo"}
              <input type="file" accept="image/*" className="sr-only" disabled={checking} onChange={handleChange} />
            </label>
          </div>
        </div>
        {check.state === "done" && <LabelResults results={check.results} />}
      </section>

      {idle && (
        <p className="text-sm text-text-secondary">
          Tip: get close to the label and make sure the whole list is visible.
        </p>
      )}
      <p className="text-sm text-text-secondary">Not suitable for severe allergies.</p>
    </div>
  );
}
