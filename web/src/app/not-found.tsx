export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
        fontFamily: "var(--font-sans), system-ui, sans-serif",
        background: "#0f1419",
        color: "#e8eef4",
      }}
    >
      <div style={{ textAlign: "center", maxWidth: 420 }}>
        <p
          style={{
            margin: 0,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            fontSize: 12,
            opacity: 0.55,
          }}
        >
          Genesis Workplan
        </p>
        <h1 style={{ margin: "0.75rem 0 0.5rem", fontSize: "1.75rem" }}>
          Not found
        </h1>
        <p style={{ margin: 0, opacity: 0.7, lineHeight: 1.5 }}>
          Open a project with its public URL, for example{" "}
          <code style={{ color: "#9ec5ff" }}>/aarong</code>.
        </p>
      </div>
    </main>
  );
}
