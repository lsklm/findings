import './App.css'

function App() {
  return (
    <main className="search-page">
      <h1>Investigation Findings</h1>
      <search className="search-box">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="10.75" cy="10.75" r="6.75" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          type="search"
          name="query"
          aria-label="Search investigation findings"
          placeholder="Search investigation findings…"
        />
      </search>
    </main>
  )
}

export default App
