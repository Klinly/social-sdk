export default function Home() {
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", maxWidth: "40rem" }}>
      <h1>social-sdk Next.js example</h1>
      <p>
        Connect a mock account, then publish via the API routes.
      </p>
      <ul>
        <li>
          <a href="/api/auth/mock">Connect mock account</a>
        </li>
        <li>
          <code>POST /api/publish</code> with <code>{'{"text":"Hello!"}'}</code>
        </li>
      </ul>
    </main>
  );
}
