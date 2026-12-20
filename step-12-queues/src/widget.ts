export const SALES_WIDGET_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Stockroom Sales Widget</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 16px; background: #0f172a; color: #f8fafc; }
      .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 16px; max-width: 640px; }
      .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
      .title { font-size: 16px; font-weight: 600; }
      .tabs { display: flex; gap: 6px; }
      button { background: #334155; color: #e2e8f0; border: none; border-radius: 6px; padding: 6px 10px; cursor: pointer; font-size: 12px; }
      button.active { background: #3b82f6; color: white; }
      .kpis { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 14px; }
      .kpi { background: #0f172a; padding: 10px 12px; border-radius: 8px; }
      .kpi-label { font-size: 11px; color: #94a3b8; text-transform: uppercase; }
      .kpi-val { font-size: 20px; font-weight: 700; margin-top: 2px; }
      table { width: 100%; border-collapse: collapse; font-size: 13px; }
      th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #334155; }
      th { color: #94a3b8; font-weight: 500; }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module">
      import React, { useEffect, useState } from "https://esm.sh/react@19";
      import { createRoot } from "https://esm.sh/react-dom@19/client";

      function App() {
        const [data, setData] = useState(null);
        const [groupBy, setGroupBy] = useState("product");

        useEffect(() => {
          const onMessage = (event) => {
            const msg = event.data;
            if (!msg || typeof msg !== "object") return;
            if (msg.method === "ui/notifications/tool-result" && msg.params?.structuredContent) {
              setData(msg.params.structuredContent);
              if (msg.params.structuredContent.groupBy) {
                setGroupBy(msg.params.structuredContent.groupBy);
              }
            }
          };
          window.addEventListener("message", onMessage);
          window.parent.postMessage({ jsonrpc: "2.0", id: 1, method: "ui/initialize", params: {} }, "*");
          return () => window.removeEventListener("message", onMessage);
        }, []);

        const switchGroup = (next) => {
          setGroupBy(next);
          window.parent.postMessage(
            {
              jsonrpc: "2.0",
              id: Date.now(),
              method: "tools/call",
              params: { name: "get_sales_summary", arguments: { groupBy: next } },
            },
            "*",
          );
        };

        if (!data) {
          return React.createElement("div", { className: "card" }, "Loading Stockroom sales...");
        }

        const totals = data.totals || { total_orders: 0, total_revenue_cents: 0 };
        const rows = data.breakdown || [];

        return React.createElement(
          "div",
          { className: "card" },
          React.createElement(
            "div",
            { className: "header" },
            React.createElement("div", { className: "title" }, "Stockroom Sales Summary"),
            React.createElement(
              "div",
              { className: "tabs" },
              ["product", "month", "customer"].map((g) =>
                React.createElement(
                  "button",
                  {
                    key: g,
                    className: groupBy === g ? "active" : "",
                    onClick: () => switchGroup(g),
                  },
                  g,
                ),
              ),
            ),
          ),
          React.createElement(
            "div",
            { className: "kpis" },
            React.createElement(
              "div",
              { className: "kpi" },
              React.createElement("div", { className: "kpi-label" }, "Total Orders"),
              React.createElement("div", { className: "kpi-val" }, String(totals.total_orders ?? 0)),
            ),
            React.createElement(
              "div",
              { className: "kpi" },
              React.createElement("div", { className: "kpi-label" }, "Total Revenue"),
              React.createElement(
                "div",
                { className: "kpi-val" },
                "$" + ((totals.total_revenue_cents ?? 0) / 100).toFixed(2),
              ),
            ),
          ),
          React.createElement(
            "table",
            null,
            React.createElement(
              "thead",
              null,
              React.createElement(
                "tr",
                null,
                React.createElement("th", null, groupBy),
                React.createElement("th", null, "Revenue"),
              ),
            ),
            React.createElement(
              "tbody",
              null,
              rows.map((r, i) =>
                React.createElement(
                  "tr",
                  { key: i },
                  React.createElement("td", null, r.label),
                  React.createElement("td", null, "$" + ((r.revenue_cents ?? 0) / 100).toFixed(2)),
                ),
              ),
            ),
          ),
        );
      }

      createRoot(document.getElementById("root")).render(React.createElement(App));
    </script>
  </body>
</html>`;
