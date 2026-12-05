import Link from 'next/link';

export default function NotFound() {
  return (
    <>
      <header>
        <strong>
          Agile Assessment <em>AI</em>
        </strong>
        <span>HKBK College of Engineering · BCS501</span>
      </header>
      <main>
        <section className="panel narrow">
          <h2>Page not found</h2>
          <p>The page you requested does not exist.</p>
          <Link href="/" className="btn-link">
            Return to assessment portal
          </Link>
        </section>
      </main>
    </>
  );
}
