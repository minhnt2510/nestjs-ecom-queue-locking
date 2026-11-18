import { useId, type InputHTMLAttributes } from 'react';
import { TriangleAlert } from 'lucide-react';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helper?: string;
}

export function Field({ label, error, helper, ...inputProps }: FieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input"
        aria-invalid={error ? true : undefined}
        {...inputProps}
      />
      {error ? (
        <span className="field-error" role="alert">
          <TriangleAlert size={14} aria-hidden />
          {error}
        </span>
      ) : (
        <span className="field-helper">{helper ?? ''}</span>
      )}
    </div>
  );
}
