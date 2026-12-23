import { Fragment, useState } from "react";

const items = [
  { number: "3,000", copy: "+ restaurants onboard" },
  { number: "4.6", copy: " rating on Google" },
  { number: "480–600", copy: " meals delivered every hour" },
  { copy: "cash on delivery — no card needed" },
  { copy: "the whole city's menu in your pocket" },
];

export function AppTicker() {
  const [paused, setPaused] = useState(false);

  return (
    <div className="app-ticker" data-paused={paused}>
      <div className="app-ticker__viewport" tabIndex={0} aria-label="FeastNow highlights" role="region">
        <div className="app-ticker__track">
          {[0, 1, 2, 3].map((copy) => (
            <div className="app-ticker__set" key={copy} aria-hidden={copy === 0 ? undefined : true}>
              {items.map((item) => (
                <Fragment key={item.copy}>
                  <span>{item.number && <span className="app-ticker__number">{item.number}</span>}{item.copy}</span>
                  <svg className="app-ticker__star" viewBox="0 0 16 16" width="10" height="10" fill="currentColor" aria-hidden="true">
                    <path d="m8 0 2 5.5 6 .3-4.7 3.8L13 16l-5-3.5L3 16l1.7-6.4L0 5.8l6-.3z" />
                  </svg>
                </Fragment>
              ))}
            </div>
          ))}
        </div>
      </div>
      <button type="button" className="app-ticker__toggle" onClick={() => setPaused((value) => !value)}
        aria-label={paused ? "Resume ticker" : "Pause ticker"}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d={paused ? "M5 3v10l8-5z" : "M4 3h2v10H4zm6 0h2v10h-2z"} />
        </svg>
      </button>
    </div>
  );
}
