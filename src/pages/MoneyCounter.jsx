import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

/* Denominations (PHP) */
const DENOMS = [1000, 500, 200, 100, 50, 20, 10, 5, 1];

const fmt = (n) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(n || 0);

export default function MoneyCounter({ counts, setCounts, visible = true }) {
  const calcRef = useRef(null);

  // ephemeral “+value / -value” effects per denom: { [denom]: { text, key, kind } }
  const [bursts, setBursts] = useState({});

  const blockFocus = (e) => { 
    e.preventDefault();     // no focus, no scroll-into-view
    e.stopPropagation();
  };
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

  useLayoutEffect(() => {
    const el = calcRef.current;
    if (!el) return;

    let mounted = true;

    const recalc = () => {
      if (!mounted) return;
      // autosize and keep the first line visible
      el.style.overflow = "hidden";
      el.style.height = "auto";
      const h = el.scrollHeight;
      el.style.height = (h < 64 ? 64 : h) + "px"; // never less than 64px
      el.scrollTop = 0;
    };

    // run immediately
    recalc();

    // run again next/next frame – defeats BFCache/scroll restoration on refresh
    const raf1 = requestAnimationFrame(recalc);
    const raf2 = requestAnimationFrame(recalc);

    // run after the current task and once more a bit later (fonts/layout settle)
    const t1 = setTimeout(recalc, 0);
    const t2 = setTimeout(recalc, 150);

    // when web fonts finish loading, measure again
    let cancelFonts = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!cancelFonts) recalc();
      });
    }

    // some browsers only behave after these page lifecycle events
    const onShow = () => recalc();
    window.addEventListener("pageshow", onShow, { once: true });
    window.addEventListener("load", onShow, { once: true });

    return () => {
      mounted = false;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(t1);
      clearTimeout(t2);
      cancelFonts = true;
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("load", onShow);
    };
  }, [totalLines, visible]);

  useEffect(() => {
    const handler = () => {
    const el = calcRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
    el.scrollTop = 0;
  };
  window.addEventListener("load", handler, { once: true });
  window.addEventListener("pageshow", handler, { once: true });
  return () => {
    window.removeEventListener("load", handler);
    window.removeEventListener("pageshow", handler);
  };
  }, []);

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
                  onMouseDown={blockFocus}
                  onTouchStart={blockFocus}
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
                  onMouseDown={blockFocus}
                  onTouchStart={blockFocus}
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
