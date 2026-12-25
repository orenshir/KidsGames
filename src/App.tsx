import './App.css'

function App() {
  return (
    <main className="welcome">
      <img
        className="app-icon"
        src={`${import.meta.env.BASE_URL}icon-192.png`}
        alt=""
        width="96"
        height="96"
      />
      <p className="eyebrow">Little players. Big adventures.</p>
      <h1>KidsGames</h1>
      <p>A home for playful, kid-friendly games.</p>
      <section className="welcome-card" aria-labelledby="coming-soon">
        <h2 id="coming-soon">Let the fun begin!</h2>
        <p>Our first games are coming soon.</p>
        <p>
          Add KidsGames to your home screen using your browser's install or share
          menu. After your first online visit finishes loading, you can open it
          offline too.
        </p>
      </section>
    </main>
  )
}

export default App
