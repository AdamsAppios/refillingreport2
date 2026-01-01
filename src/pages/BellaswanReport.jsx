import React, { useEffect, useMemo, useRef, useState } from "react";
import MoneyCounter from "./MoneyCounter.jsx";
import CalcTab from "./CalcTab.jsx";

/* =========================
   Prices per unit (Report)
   ========================= */
const PRICES = {
  dealer: 10,              // NEW
  pickup: 15,
  small: 5,
  square: 15,
  tenliters: 10,
  squaresmall: 10,
  noseal: 15,
  roundcontainer: 150,
};

/* Order fields (Dealer appears FIRST) */
const ORDER_FIELDS = [
  { key: "pickup", label: "Pickup" },
  { key: "small", label: "Small" },
  { key: "square", label: "Square" },
  { key: "tenliters", label: "Ten Liters" },
  { key: "squaresmall", label: "Square Small" },
  { key: "noseal", label: "No Seal" },
  { key: "roundcontainer", label: "Round Container" },
];

/* =========================
   Helpers
   ========================= */
const money = (n) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(n || 0);

const digits = (v) => (v ?? "").toString().replace(/[^0-9]/g, "");

const sumExpenses = (txt) =>
  (txt || "")
    .split(/\n+/)
    .reduce((t, line) => {
      const m = line.match(/=\s*(-?\d+(?:\.\d+)?)/);
      return t + (m ? Number(m[1]) : 0);
    }, 0);

function Status({ count, price }) {
  const q = Number(count || 0);
  const val = q * price;
  return <small>{q}x{price}={money(val)}</small>;
}

const Pill = ({ kind, children }) => {
  const cls =
    kind === "short" ? "secondary" : kind === "over" ? "contrast" : "";
  return <mark className={cls}>{children}</mark>;
};

function PairRow({ left, right, status }) {
  return (
    <div
      className="grid"
      style={{ gridTemplateColumns: "1fr 1fr auto", alignItems: "end" }}
    >
      {left}
      {right}
      <div style={{ alignSelf: "center" }}>{status || null}</div>
    </div>
  );
}

