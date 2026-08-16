import type { CSSProperties, ReactNode } from 'react';

interface AuthHeroProps {
  title: ReactNode;
  lede: string;
}

const STACK_FACTS: Array<[string, string]> = [
  ['nest', 'api v1'],
  ['db', 'postgres'],
  ['auth', 'jwt + refresh'],
];

export function AuthHero({ title, lede }: AuthHeroProps) {
  return (
    <div className="blueprint flex min-h-svh flex-col justify-between gap-16 p-8 sm:p-12 lg:p-16 max-[56rem]:min-h-0">
      <a href="/" className="wordmark">
        atelier
      </a>

      <div className="reveal" style={{ '--reveal-delay': '0ms' } as CSSProperties}>
        <p className="eyebrow">Khóa luận tốt nghiệp</p>
        <h1 className="display mt-6">{title}</h1>
        <p className="lede mt-8">{lede}</p>
      </div>

      <div
        className="apparatus reveal"
        style={{ '--reveal-delay': '140ms' } as CSSProperties}
      >
        {STACK_FACTS.map(([key, val]) => (
          <div className="apparatus-item" key={key}>
            <span className="apparatus-key">{key}</span>
            <span className="apparatus-line" aria-hidden />
            <span className="apparatus-val">{val}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
