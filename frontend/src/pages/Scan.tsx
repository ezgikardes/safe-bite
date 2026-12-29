import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, LoaderCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { LabelResults, LabelSummary } from "../components/LabelResults";
import { useTriggers } from "../hooks/useTriggers";
import { checkLabel, type CheckedLabel } from "../utils/checkLabel";
import { preparePhoto } from "../utils/preparePhoto";
import { UNREADABLE_MESSAGES, type UnreadableReason } from "../utils/unreadableMessages";

type Check =
  | { state: "idle" }
  | { state: "checking"; photo?: string; slow?: boolean }
  | ({ state: "done"; photo: string } & CheckedLabel)
  | { state: "unreadable"; photo: string; reason: UnreadableReason }
  // "failed": the same photo would fail again. "retry": sending it again may work.
  | { state: "failed"; photo?: string }
  | { state: "retry"; photo: string };

export default function Scan() {
  const { triggers } = useTriggers();
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const idle = check.state === "idle";
  const checking = check.state === "checking";
  const photo = check.state === "idle" ? undefined : check.photo;
  // Choosing a photo is the only thing to do on these screens, so it gets the filled button.
  const filled = idle || check.state === "unreadable";
  const filledStyle = `flex items-center gap-2 bg-primary ${idle ? "px-5" : "mt-1 px-4"} py-3 text-white transition-colors hover:bg-primary-hover`;
  const linkStyle = "text-primary hover:text-primary-hover";
  const input = useRef<HTMLInputElement>(null);
  const cameraButton = useRef<HTMLButtonElement>(null);
  const openingCamera = useRef(false);
  const startedByCamera = useRef(false);
  const retryButton = useRef<HTMLButtonElement>(null);
  const hadFocus = useRef(false);
  const request = useRef<AbortController>(null);

  // Leaving the page cancels the running check, which also stops its timers.
  useEffect(() => () => request.current?.abort(), []);

  // Keyboard focus is lost while a check runs (the input is disabled, "Try again" is gone), so give it back afterwards.
  useEffect(() => {
    if (!checking && hadFocus.current && document.activeElement === document.body) {
      const starter = startedByCamera.current ? cameraButton.current : input.current;
      (retryButton.current ?? starter)?.focus({ preventScroll: true });
    }
  }, [checking]);

  // The browser reads capture when it opens the picker, so it is written to the element directly, not through state.
  function openCamera() {
    if (!input.current) return;
    input.current.setAttribute("capture", "environment");
    openingCamera.current = true; // click() below also reaches dropCapture, which must leave capture in place
    input.current.click();
    openingCamera.current = false;
  }

  // Runs on every way of using the file field itself, before its picker opens. capture stays until then, because a
  // phone may still be reading it after click() has returned.
  function dropCapture() {
    if (!openingCamera.current) input.current?.removeAttribute("capture");
  }

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // so that the same photo can be chosen again
    if (!file) return;

    startedByCamera.current = document.activeElement === cameraButton.current;
    hadFocus.current = startedByCamera.current || document.activeElement === event.target;
    setCheck({ state: "checking" });
    let photo: string;
    try {
      photo = await preparePhoto(file);
    } catch {
      setCheck({ state: "failed" });
      return;
    }
    if (!input.current) return; // the page was left while the photo was being prepared
    await send(photo);
  }

  // Every attempt goes through here, the first one and each retry.
  async function send(photo: string) {
    setCheck({ state: "checking", photo });
    const controller = new AbortController();
    request.current = controller;
    const slowTimer = setTimeout(() => setCheck({ state: "checking", photo, slow: true }), 10_000);
    // The backend has its own limit, but that never reaches the browser if the connection drops.
    const limitTimer = setTimeout(() => controller.abort(), 45_000);
    try {
      const image = photo.slice(photo.indexOf(",") + 1);
      const answer = await checkLabel({ image, triggers }, controller.signal);
      if (!answer) setCheck({ state: "failed", photo });
      else if ("reason" in answer) setCheck({ state: "unreadable", photo, ...answer });
      else setCheck({ state: "done", photo, ...answer });
    } catch {
      setCheck({ state: "retry", photo });
    } finally {
      clearTimeout(slowTimer);
      clearTimeout(limitTimer);
    }
  }

  if (triggers.length === 0) {
    return (
      <div className="max-w-md space-y-5">
        <h1 className="text-xl font-bold text-text">Check a label</h1>
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-card">
          <h2 className="text-sm font-medium text-text">Add your triggers first</h2>
          <p className="text-sm text-text-secondary">We compare the label with the ingredients you want to avoid.</p>
          <Link
            to="/my-triggers"
            className="mt-3 inline-block rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Go to My Triggers
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-md space-y-5">
      <div>
        <h1 className="text-xl font-bold text-text">Check a label</h1>
        {idle && (
          <p className="mt-1 text-sm text-text-secondary">
            Choose a photo of the ingredients list to check it against your triggers.
          </p>
        )}
      </div>

      <section className={idle ? "" : "rounded-2xl border border-border bg-surface p-5 shadow-card"}>
        {/* As tall as the photo from the start, so that the card does not grow when the photo appears. */}
        <div className={`flex flex-wrap items-center gap-4 ${idle ? "" : "min-h-24"}`}>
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
              {checking && (
                <div className="flex items-start gap-2.5">
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-5 shrink-0 animate-spin text-primary motion-reduce:animate-none"
                  />
                  <div>
                    <p className="text-sm font-medium text-text">Checking the label…</p>
                    <p className="text-sm text-text-secondary">
                      {check.slow
                        ? "Still working. A slow connection can take longer."
                        : "This usually takes a few seconds."}
                    </p>
                  </div>
                </div>
              )}
              {check.state === "done" && <LabelSummary results={check.results} />}
              {check.state === "unreadable" && (
                <div>
                  <p className="text-sm font-medium text-text">{UNREADABLE_MESSAGES[check.reason].title}</p>
                  <p className="text-sm text-text-secondary">{UNREADABLE_MESSAGES[check.reason].advice}</p>
                </div>
              )}
              {check.state === "failed" && (
                <p className="text-sm font-medium text-text">Couldn't check this label. Please try another photo.</p>
              )}
              {check.state === "retry" && (
                <p className="text-sm font-medium text-text">Couldn't check right now, please try again</p>
              )}
            </div>
            {check.state === "retry" && (
              <button
                ref={retryButton}
                type="button"
                onClick={(event) => {
                  hadFocus.current = document.activeElement === event.currentTarget;
                  startedByCamera.current = false;
                  send(check.photo);
                }}
                className="mt-1 cursor-pointer rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                Try again
              </button>
            )}
            {/* Only for touch screens: a computer ignores capture and would just open a file window. */}
            {!checking && (
              <button
                ref={cameraButton}
                type="button"
                onClick={openCamera}
                className={`hidden cursor-pointer rounded-xl text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:flex ${
                  filled ? filledStyle : linkStyle
                }`}>
                {idle && <Camera aria-hidden="true" className="size-4" />}
                {idle ? "Take photo" : "Take another photo"}
              </button>
            )}
            {/* On touch screens the camera button is the filled one, so this one looks like a link there. */}
            <label
              onPointerDown={dropCapture}
              onKeyDown={dropCapture}
              onClick={dropCapture}
              className={`cursor-pointer rounded-xl text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${
                filled
                  ? `${filledStyle} pointer-coarse:mt-0 pointer-coarse:bg-transparent pointer-coarse:p-0 pointer-coarse:text-primary pointer-coarse:hover:text-primary-hover`
                  : linkStyle
              } ${checking ? "hidden" : ""}`}>
              {idle && <Camera aria-hidden="true" className="size-4 pointer-coarse:hidden" />}
              {idle ? "Choose photo" : "Choose another photo"}
              <input
                ref={input}
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={checking}
                onChange={handleChange}
              />
            </label>
          </div>
        </div>
        {check.state === "done" && <LabelResults results={check.results} traces={check.traces} ingredientsText={check.ingredientsText} />}
      </section>

      {idle && (
        <p className="text-sm text-text-secondary">
          Tip: get close to the label and make sure the whole list is visible.
        </p>
      )}
    </div>
  );
}
