import clsx from 'clsx';

export type SuggestionTabKey = 'new' | 'cheap' | 'premium' | 'mall';

const TABS: { key: SuggestionTabKey; label: string }[] = [
  { key: 'new', label: 'Gợi Ý Hôm Nay' },
  { key: 'cheap', label: 'Giá Siêu Rẻ' },
  { key: 'premium', label: 'Shopee Mall' },
  { key: 'mall', label: 'Bán Chạy' },
];

export function HomeSuggestionTabs({
  active,
  onChange,
}: {
  active: SuggestionTabKey;
  onChange: (key: SuggestionTabKey) => void;
}) {
  return (
    <div className="sticky top-0 z-20 bg-[#f5f5f5] py-2">
      <div className="bg-white rounded-t-xl shadow-sm border border-line/50 border-b-0 flex overflow-x-auto no-scrollbar">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => onChange(tab.key)}
            className={clsx(
              'flex-1 min-w-max py-3.5 px-4 text-xs sm:text-sm font-bold uppercase tracking-wide transition-all whitespace-nowrap',
              active === tab.key
                ? 'text-[#ee4d2d] border-b-2 border-[#ee4d2d]'
                : 'text-ink-soft hover:text-[#ee4d2d] border-b-2 border-transparent',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
}
