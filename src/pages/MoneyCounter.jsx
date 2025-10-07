import { useEffect, useMemo, useRef, useState } from "react";

/* Denominations (PHP) */
const DENOMS = [1000, 500, 200, 100, 50, 20, 10, 5, 1];

const fmt = (n) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(n || 0);

export default function MoneyCounter({ counts, setCounts, visible = true }) {
  const calcRef = useRef(null);
  const prevLineCountRef = useRef(0);

  // ephemeral “+value / -value” effects per denom: { [denom]: { text, key, kind } }
  const [bursts, setBursts] = useState({});

  
  // add this effect:
  useEffect(() => {
    if (!visible) setBursts({});  // purge old bursts so nothing replays on show
  }, [visible]);
  const showBurst = (denom, deltaSteps /* ±1 */) => {
    const valueDelta = denom * deltaSteps; // show actual money change
    const text = `${valueDelta > 0 ? "+" : ""}${fmt(valueDelta)}`;
    const key = `${denom}-${Date.now()}-${Math.random()}`;
    const kind = valueDelta >= 0 ? "plus" : "minus";
    setBursts((b) => ({ ...b, [denom]: { text, key, kind } }));
  };

  const adjust = (denom, deltaSteps /* ±1 */) => {
    setCounts((prev) => {
      const current = Number(prev?.[denom] || 0);
      const next = Math.max(0, current + deltaSteps); // clamp >= 0
      return { ...(prev || {}), [denom]: String(next) };
    });
    showBurst(denom, deltaSteps);
  };

  const handleChange = (denom) => (e) => {
    const v = (e.target.value ?? "").replace(/[^\d]/g, "");
    setCounts((prev) => ({ ...(prev || {}), [denom]: v }));
  };

  // compute lines + total
  const { lines, total } = useMemo(() => {
    const result = [];
    let sum = 0;
    DENOMS.forEach((d) => {
      const n = Number(counts?.[d]) || 0;
      if (n > 0) {
        const sub = d * n;
        sum += sub;
        result.push(`${d}x${n} = ${fmt(sub)}`);
      }
    });
    if (result.length === 0) result.push("(No values yet)");
    result.push(`Total: ${fmt(sum)}`);
    return { lines: result, total: sum };
  }, [counts]);

  // IMPORTANT: define totalLines before the effect
  const totalLines = useMemo(() => lines.join("\n"), [lines]);

  // Resize the textarea only when the number of lines changes (prevents scroll creep)
  useEffect(() => {
    const el = calcRef.current;
    if (!el) return;
    const count = totalLines.split("\n").length;
    if (count !== prevLineCountRef.current) {
      prevLineCountRef.current = count;
      el.style.overflow = "hidden";
      el.style.height = "auto";
      el.style.height = el.scrollHeight + "px";
    }
  }, [totalLines]);

  const clearAll = () => {
    const empty = DENOMS.reduce((a, d) => ((a[d] = ""), a), {});
    setCounts(empty);
  };

  return (
    <main>
      <h3 style={{ textAlign: "center", marginTop: "6px" }}>Money Counter</h3>

      {/* Total pinned bottom-right */}
      <div className="sticky-total">
        <div className="sticky-total__value">₱ {fmt(total)}</div>
        <button className="btn btn-outline" onClick={clearAll}>
          Clear All
        </button>
      </div>

      {/* Expandable calc box */}
      <textarea
        ref={calcRef}
        readOnly
        value={totalLines}
        className="mc-calc"
        style={{ marginTop: 8 }}
      />

      <p style={{ textAlign: "center", marginTop: "0.5rem" }}>
        <strong>Total Cash: ₱ {fmt(total)}</strong>
        <br />
        Fill up below:
      </p>

      {/* Rows */}
      <div className="mc-list">
        {DENOMS.map((d) => {
          const qty = counts?.[d] ?? "";
          const sub = qty ? `${qty} x ${d} = ${fmt(Number(qty) * d)}` : "";
          return (
            <div key={d} className="mc-row">
              <div className="mc-label">Cash {d}:</div>

              <div className="mc-controls">
                <button
                  type="button"
                  className="step-btn step-btn--minus"
                  onMouseDown={(e) => e.preventDefault()}  // don’t focus (prevents tiny scroll)
                  onClick={() => adjust(d, -1)}
                >
                  −1
                </button>

                <div className="mc-qty">
                  <input
                    value={qty}
                    onChange={handleChange(d)}
                    placeholder={`Pila ka ${d}`}
                    inputMode="numeric"
                    pattern="[0-9]*"
                  />
                  {bursts[d] && (
                    <span
                      key={bursts[d].key}
                      className={`mc-burst mc-burst--${bursts[d].kind}`}
                    >
                      {bursts[d].text}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="step-btn step-btn--plus"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => adjust(d, +1)}
                >
                  +1
                </button>
              </div>

              <div className="mc-sub">{sub}</div>
            </div>
          );
        })}
      </div>

      <div className="sticky-total-spacer-bottom" aria-hidden />
    </main>
  );
}
