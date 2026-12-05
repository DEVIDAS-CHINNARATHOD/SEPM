import Link from 'next/link';
import { getDb } from '../../lib/mongodb';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Certificate Verification · Agile Assessment AI',
  description:
    'Verify Software Engineering and Project Management (BCS501) completion certificates',
};

export default async function VerifyPage({ searchParams }) {
  const params = await searchParams;
  const verifyId = typeof params?.id === 'string' ? params.id.trim() : '';

  let record = null;
  let dbError = false;

  if (verifyId && /^[a-f0-9]{16,64}$/i.test(verifyId)) {
    try {
      const db = await getDb({ withIndexes: true });
      const attempt = await db.collection('attempts').findOne(
        { verifyId, status: 'submitted' },
        {
          projection: {
            _id: 0,
            name: 1,
            usn: 1,
            section: 1,
            score: 1,
            total: 1,
            order: 1,
            submittedAt: 1,
            examEndAt: 1,
            resultsAt: 1,
            verifyId: 1,
            photo: 1,
          },
        }
      );
      const resultsAt = attempt?.resultsAt || attempt?.examEndAt || 0;
      if (attempt && (!resultsAt || Date.now() >= resultsAt)) {
        const total = attempt.total || attempt.order?.length || 50;
        const score = attempt.score ?? 0;
        record = {
          name: attempt.name,
          usn: attempt.usn,
          section: attempt.section,
          score,
          total,
          percent: total ? Math.round((score / total) * 100) : 0,
          submittedAt: attempt.submittedAt,
          verifyId: attempt.verifyId,
          photo: attempt.photo || '',
        };
      }
    } catch (err) {
      console.error(err);
      dbError = true;
    }
  }

  return (
    <>
      <header>
        <strong>
          Agile Assessment <em>AI</em>
        </strong>
        <span>HKBK College of Engineering · Certificate Verification</span>
        <nav>
          <Link href="/" className="btn-link">
            Assessment Portal
          </Link>
        </nav>
      </header>
      <main>
        {dbError ? (
          <section className="panel narrow">
            <span className="badge warn">Verification Unavailable</span>
            <h2>Unable to verify right now</h2>
            <p>Could not connect to the verification database. Please try again shortly.</p>
          </section>
        ) : record ? (
          <section className="panel narrow verify-card">
            <div className="verify-head">
              <div>
                <span className="badge ok">✓ Digitally Signed & Verified</span>
                <h2>{record.name}</h2>
                <p className="muted">
                  HKBK College of Engineering · BCS501 Software Engineering and Project Management
                </p>
              </div>
              {record.photo && (
                <img className="verify-photo" src={record.photo} alt={`${record.name} photo`} />
              )}
            </div>
            <div className="verify-grid">
              <div>
                <small>USN</small>
                <strong>{record.usn}</strong>
              </div>
              <div>
                <small>SECTION</small>
                <strong>{record.section}</strong>
              </div>
              <div>
                <small>SCORE</small>
                <strong>
                  {record.score} / {record.total} ({record.percent}%)
                </strong>
              </div>
              <div>
                <small>VERIFICATION</small>
                <strong>Verified Person (Digitally Signed)</strong>
              </div>
              <div>
                <small>ISSUED ON</small>
                <strong>
                  {record.submittedAt
                    ? new Date(record.submittedAt).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : '—'}
                </strong>
              </div>
              <div>
                <small>CERTIFICATE ID</small>
                <strong>{record.verifyId}</strong>
              </div>
            </div>
          </section>
        ) : (
          <section className="panel narrow">
            <span className="badge warn">Not Verified</span>
            <h2>Certificate record not found</h2>
            <p>
              The verification code is invalid or no submitted assessment matches this certificate.
            </p>
          </section>
        )}
      </main>
      <footer>
        HKBK College of Engineering · Software Engineering and Project Management Verification
      </footer>
    </>
  );
}
