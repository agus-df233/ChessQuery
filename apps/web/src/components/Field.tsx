import {
  cloneElement, useId, useState, type FormEvent, type InputHTMLAttributes, type ReactElement, type ReactNode,
} from 'react';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type ControlProps = InputHTMLAttributes<Control>;

/**
 * Primer control inválido del formulario, en el orden de la página. Lee `validity` (no dispara eventos): ni
 * `checkValidity()` ni el selector `:invalid`, que en algunos entornos vuelven a lanzar `invalid` y entran en bucle.
 */
const firstInvalid = (el: Control) =>
  Array.from(el.form?.elements ?? []).find((c) => 'validity' in c && !(c as Control).validity.valid);

/** Une ids de `aria-describedby` sin dejar espacios ni `undefined`. */
const describedBy = (...ids: (string | undefined | false)[]) => ids.filter(Boolean).join(' ') || undefined;

/**
 * Campo de formulario con su etiqueta y su error **junto al campo**, en vez del globo del navegador (que no tiene
 * estilo propio y cambia en cada navegador). Las reglas siguen siendo las nativas del input (`required`, `min`,
 * `pattern`…), así no se duplican; el mensaje es el del navegador (`validationMessage`), ya en el idioma del usuario.
 *
 * - Al enviar con errores, el mensaje entra animado, el borde tiembla una vez y el primer campo inválido recibe el foco.
 * - El input queda con `aria-invalid` y `aria-describedby` apuntando al mensaje (lectores de pantalla).
 * - Al corregir, el mensaje se va solo.
 *
 * Uso: `<Field label="Nombre del torneo"><input required maxLength={160} … /></Field>`.
 */
export const Field = ({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactElement<ControlProps> }) => {
  const id = useId();
  const [error, setError] = useState('');
  const own = children.props;
  const controlId = own.id ?? id;
  const errorId = `${controlId}-error`;
  const hintId = hint ? `${controlId}-hint` : undefined;

  const control = cloneElement(children, {
    id: controlId,
    'aria-invalid': error ? true : own['aria-invalid'],
    'aria-describedby': describedBy(own['aria-describedby'], hintId, error && errorId),
    onInvalid: (e: FormEvent<Control>) => {
      e.preventDefault(); // sin globo del navegador: el mensaje va debajo del campo
      const el = e.currentTarget;
      setError(el.validationMessage);
      if (firstInvalid(el) === el) el.focus();
      own.onInvalid?.(e);
    },
    onInput: (e: FormEvent<Control>) => {
      const el = e.currentTarget;
      if (error) setError(el.validity.valid ? '' : el.validationMessage);
      own.onInput?.(e);
    },
  });

  return (
    <div className={error ? 'cq-field cq-field-invalid' : 'cq-field'}>
      <label htmlFor={controlId}>{label}</label>
      {control}
      {hint && <span id={hintId} className="cq-field-hint">{hint}</span>}
      {error && <span id={errorId} className="cq-field-error">{error}</span>}
    </div>
  );
};
