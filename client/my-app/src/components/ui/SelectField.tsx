import { useId, type SelectHTMLAttributes } from 'react';
import { TriangleAlert } from 'lucide-react';

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
}

export function SelectField({ label, error, children, ...selectProps }: SelectFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="input appearance-none"
        aria-invalid={error ? true : undefined}
        {...selectProps}
      >
        {children}
      </select>
      {error ? (
        <span className="field-error" role="alert">
          <TriangleAlert size={14} aria-hidden />
          {error}
        </span>
      ) : (
        <span className="field-helper" />
      )}
    </div>
  );
}
