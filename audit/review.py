"""Separate standard-library implementation for the published numerical checks.

Reads CSV inputs, never calls Node. This is an internal cross-check by the
same project, not an independent replication by a laboratory.
"""
import csv
import math
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "results"
DT = 0.05
TOL = 0.000001


def read(name):
    with (ROOT / name).open(encoding="utf-8", newline="") as f:
        yield from csv.DictReader(f)


def numeric(row):
    return {k: float(v) for k, v in row.items() if k not in ("id", "group", "shape")}


def input_pulse(p, t):
    w, edge, depth = p["duration"], p["edge"], p["drop"]
    if not 0 <= t < w:
        return 0.0
    if not edge:
        return depth
    return depth * min(1, t / (w * edge), (w - t) / (w * edge))


def mixed_peak(p, signal, size):
    state = peak = p["initial"]
    decay = math.exp(-p["flow"] * DT / (60 * size * p["usable"]))
    for x in signal:
        state = x + decay * (state - x)
        peak = max(peak, state)
    return peak


def passive_peak(p, count):
    """Evaluate the sum directly at knots, both before and after each jump."""
    spacing = 6 * p["usable"] * 120 / p["flow"] / (count - 1)
    w, e = p["duration"], p["edge"]
    turns = (0, w) if not e else (0, w * e, w * (1 - e), w)
    delays = [i * spacing for i in range(count)]
    peak = 0.0
    for i, delay in enumerate(delays):
        for corner in turns:
            t = delay + corner
            # The knot is the only possible jump in its own path for
            # generic random offsets. Explicitly test the two one-sided limits.
            right = left = 0.0
            for j, shift in enumerate(delays):
                a = corner if j == i else t - shift
                if a < 0:
                    b = c = p["initial"]
                else:
                    b = input_pulse(p, a)
                    c = p["initial"] if a == 0 else p["drop"] if a == w and not e else b
                right += b
                left += c
            peak = max(peak, right / count)
            if t > 0:
                peak = max(peak, left / count)
    return peak


def hybrid_peak(p, signal):
    """Track extensive thermal deficits (litre-kelvins) in each compartment."""
    target, usable = 1.8, p["usable"]
    volume = 5.2 * usable
    dv = DT * p["flow"] / 60
    cap = p["maxShare"] * dv
    lag = round(p["delay"] / DT)
    reserve = volume
    warm, cool = volume * p["initial"], 0.0
    decay = math.exp(-dv / (0.8 * usable))
    state = peak = p["initial"]
    eps = 1e-9
    i = 0
    while i < len(signal) + lag or (volume - reserve > eps and cool > 0):
        if i > 50000:
            raise RuntimeError("Non-terminating recharge")
        a, b = reserve, volume - reserve
        x = signal[i] if i < len(signal) else 0.0
        reading = max(0.0, signal[i - lag] - p["underRead"]) if lag <= i < len(signal) + lag else 0.0
        old_total = warm + cool
        if a > eps and reading > target and reading * a > warm:
            amt = min(cap, a, dv * (reading - target) / (reading - warm / a))
            warm *= (a - amt) / a
            cool += amt * x
            reserve -= amt
        elif b > eps and reading <= eps and cool > b * reading:
            amt = min(cap, b, dv * (target - reading) / (cool / b - reading))
            cool *= max(0.0, (b - amt) / b)
            warm += amt * x
            reserve += amt
        u, v = reserve, volume - reserve
        if min(u, v) > eps:
            exchange = min(p["entrainment"] * abs(u - a), u * v / volume)
            moved = exchange * (cool / v - warm / u)
            cool -= moved
            warm += moved
        # Infer delivery from conservation, without the original blending formula.
        delivery = x - (warm + cool - old_total) / dv
        state = delivery + decay * (state - delivery)
        peak = max(state, peak)
        i += 1
    return peak


def review_models():
    models = ("mixed-6", "passive-6-48", "hybrid-6-1.8-0.8", "mixed-32")
    records = {(r["variant"], r["id"]): r for r in read("test.csv") if r["variant"] in models}
    maxima, hits = defaultdict(float), defaultdict(int)
    n = 0
    for row in read("test-inputs.csv"):
        n += 1
        p = numeric(row)
        signal = [input_pulse(p, (i + .5) * DT) for i in range(round(p["duration"] / DT))]
        peaks = (mixed_peak(p, signal, 6), passive_peak(p, 48),
                 hybrid_peak(p, signal), mixed_peak(p, signal, 32))
        for model, value in zip(models, peaks):
            r = records[model, row["id"]]
            err = abs(value - float(r["peak"]))
            accepted = int(value <= 2 + 1e-8)
            if not err < TOL or int(r["strict"]) != accepted:
                raise ValueError((row["id"], model, value, r["peak"]))
            hits[model] += accepted
            maxima[model] = max(maxima[model], err)
    if n != 2048 or len(records) != n * len(models):
        raise ValueError("Missing or duplicate test data")
    for key in models:
        print(f"{key:22s} {hits[key]:4d}/{n}  max |difference| = {maxima[key]:.3g} K")


def review_household():
    # Derive peak from the last full interval of cooling and first interval
    # of reheating. The no-return node then approaches steady monotonically.
    families = defaultdict(dict)
    worst = 0.0
    for row in read("draws.csv"):
        flow, c, delay, cold, gain = (float(row[x]) for x in ("flow", "capacity", "delay", "cold", "gain"))
        k = 4.186 * flow / 60 + .013
        eq = (4.186 * flow * cold / 60 + .013 * 20) / k
        mean_factor = -math.expm1(-DT * k / c) * c / (DT * k)
        before = eq + (40 - eq) * math.exp(-k * (delay - DT) / c) * mean_factor
        end = eq + (40 - eq) * math.exp(-k * delay / c)
        power = min(25, k * (40 - eq) + gain * (40 - end))
        after = eq + power / k + (end - eq - power / k) * mean_factor
        err = abs(40 - min(before, after) - float(row["peak"]))
        if not err < TOL:
            raise ValueError((row["family"], flow, err))
        worst = max(worst, err)
        families[row["family"]][flow] = row
    both = more = sooner = 0
    for family in families.values():
        a, b = family[5], family[10]
        if a["last"] and b["last"]:
            both += 1
            more += float(b["throughL"]) > float(a["throughL"])
            sooner += float(b["last"]) < float(a["last"])
    if (len(families), both, more, sooner) != (216, 180, 180, 170):
        raise ValueError("Paired comparisons do not match")
    print(f"No-return source       648 runs    max |difference| = {worst:.3g} K")


if __name__ == "__main__":
    review_household()
    review_models()
