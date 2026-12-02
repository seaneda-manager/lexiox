'use client';

import { useFormStatus } from 'react-dom';

export default function SubmitButton({
  children, className, disabled, pendingLabel, confirmText,
}: {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  pendingLabel?: string;
  confirmText?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className={className}
      onClick={(e) => { if (confirmText && !confirm(confirmText)) e.preventDefault(); }}
    >
      {pending ? pendingLabel ?? '처리 중…' : children}
    </button>
  );
}
