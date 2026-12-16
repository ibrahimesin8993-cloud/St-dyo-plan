"use client";
/* eslint-disable @next/next/no-img-element */

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { estimateMeal, OfflineError } from "@/lib/estimate";
import { preparePhoto } from "@/lib/image";
import { dayKey } from "@/lib/date";
import { useStore } from "@/lib/store";
import type { Estimate, ImageStats } from "@/lib/types";
import { MacroCards } from "./MacroCards";
import { AlertIcon, BackIcon, CameraIcon, CheckIcon, CloudOffIcon } from "./Icons";

type Photo = { photo: string; thumb: string; stats: ImageStats };
type State =
  | { step: "idle" }
  | { step: "estimating"; photo: Photo }
  | { step: "result"; photo: Photo; estimate: Estimate }
  | { step: "unrecognized"; photo: Photo }
  | { step: "offline"; photo: Photo }
  | { step: "error"; photo?: Photo };

export function SnapFlow() {
  const { addMeal, queuePending, profile, user, scansLeft, countScan, ready } = useStore();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ step: "idle" });
  const [saved, setSaved] = useState(false);

  const openCamera = () => {
    if (!ready) return;
    // Onboarding first, then an account, then the free allowance.
    if (!profile) return router.push("/onboarding");
    if (!user) return router.push("/signup");
    if (scansLeft <= 0) return router.push("/upgrade");
    if (inputRef.current) {
      inputRef.current.value = "";
      inputRef.current.click();
    }
  };

  const run = async (photo: Photo) => {
    setState({ step: "estimating", photo });
    try {
      const res = await estimateMeal(photo.photo, photo.stats);
      if (res.ok) {
        countScan();
        setState({ step: "result", photo, estimate: res.estimate });
      }
      else if (res.reason === "unrecognized") setState({ step: "unrecognized", photo });
      else setState({ step: "error", photo });
    } catch (e) {
      if (e instanceof OfflineError) {
        queuePending({ day: dayKey(), createdAt: new Date().toISOString(), ...photo });
        setState({ step: "offline", photo });
      } else {
        setState({ step: "error", photo });
      }
    }
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const photo = await preparePhoto(file);
      await run(photo);
    } catch {
      setState({ step: "error" });
    }
  };

  const close = () => setState({ step: "idle" });

  const add = () => {
    if (state.step !== "result") return;
    addMeal(state.estimate, state.photo.thumb);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      close();
    }, 700);
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={onFile}
        hidden
        aria-hidden
        data-testid="photo-input"
      />
      <div className="snap-dock">
        <button type="button" className="btn btn-primary btn-snap" onClick={openCamera}>
          <CameraIcon size={24} />
          Snap a meal
        </button>
      </div>

      {state.step !== "idle" && (
        <div className="sheet" role="dialog" aria-modal="true">
          <header className="sheet-header">
            <button type="button" className="icon-btn" onClick={close} aria-label="Back">
              <BackIcon />
            </button>
          </header>

          {state.step === "estimating" && (
            <div className="sheet-body">
              <img src={state.photo.photo} alt="Your meal" className="result-photo dimmed" />
              <div className="estimating" role="status" aria-live="polite">
                <span className="spinner" />
                <span>Estimating...</span>
              </div>
            </div>
          )}

          {state.step === "result" && (
            <div className="sheet-body">
              <img src={state.photo.photo} alt={state.estimate.dish} className="result-photo" />
              <div className="result-content">
                <h1 className="dish">{state.estimate.dish}</h1>
                <p className="portion">{state.estimate.portion}</p>

                <div className="kcal-big">
                  <span className="kcal-number">{state.estimate.kcal}</span>
                  <span className="kcal-unit">kcal</span>
                </div>
                <p className="note">Approximate estimate.</p>

                <MacroCards macros={state.estimate.macros} />

                <div className="tip">
                  <strong>Tip:</strong> {state.estimate.tip}
                </div>

                <button type="button" className="btn btn-primary btn-block" onClick={add} disabled={saved}>
                  {saved ? (
                    <>
                      <CheckIcon size={20} /> Added
                    </>
                  ) : (
                    "Add to today"
                  )}
                </button>
              </div>
            </div>
          )}

          {state.step === "unrecognized" && (
            <div className="sheet-body">
              <img src={state.photo.photo} alt="" className="result-photo dimmed" />
              <div className="message-box">
                <AlertIcon size={32} className="message-icon warn" />
                <p>We couldn&apos;t identify this meal. Try a closer photo with better light.</p>
                <button type="button" className="btn btn-primary btn-block" onClick={openCamera}>
                  Try again
                </button>
              </div>
            </div>
          )}

          {state.step === "offline" && (
            <div className="sheet-body">
              <img src={state.photo.photo} alt="" className="result-photo dimmed" />
              <div className="message-box">
                <CloudOffIcon size={32} className="message-icon" />
                <p>No connection. Your meal will be saved when you&apos;re back online.</p>
                <button type="button" className="btn btn-secondary btn-block" onClick={close}>
                  OK
                </button>
              </div>
            </div>
          )}

          {state.step === "error" && (
            <div className="sheet-body">
              <div className="message-box">
                <AlertIcon size={32} className="message-icon warn" />
                <p>Something went wrong. Please try again.</p>
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => (state.photo ? run(state.photo) : openCamera())}
                >
                  Try again
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
