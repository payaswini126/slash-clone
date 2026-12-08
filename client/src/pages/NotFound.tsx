import { Link } from 'react-router-dom';
export default function NotFound() {
  return (
    <main id="main" className="notfound">
      <p className="mono kicker">ERROR 404 · DECLINED</p>
      <h1>This page got <em className="serif">declined</em>.</h1>
      <p>No rule allows it. Try the dashboard instead.</p>
      <Link className="btn btn--dark" to="/app">Open dashboard</Link>
    </main>
  );
}
