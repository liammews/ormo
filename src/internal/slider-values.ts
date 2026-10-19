function decimalPlaces(value: number): number {
  const [coefficient = "", exponent = "0"] = String(value).split("e");
  return Math.max(
    0,
    (coefficient.split(".")[1]?.length ?? 0) - Number(exponent),
  );
}

/** Match native range step rounding, including ties towards the larger value. */
export function normaliseSliderValues(
  values: readonly number[],
  minimum: number,
  maximum: number,
  increment: number,
): number[] {
  const min = Math.min(minimum, maximum);
  const max = Math.max(minimum, maximum);
  const step = increment > 0 && Number.isFinite(increment) ? increment : 1;
  const precision = Math.min(
    100,
    Math.max(decimalPlaces(min), decimalPlaces(step)),
  );
  const steps = (max - min) / step;
  const maximumStep = Math.floor(
    steps + Number.EPSILON * Math.max(1, Math.abs(steps)),
  );

  return values
    .filter(Number.isFinite)
    .map((value) => {
      const clamped = Math.min(max, Math.max(min, value));
      const position = (clamped - min) / step;
      const nearest = Math.round(
        position + Number.EPSILON * Math.max(1, Math.abs(position)),
      );
      const snapped = min + Math.min(maximumStep, nearest) * step;
      return Math.min(max, Math.max(min, Number(snapped.toFixed(precision))));
    })
    .sort((a, b) => a - b);
}
