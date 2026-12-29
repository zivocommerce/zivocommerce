"use client";

import { useTranslations } from "next-intl";

export type CheckoutStep = "details" | "payment";

type CheckoutStepsProps = {
  current: CheckoutStep;
};

export default function CheckoutSteps({ current }: CheckoutStepsProps) {
  const t = useTranslations("bill");

  const steps: { id: CheckoutStep; label: string }[] = [
    { id: "details", label: t("settle.stageFacts") },
    { id: "payment", label: t("settle.stageTender") },
  ];

  const currentIndex = steps.findIndex((step) => step.id === current);

  return (
    <ol className="zivo-settle-stages" aria-label={t("settle.advanceCaption")}>
      {steps.map((step, index) => {
        const isComplete = index < currentIndex;
        const isActive = step.id === current;
        return (
          <li
            key={step.id}
            className={[
              "zivo-settle-stage",
              isComplete ? "zivo-flag-done" : "",
              isActive ? "zivo-flag-lit" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <span className="zivo-settle-stage-pin" aria-hidden>
              {isComplete ? "✓" : index + 1}
            </span>
            <span className="zivo-settle-stage-caption">{step.label}</span>
            {index < steps.length - 1 ? (
              <span className="zivo-settle-stage-joiner" aria-hidden />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
