import Link from 'next/link';

/** The single source of truth for the HRP Insight wordmark used in top bars. */
export function BrandMark({ className, label = 'HRP Insight, beranda' }: { className?: string; label?: string }) {
  return (
    <Link className={`wordmark${className ? ` ${className}` : ''}`} href="/" aria-label={label}>
      hrp<span>insight</span><span className="brand-square" aria-hidden="true" />
    </Link>
  );
}
