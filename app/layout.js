import { Analytics } from '@vercel/analytics/next';
import './style.css';

export const metadata = {
  title: 'Agile Assessment AI · HKBK College of Engineering',
  description: 'BCS501 Software Engineering and Project Management assessment platform',
};

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
