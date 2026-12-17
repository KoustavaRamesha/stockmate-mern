import { IconBox } from './Icons.jsx';

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="brand brand-light">
          <span className="brand-mark">
            <IconBox size={22} />
          </span>
          <span className="brand-name">StockMate</span>
        </div>
        <div className="auth-hero-copy">
          <h1>
            Know what is on your <em>shelves.</em>
          </h1>
          <p>
            StockMate is a simple inventory tracker for small shops. Track products, record every
            stock change and see what needs restocking before you run out.
          </p>
          <ul className="auth-points">
            <li>Low-stock and out-of-stock warnings</li>
            <li>Stock in, stock out and stock count corrections</li>
            <li>Full stock history for every product</li>
          </ul>
        </div>
        <p className="auth-hero-foot">Demo project · MongoDB · Express · React · Node.js</p>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <h2>{title}</h2>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
        </div>
      </section>
    </div>
  );
}