/* PH date helpers */
function todayPHISO() {
  const d = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" })
  );
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatLongPH(dateISO) {
  if (!dateISO) return "";
  // use midnight to avoid TZ shifts, and PH timezone for consistency
  const d = new Date(`${dateISO}T00:00:00`);
  return d.toLocaleDateString("en-US", {
    timeZone: "Asia/Manila",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}


/* Auto-resize Textarea (for expenses) */
function AutoResizeTextarea({ value, onChange, placeholder, minRows = 5, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={minRows}
      style={{ overflow: "hidden", resize: "vertical" }}
      value={value}
      onChange={(e) => onChange?.(e.target.value)}
      placeholder={placeholder}
      {...rest}
    />
  );
}

export default function BellaSwanReport() {
  const [tab, setTab] = useState("report");

  /* Date + Meter */
  const [dateISO, setDateISO] = useState(todayPHISO());
  const [meter, setMeter] = useState("");
  const [duty, setDuty] = useState("");

  /* Report states */
  const [counts, setCounts] = useState(() => ({
    dealer: "",
    less: "",          
    pickup: "",
    small: "",
    square: "",
    tenliters: "",
    squaresmall: "",
    noseal: "",
    roundcontainer: "",
  }));

  const [extras, setExtras] = useState(() => ({
    capsealBegin: "",
    capsealEnd: "",
    squareSealBegin: "",
    squareSealEnd: "",
    roundBegin: "",
    roundEnd: "",
    tds: "",
  }));

  const [expenses, setExpenses] = useState("");
  const [cto, setCto] = useState("");


  // discounted Round Container customers
const [discRCs, setDiscRCs] = useState([{ name: "", qty: "", unit: "" }]);

const addDisc = () => setDiscRCs((s) => [...s, { name: "", qty: "", unit: "" }]);
const updateDisc = (i, field, value) =>
  setDiscRCs((s) =>
    s.map((r, idx) => (idx === i ? { ...r, [field]: field === "name" ? value : digits(value) } : r))
  );
const removeDisc = (i) =>
  setDiscRCs((s) => (s.length > 1 ? s.filter((_, idx) => idx !== i) : [{ name: "", qty: "", unit: "" }]));

const discQty = useMemo(
  () => discRCs.reduce((t, r) => t + Number(r.qty || 0), 0),
  [discRCs]
);
const discSales = useMemo(
  () => discRCs.reduce((t, r) => t + Number(r.qty || 0) * Number(r.unit || 0), 0),
  [discRCs]
);


  /* Money Counter (persist across tab switches) */
  const [moneyCounts, setMoneyCounts] = useState({});

  /* Totals for Report */
  const totals = useMemo(() => {
    const restSum = ORDER_FIELDS.reduce(
      (t, { key }) => t + Number(counts[key] || 0) * PRICES[key],
      0
    );

    const netDealer = (Number(counts.dealer || 0) - Number(counts.less || 0)); // may be negative
    const itemsSum = restSum + netDealer * PRICES.dealer + discSales; 
    const e = Math.round(sumExpenses(expenses));
    return {
      itemsSum: Math.round(itemsSum),
      expenses: e,
      ctoCalc: Math.max(0, Math.round(itemsSum - e)),
    };
  }, [counts, expenses, discSales]);

  /* CTO diff */
  const diff = (() => {
    const v = Number(cto || 0);
    const c = totals.ctoCalc;
    if (!v && v !== 0) return null;
    if (v === c) return { kind: "even", amt: 0 };
    if (v < c) return { kind: "short", amt: c - v };
    if (v > c) return { kind: "over", amt: v - c };
    return null;
  })();

  /* Capseal check (UNCHANGED: dealer is not counted unless you decide so) */
  const capsealBegin = Number(extras.capsealBegin || 0);
  const capsealEnd = Number(extras.capsealEnd || 0);
  const capsealUsed = Math.max(0, capsealBegin - capsealEnd);

  const soldPickup = Number(counts.pickup || 0);
  const soldDealer = Number(counts.dealer || 0)
  const soldRoundContainer = Number(counts.roundcontainer || 0) + discQty; // include discounted qty
  const shouldMatchCapseal = soldPickup + soldRoundContainer + soldDealer;

  let capsealStatus = null;
  let capsealText = "exact";
  if (capsealUsed > 0 || shouldMatchCapseal > 0) {
    if (capsealUsed > shouldMatchCapseal) {
      capsealStatus = (
        <Pill kind="short">
          short by {money(capsealUsed - shouldMatchCapseal)}
        </Pill>
      );
      capsealText = `short by ${money(capsealUsed - shouldMatchCapseal)}`;
    } else if (capsealUsed < shouldMatchCapseal) {
      capsealStatus = (
        <Pill kind="over">
          over by {money(shouldMatchCapseal - capsealUsed)}
        </Pill>
      );
      capsealText = `over by ${money(shouldMatchCapseal - capsealUsed)}`;
    } else {
      capsealStatus = <Pill>exact</Pill>;
      capsealText = "exact";
    }
  }

  /* Round bottle check */
  const roundBegin = Number(extras.roundBegin || 0);
  const roundEnd = Number(extras.roundEnd || 0);
  const roundDiff = Math.max(0, roundBegin - roundEnd);

  let roundStatus = null;
  let roundText = "exact";
  if (roundDiff > 0 || soldRoundContainer > 0) {
    if (roundDiff > soldRoundContainer) {
      roundStatus = (
        <Pill kind="short">short by {money(roundDiff - soldRoundContainer)}</Pill>
      );
      roundText = `short by ${money(roundDiff - soldRoundContainer)}`;
    } else if (roundDiff < soldRoundContainer) {
      roundStatus = (
        <Pill kind="over">over by {money(soldRoundContainer - roundDiff)}</Pill>
      );
      roundText = `over by ${money(soldRoundContainer - roundDiff)}`;
    } else {
      roundStatus = <Pill>exact</Pill>;
      roundText = "exact";
    }
  }

  /* Summary (live) */
  const summary = useMemo(() => {
    const lines = [];
    lines.push(`Date: ${formatLongPH(dateISO)}`);
    if (meter) lines.push(`Meter: ${meter}`);
    // dealer and less
    const d = Number(counts.dealer || 0);
    const l = Number(counts.less || 0);
    if (d || l) {
      const net = d - l;
      lines.push(`Dealer ${d} - Less ${l} = ${net} x 10 = ${new Intl.NumberFormat().format(net * 10)}`);
    }

    ORDER_FIELDS.forEach(({ key, label }) => {
      const q = Number(counts[key] || 0);
      if (q > 0) lines.push(`${label} ${q}x${PRICES[key]} = ${money(q * PRICES[key])}`);
    });

    if (discQty > 0) {
      lines.push("— Discounted Round Containers —");
      discRCs.forEach(r => {
        const q = Number(r.qty || 0), u = Number(r.unit || 0);
        if (q > 0 && u > 0) lines.push(`${r.name || "Customer"} ${q}x${u} = ${money(q * u)}`);
      });
    }

    lines.push("");
    lines.push("Expenses:");
    if (expenses.trim()) lines.push(expenses.trim());
    lines.push("");
    lines.push(`Total Expenses= ${money(totals.expenses)}`);
    lines.push("");
    lines.push(`Total Amount: ${money(totals.itemsSum)}`);
    lines.push(`\n`);
    if (cto) {
      const ctoNum = Number(cto || 0);
      if (diff?.kind === "short") {
        lines.push(`Cash Turnover: ${money(ctoNum)} short by ${money(diff.amt)}`);
      } else if (diff?.kind === "over") {
        lines.push(`Cash Turnover: ${money(ctoNum)} over by ${money(diff.amt)}`);
      } else {
        lines.push(`Cash Turnover: ${money(ctoNum)} exact`);
      }
    }
    lines.push(`\n`);

    lines.push(
      `Capseal Beginning: ${extras.capsealBegin || 0}  Capseal End: ${extras.capsealEnd || 0} ${capsealText}`
    );
    lines.push(
      `Square Seal Beginning: ${extras.squareSealBegin || 0}  Square Seal End: ${extras.squareSealEnd || 0}`
    );
    lines.push(
      `RoundContainerBeginning: ${extras.roundBegin || 0}  RoundContainerEnd: ${extras.roundEnd || 0} ${roundText}`
    );
    if (extras.tds) lines.push(`TDS: ${extras.tds}`);
    if (duty.trim()) lines.push(`Duty: ${duty.trim()}`);

    return lines.join("\n");
  }, [
    dateISO,
    meter,
    counts,
    expenses,
    totals.itemsSum,
    totals.expenses,
    cto,
    diff,
    extras,
    capsealText,
    roundText,
    duty,
    discQty,
    discSales,
    discRCs
  ]);

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summary);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = summary;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
  };

  const clearAll = () => {
    setCounts({
      dealer: "",
      less: "",            
      pickup: "",
      small: "",
      square: "",
      tenliters: "",
      squaresmall: "",
      noseal: "",
      roundcontainer: "",
    });
    setExtras({
      capsealBegin: "",
      capsealEnd: "",
      squareSealBegin: "",
      squareSealEnd: "",
      roundBegin: "",
      roundEnd: "",
      tds: "",
    });
    setExpenses("");
    setCto("");
    setMeter("");
    setDateISO(todayPHISO());
    setDuty("");
    setDiscRCs([{ name: "", qty: "", unit: "" }]); 

  };

  /* rows for read-only summary (scrollable if long) */
  const summaryRows = Math.min(60, Math.max(14, summary.split("\n").length + 2));

  return (
    <main>
    <nav className="tabs" data-active={tab} role="tablist" aria-label="Sections">
      <div className="indicator" />
      <button
        type="button"
        className="tab"
        role="tab"
        aria-selected={tab === "report"}
        onClick={() => setTab("report")}
      >
        Report
      </button>
      <button
        type="button"
        className="tab"
        role="tab"
        aria-selected={tab === "money"}
        onClick={() => setTab("money")}
      >
        Money Counter
      </button>
      <button
        type="button"
        className="tab"
        role="tab"
        aria-selected={tab === "calc"}
        onClick={() => setTab("calc")}
      >
        Calculator
      </button>
    </nav>


      <section hidden={tab !== "report"}>
        <article>
          <h3>Bella Swan Report</h3>

          {/* Date */}
          <label style={{ maxWidth: 260 }}>
            Date
            <input type="date" value={dateISO} onChange={(e) => setDateISO(e.target.value)} />
          </label>

          {/* Copy + Erase + Summary */}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 6 }}>
            <button className="btn btn-primary" onClick={copySummary}>Copy</button>
            <button className="btn btn-outline" onClick={clearAll}>Erase</button>
          </div>
          <textarea style={{ marginTop: 8 }} value={summary} readOnly rows={summaryRows} />

          {/* Meter */}
          <label>
            Meter
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={meter}
              onChange={(e) => setMeter(digits(e.target.value))}
            />
          </label>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", alignItems: "end" }}>
            <label>
              Dealer
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={counts.dealer}
                onChange={(e) =>
                  setCounts((s) => ({ ...s, dealer: (e.target.value ?? "").replace(/[^0-9]/g, "") }))
                }
              />
            </label>

            <label>
              Less
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={counts.less}
                onChange={(e) =>
                  setCounts((s) => ({ ...s, less: (e.target.value ?? "").replace(/[^0-9]/g, "") }))
                }
              />
            </label>
          </div>

          {/* Combined Dealer/Less status under the pair */}
          <div className="help" style={{ marginTop: 4, marginBottom: 10 }}>
            {(() => {
              const d = Number(counts.dealer || 0);
              const l = Number(counts.less || 0);
              const net = d - l;                // can be negative; you asked for (dealer - less)
              return <>Dealer {d} - Less {l} = {net} x 10 = {new Intl.NumberFormat().format(net * 10)}</>;
            })()}
          </div>

      {/* 4a) render all items except roundcontainer first */}
      {ORDER_FIELDS.filter(f => f.key !== "roundcontainer").map(({ key, label }) => (
        <div className="grid" key={key} style={{ alignItems: "end" }}>
          <label>
            {label}
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={counts[key]}
              onChange={(e) => setCounts(s => ({ ...s, [key]: digits(e.target.value) }))}
            />
          </label>
          <div style={{ alignSelf: "center" }}>
            <Status count={counts[key]} price={PRICES[key]} />
          </div>
        </div>
      ))}

      {/* 4b) the Round Container row */}
      <div className="grid" style={{ alignItems: "end" }}>
        <label>
          Round Container
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={counts.roundcontainer}
            onChange={(e) => setCounts(s => ({ ...s, roundcontainer: digits(e.target.value) }))}
          />
        </label>
        <div style={{ alignSelf: "center" }}>
          <Status count={counts.roundcontainer} price={PRICES.roundcontainer} />
        </div>
      </div>

      {/* 4c) Discounted customers block — TEMPORARILY DISABLED */}
      {false && (
        <>
          <h4 style={{ marginTop: 12 }}>
            Discounted Round Container Customers (optional)
          </h4>
          <div className="disc-rc-list">
            {discRCs.map((r, i) => (
              <div className="disc-row" key={i}>
                <label>
                  Dealer / Customer
                  <input
                    type="text"
                    placeholder="Name"
                    value={r.name}
                    onChange={(e) => updateDisc(i, "name", e.target.value)}
                  />
                </label>
                <label>
                  Qty
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={r.qty}
                    onChange={(e) => updateDisc(i, "qty", e.target.value)}
                  />
                </label>
                <label>
                  Unit ₱
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={r.unit}
                    onChange={(e) => updateDisc(i, "unit", e.target.value)}
                  />
                </label>
                <div className="disc-actions">
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => removeDisc(i)}
                    aria-label="Remove"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}

            <button type="button" className="btn btn-outline" onClick={addDisc}>
              + Add discounted customer
            </button>

            <div className="help" style={{ marginTop: 6 }}>
              {discQty > 0 && (
                <>Discounted RC total: {discQty} pcs = ₱{money(discSales)}</>
              )}
            </div>
          </div>
        </>
      )}


          {/* Expenses */}
          <label>Expenses</label>
          <AutoResizeTextarea
            placeholder={"Example\nCash Taken=2000\nAqualab=450"}
            value={expenses}
            onChange={setExpenses}
            minRows={6}
          />
          <p><strong>Total Expenses:</strong> {money(totals.expenses)}</p>

          {/* Totals */}
          <label>
            Total Amount
            <input value={money(totals.itemsSum)} readOnly />
          </label>
          <label>
            CTO Calculated
            <input value={money(totals.ctoCalc)} readOnly />
          </label>

          {/* CTO */}
          <div className="grid" style={{ alignItems: "end" }}>
            <label>
              Cash Turn Over (CTO)
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={cto}
                onChange={(e) => setCto(digits(e.target.value))}
              />
            </label>
            <div style={{ alignSelf: "center" }}>
              {diff &&
                (diff.kind === "short" ? (
                  <Pill kind="short">short by {money(diff.amt)}</Pill>
                ) : diff.kind === "over" ? (
                  <Pill kind="over">over by {money(diff.amt)}</Pill>
                ) : (
                  <Pill>exact</Pill>
                ))}
            </div>
          </div>

          {/* Paired rows */}
          <PairRow
            left={
              <label>
                CapsealBeginning
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={extras.capsealBegin}
                  onChange={(e) =>
                    setExtras((s) => ({ ...s, capsealBegin: digits(e.target.value) }))
                  }
                />
              </label>
            }
            right={
              <label>
                Capseal End
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={extras.capsealEnd}
                  onChange={(e) =>
                    setExtras((s) => ({ ...s, capsealEnd: digits(e.target.value) }))
                  }
                />
              </label>
            }
            status={(() => {
              const used = Math.max(0, (Number(extras.capsealBegin||0) - Number(extras.capsealEnd||0)));
              const should = Number(counts.pickup||0)
                + Number(counts.roundcontainer||0)
                + discQty                                // include discounted qty here
                + Number(counts.dealer||0);              
              if (used || should) {
                if (used > should) return <Pill kind="short">short by {money(used - should)}</Pill>;
                if (used < should) return <Pill kind="over">over by {money(should - used)}</Pill>;
                return <Pill>exact</Pill>;
              }
              return null;
            })()}
          />

          <PairRow
            left={
              <label>
                SquareSealBeginning
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={extras.squareSealBegin}
                  onChange={(e) =>
                    setExtras((s) => ({ ...s, squareSealBegin: digits(e.target.value) }))
                  }
                />
              </label>
            }
            right={
              <label>
                SquareSealEnd
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={extras.squareSealEnd}
                  onChange={(e) =>
                    setExtras((s) => ({ ...s, squareSealEnd: digits(e.target.value) }))
                  }
                />
              </label>
            }
          />

          <PairRow
            left={
              <label>
                RoundContainerBeginning
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={extras.roundBegin}
                  onChange={(e) =>
                    setExtras((s) => ({ ...s, roundBegin: digits(e.target.value) }))
                  }
                />
              </label>
            }
            right={
              <label>
                RoundContainerEnd
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={extras.roundEnd}
                  onChange={(e) =>
                    setExtras((s) => ({ ...s, roundEnd: digits(e.target.value) }))
                  }
                />
              </label>
            }
            status={(() => {
              const diff = Math.max(0, Number(extras.roundBegin || 0) - Number(extras.roundEnd || 0));
              const sold = Number(counts.roundcontainer || 0) + discQty;  // include discounted qty
 
              if (diff || sold) {
                if (diff > sold) return <Pill kind="short">short by {money(diff - sold)}</Pill>;
                if (diff < sold) return <Pill kind="over">over by {money(sold - diff)}</Pill>;
                return <Pill>exact</Pill>;
              }
              return null;
            })()}
          />

          {/* remaining */}
          <label>
            TDS
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={extras.tds}
              onChange={(e) =>
                setExtras((s) => ({ ...s, tds: digits(e.target.value) }))
              }
            />
          </label>
          <label>
            Duty
            <input
              type="text"
              value={duty}
              onChange={(e) => setDuty(e.target.value)}
              placeholder="Example Employee 1, Employee 2 out 8pm"
            />
          </label>
        </article>
      </section>

      <section hidden={tab !== "money"}>
        <article>
          <MoneyCounter
            counts={moneyCounts}
            setCounts={setMoneyCounts}
            visible={tab === "money"}    // <— add this
          />
        </article>
      </section>


      <section hidden={tab !== "calc"}>
        <article>
          <CalcTab />
        </article>
      </section>
    </main>
  );
}
