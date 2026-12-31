// Label for "S43 Buy credits". Written by canvas_label_storyboards:
// a plain storyboard, it stays where it is when that storyboard moves.
// Target storyboard: "S43"
export default function LabelS43() {
  return (
    <p
      style={{
        display: "block",
        width: "640px",
        boxSizing: "border-box",
        margin: 0,
        padding: 0,
        fontFamily:
          'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
        textAlign: "left",
      }}
    >
      <span
        style={{
          display: "block",
          color: "#F2F4FA",
          fontSize: "58px",
          lineHeight: "66px",
          fontWeight: 650,
          letterSpacing: "-0.02em",
        }}
      >
        {"Economy, promotions and staff"}
      </span>
      <span
        style={{
          display: "block",
          marginTop: "18px",
          color: "#9AA1B8",
          fontSize: "32px",
          lineHeight: "48px",
        }}
      >
        {"Store (disabled), earn Coins, offers, voucher claim and the two staff desktop tools."}
      </span>
      <span
        style={{
          display: "block",
          marginTop: "30px",
          paddingTop: "18px",
          borderTop: "2px dashed #FFB020",
          color: "#FFB020",
          fontSize: "28px",
          lineHeight: "42px",
        }}
      >
        {"6 screens, all flag-gated or staff only"}
      </span>
    </p>
  );
}
